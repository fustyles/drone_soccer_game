# -*- coding: utf-8 -*-
# 作者：法蘭斯 (台灣高雄)
# 網站：https://github.com/fustyles
"""
無人機足球 區網連線對戰伺服器（中繼）
================================================
· 只用 Python 標準函式庫，不需要 pip 安裝任何套件，沒有網際網路也能用。
· 執行在「主機」電腦（觀戰兼跑比賽）上；主機與所有玩家的網頁都連到這裡。
· 所有連線版遊戲共用這支伺服器，可同時進行多場：每場比賽是一個「房間」（遊戲＋場地名稱），
  主機與玩家開同一個遊戲、填同一個場地名稱才會在同一場；不同房間互不影響。
· 每個房間只能有一台主機、每個位置只能有一位玩家；已有人使用時，其他電腦會被拒絕，
  只有同一個瀏覽器分頁重新連線（例如網路中斷、重新整理）才能接回原本的位置。
· 伺服器本身不跑遊戲，只負責轉送訊息：
    玩家 → 伺服器 → 主機：按鍵與指令（起飛／降落）
    主機 → 伺服器 → 玩家：比賽狀態（每秒約 30 次）、通知、特效事件
· 預設埠號 8790（避開手把橋接程式使用的 8765）。用法：python lan_server.py [埠號]
· 同時也是網頁伺服器（與手機 App 相同的網址格式）：以本檔所在資料夾的「上一層」為根目錄，
  例如 http://<IP>:8790/Keyboard/xxx_lan.html、http://<IP>:8790/Blockly/fpv.html。
  Meta Quest 等 FPV 眼鏡或平板不必另外放檔案，直接用瀏覽器開這些網址即可。
  伺服器狀態頁：http://<IP>:8790/__status
"""
import asyncio
import base64
import hashlib
import json
import mimetypes
import os
import re
import socket
import struct
import sys
import time

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
ROLE_RE = re.compile(r'^[a-z0-9-]{1,24}$')   # 'host' 或玩家無人機的編號（例如 b-atk、r-def1）；遊戲代號同樣格式
IDLE_TIMEOUT = 15   # 秒：這麼久沒收到任何訊息就視為斷線（例如 Wi-Fi 突然中斷），讓位置可以被接回或改由別人使用
MAX_BUFFER = 512 * 1024   # 某台電腦網路卡住時，暫存超過這個量就先丟掉該台的比賽狀態，避免拖慢其他人

WEB_ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
MIME = {'.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
        '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
        '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
        '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
        '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary',
        '.gltf': 'model/gltf+json', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.pdf': 'application/pdf',
        '.xml': 'application/xml; charset=utf-8', '.zip': 'application/zip'}
HIDDEN = {'.git', '.github', '__pycache__'}   # 不對外提供的資料夾

ROOM_RE = re.compile(r'^[^\x00-\x1f<>&"\']{1,20}$')


class Room:
    def __init__(self, game, name):
        self.game, self.name = game, name
        self.title = game   # 遊戲名稱（網頁標題）
        self.clients = {}   # role -> Conn
        self.names = {}     # role -> 顯示名稱（由網頁送來）

    @property
    def label(self):
        return f'{self.game}／{self.name}'


rooms = {}   # (遊戲, 場地名稱) -> Room


def log(msg):
    print(time.strftime('%H:%M:%S'), msg, flush=True)


class Conn:
    def __init__(self, reader, writer):
        self.reader, self.writer = reader, writer
        self.role = None
        self.addr = writer.get_extra_info('peername')
        self.closed = False
        self.room = None
        self.cid = None   # 瀏覽器分頁的識別碼：用來分辨「同一分頁重新連線」和「另一台電腦搶位置」

    # ---------- WebSocket 傳送（伺服器端不加遮罩）----------
    def send_frame(self, opcode, payload: bytes):
        if self.closed:
            return
        n = len(payload)
        if n < 126:
            header = struct.pack('!BB', 0x80 | opcode, n)
        elif n < 65536:
            header = struct.pack('!BBH', 0x80 | opcode, 126, n)
        else:
            header = struct.pack('!BBQ', 0x80 | opcode, 127, n)
        try:
            self.writer.write(header + payload)   # 一次寫入整個訊框，不會和其他訊息交錯
        except Exception:
            self.closed = True

    def send_json(self, obj, droppable=False):
        if droppable and self.writer.transport.get_write_buffer_size() > MAX_BUFFER:
            return
        self.send_frame(0x1, json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode('utf-8'))

    # ---------- WebSocket 接收 ----------
    async def recv_message(self):
        """回傳一則完整的文字訊息（str）；連線關閉時回傳 None。"""
        chunks, msg_opcode = [], None
        while True:
            head = await self.reader.readexactly(2)
            fin, opcode = head[0] & 0x80, head[0] & 0x0F
            masked, n = head[1] & 0x80, head[1] & 0x7F
            if n == 126:
                n = struct.unpack('!H', await self.reader.readexactly(2))[0]
            elif n == 127:
                n = struct.unpack('!Q', await self.reader.readexactly(8))[0]
            if n > 4 * 1024 * 1024:
                return None
            mask = await self.reader.readexactly(4) if masked else b'\x00\x00\x00\x00'
            data = bytearray(await self.reader.readexactly(n))
            for i in range(n):
                data[i] ^= mask[i & 3]
            if opcode == 0x8:          # 關閉
                self.send_frame(0x8, b'')
                return None
            if opcode == 0x9:          # ping → pong
                self.send_frame(0xA, bytes(data))
                continue
            if opcode == 0xA:          # pong
                continue
            if opcode in (0x1, 0x2):
                msg_opcode = opcode
                chunks = [bytes(data)]
            elif opcode == 0x0:        # 分段訊息的後續段
                chunks.append(bytes(data))
            if fin and msg_opcode is not None:
                return b''.join(chunks).decode('utf-8', 'replace')


def roster(room):
    return {'t': 'roster', 'host': 'host' in room.clients, 'game': room.game, 'room': room.name,
            'players': {r: True for r in room.clients if r != 'host'}}


def name_of(room, role):
    return room.names.get(role, role)


def room_summary():
    parts = []
    for room in rooms.values():
        who = '、'.join(name_of(room, r) for r in room.clients)
        parts.append(f'[{room.label}] {who}')
    return parts


def broadcast(room, obj, exclude=None, droppable=False):
    for c in list(room.clients.values()):
        if c is not exclude:
            c.send_json(obj, droppable)


def status_page():
    import html
    lines = ''.join(f'<li>{html.escape(x)}</li>' for x in room_summary()) or '<li>（尚無）</li>'
    return (f'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<h3>無人機足球區網伺服器運作中</h3><p>目前進行中的場地：</p><ul>{lines}</ul>'
            f'<p><a href="/">遊戲網頁列表</a></p>').encode('utf-8')


def resolve_path(url_path):
    """把網址路徑轉成根目錄下的實際檔案路徑；不在根目錄內、隱藏資料夾或找不到時回傳 None。"""
    from urllib.parse import unquote
    parts = [p for p in unquote(url_path.split('?', 1)[0].split('#', 1)[0]).replace('\\', '/').split('/') if p not in ('', '.')]
    if any(p == '..' or p in HIDDEN or '\x00' in p for p in parts):
        return None
    full = os.path.realpath(os.path.join(WEB_ROOT, *parts))
    if full != WEB_ROOT and not full.startswith(WEB_ROOT + os.sep):
        return None
    if os.path.isdir(full):
        idx = os.path.join(full, 'index.html')
        return idx if os.path.isfile(idx) else full
    return full if os.path.isfile(full) else None


def dir_listing(url_path, full):
    import html
    base = '/' + url_path.strip('/')
    base = '' if base == '/' else base
    names = sorted(n for n in os.listdir(full) if n not in HIDDEN and not n.startswith('.'))
    items = ''.join(f'<li><a href="{html.escape(base + "/" + n + ("/" if os.path.isdir(os.path.join(full, n)) else ""))}">'
                    f'{html.escape(n)}{"/" if os.path.isdir(os.path.join(full, n)) else ""}</a></li>' for n in names)
    return (f'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<h3>{html.escape(base or "/")}</h3><ul>{items}</ul>').encode('utf-8')


async def serve_http(conn, method, url_path):
    """一般網頁請求：提供遊戲網頁與其附屬檔案（只允許 GET／HEAD）。"""
    status, ctype, body, extra = '200 OK', 'text/html; charset=utf-8', b'', ''
    path_only = url_path.split('?', 1)[0]
    if method not in ('GET', 'HEAD'):
        status, body = '405 Method Not Allowed', b'405'
    elif path_only.rstrip('/') == '/__status':
        body = status_page()
    else:
        full = resolve_path(url_path)
        if full is None:
            status, body = '404 Not Found', '<meta charset="utf-8">找不到這個檔案（404）'.encode('utf-8')
        elif os.path.isdir(full):
            if not path_only.endswith('/'):
                status, extra = '301 Moved Permanently', f'Location: {path_only}/\r\n'
            else:
                body = dir_listing(path_only, full)
        else:
            ext = os.path.splitext(full)[1].lower()
            ctype = MIME.get(ext) or mimetypes.guess_type(full)[0] or 'application/octet-stream'
            try:
                with open(full, 'rb') as f:
                    body = f.read()
            except OSError:
                status, body = '404 Not Found', b'404'
    conn.writer.write((f'HTTP/1.1 {status}\r\nContent-Type: {ctype}\r\nContent-Length: {len(body)}\r\n'
                       f'Cache-Control: no-cache\r\nAccess-Control-Allow-Origin: *\r\n{extra}Connection: close\r\n\r\n').encode('latin-1')
                      + (b'' if method == 'HEAD' else body))
    await conn.writer.drain()


async def handshake(conn):
    """處理 HTTP 升級請求；一般瀏覽器開啟網址時提供遊戲網頁（/__status 為伺服器狀態頁）。"""
    raw = await conn.reader.readuntil(b'\r\n\r\n')
    lines = raw.decode('latin-1').split('\r\n')
    headers = {}
    for line in lines[1:]:
        if ':' in line:
            k, v = line.split(':', 1)
            headers[k.strip().lower()] = v.strip()
    key = headers.get('sec-websocket-key')
    if headers.get('upgrade', '').lower() != 'websocket' or not key:
        req = lines[0].split(' ')
        await serve_http(conn, req[0] if req else 'GET', req[1] if len(req) > 1 else '/')
        return False
    accept = base64.b64encode(hashlib.sha1((key + GUID).encode()).digest()).decode()
    conn.writer.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
                       f'Sec-WebSocket-Accept: {accept}\r\n\r\n').encode())
    await conn.writer.drain()
    return True


async def handle(reader, writer):
    conn = Conn(reader, writer)
    try:
        if not await handshake(conn):
            writer.close()
            return
        while True:
            try:
                text = await asyncio.wait_for(conn.recv_message(), IDLE_TIMEOUT)
            except asyncio.TimeoutError:
                if conn.room:
                    log(f'逾時：[{conn.room.label}] {name_of(conn.room, conn.role)}（{IDLE_TIMEOUT} 秒沒有回應，視為斷線）')
                break
            if text is None:
                break
            try:
                msg = json.loads(text)
            except ValueError:
                continue
            t = msg.get('t')
            if t == 'ping':   # 連線檢查（主機與玩家都會送）
                conn.send_json({'t': 'pong', 'c': msg.get('c')})
                continue

            if t == 'hello':
                role, game, rname, cid = msg.get('role'), msg.get('game'), msg.get('room') or '1', msg.get('cid')
                if conn.role is not None:
                    continue   # 一條連線只登入一次
                if not isinstance(role, str) or not ROLE_RE.match(role) or not isinstance(game, str) or not ROLE_RE.match(game.replace('_', '-')):
                    conn.send_json({'t': 'error', 'msg': '未知的角色或遊戲', 'fatal': True})
                    continue
                rname = str(rname).strip()[:20]
                if not ROOM_RE.match(rname):
                    conn.send_json({'t': 'error', 'msg': '場地名稱不能有特殊符號', 'fatal': True})
                    continue
                room = rooms.get((game, rname)) or Room(game, rname)
                old = room.clients.get(role)
                if old is not None and not old.closed:
                    if not cid or old.cid != cid:
                        who = '主機' if role == 'host' else '這個位置'
                        conn.send_json({'t': 'error', 'fatal': True,
                                        'msg': f'場地「{rname}」的{who}已經有人使用，請換一個場地名稱或位置'})
                        log(f'拒絕：[{room.label}] {msg.get("name") or role} 已有人使用  {conn.addr[0] if conn.addr else ""}')
                        continue
                    # 同一個分頁重新連線（舊連線還沒斷乾淨）：新的連線接手，舊的關掉
                    old.closed = True
                    try:
                        old.writer.close()
                    except Exception:
                        pass
                rooms[(game, rname)] = room
                if role == 'host':
                    room.title = str(msg.get('title') or game)[:60]
                conn.room, conn.cid, conn.role = room, cid, role
                room.names[role] = str(msg.get('name') or role)[:40]
                room.clients[role] = conn
                conn.send_json({'t': 'welcome', 'role': role, 'room': rname})
                log(f'加入：[{room.label}] {name_of(room, role)}  {conn.addr[0] if conn.addr else ""}')
                broadcast(room, roster(room))
                if role != 'host':
                    if 'host' in room.clients:
                        room.clients['host'].send_json({'t': 'join', 'from': role})
                    else:
                        # 同場地名稱有別的遊戲在進行：多半是玩家開錯網頁，提醒一下（不擋，主機可能稍後才連上）
                        others = [r.title for (g, n), r in rooms.items() if n == rname and g != game and 'host' in r.clients]
                        if others:
                            conn.send_json({'t': 'error', 'msg': f'場地「{rname}」的主機開的是「{others[0]}」，請確認你開的遊戲是否正確'})
                continue

            if conn.role is None:
                continue

            room = conn.room
            if conn.role == 'host':
                # 主機送出的訊息：有指定 to 就只送給那位玩家，否則送給所有玩家
                to = msg.pop('to', None)
                droppable = (t == 's')   # 比賽狀態每秒很多次，網路塞住時可以丟；通知與事件不丟
                if to:
                    c = room.clients.get(to)
                    if c:
                        c.send_json(msg, droppable)
                else:
                    broadcast(room, msg, exclude=conn, droppable=droppable)
            else:
                # 玩家送出的訊息（按鍵、起飛／降落指令、ping）一律轉給主機，並標上是誰送的
                host = room.clients.get('host')
                if host:
                    msg['from'] = conn.role
                    host.send_json(msg)
            if writer.transport.get_write_buffer_size() > 0:
                await writer.drain()
    except (asyncio.IncompleteReadError, ConnectionError, asyncio.LimitOverrunError, OSError):
        pass
    finally:
        conn.closed = True
        room = conn.room
        if room and room.clients.get(conn.role) is conn:
            del room.clients[conn.role]
            log(f'離開：[{room.label}] {name_of(room, conn.role)}')
            broadcast(room, roster(room))
            if conn.role != 'host' and 'host' in room.clients:
                room.clients['host'].send_json({'t': 'leave', 'from': conn.role})
            if not room.clients:
                rooms.pop((room.game, room.name), None)
        try:
            writer.close()
        except Exception:
            pass


def lan_addresses():
    ips = set()
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except OSError:
        pass
    try:   # 不會真的送出封包，只是讓系統選出對外的網卡位址
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('192.168.0.1', 9))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    return sorted(ip for ip in ips if not ip.startswith('127.'))


async def main():
    server = await asyncio.start_server(handle, '0.0.0.0', PORT)
    print('=' * 60)
    print(' 無人機足球 區網連線對戰伺服器')
    print('=' * 60)
    ips = lan_addresses()
    if ips:
        print(' 請在玩家電腦的連線畫面輸入以下其中一個伺服器位址：')
        for ip in ips:
            print(f'     ws://{ip}:{PORT}')
    else:
        print(f' 找不到區網位址，請用 ipconfig 查詢本機 IPv4 位址，格式為 ws://<IP>:{PORT}')
    print(f' 主機（本機）可直接使用：ws://127.0.0.1:{PORT}')
    if ips:
        print(' 同時提供遊戲網頁（FPV 眼鏡、平板直接用瀏覽器開）：')
        print(f'     http://{ips[0]}:{PORT}/   （網頁列表）')
        print(f'     http://{ips[0]}:{PORT}/Blockly/fpv.html   （FPV 穿越闖關）')
    print(' 第一次執行時若跳出 Windows 防火牆視窗，請勾選「私人網路」並允許存取。')
    print(' 可同時進行多場比賽：每場的主機與玩家填同一個「場地名稱」即可（不同遊戲互不影響）。')
    print(' 關閉這個視窗即停止伺服器。')
    print('-' * 60, flush=True)
    async with server:
        await server.serve_forever()


if __name__ == '__main__':
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
