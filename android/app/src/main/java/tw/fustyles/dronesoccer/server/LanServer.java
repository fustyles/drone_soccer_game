// 作者：法蘭斯 (台灣高雄)
// 網站：https://github.com/fustyles
package tw.fustyles.dronesoccer.server;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.SimpleDateFormat;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.Enumeration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Pattern;

/**
 * 無人機足球 區網連線對戰伺服器（中繼＋網頁伺服器）── 與 lan_server.py 相同的通訊協定。
 *
 * · 只用 Java 標準函式庫：Android App 與電腦都能跑（電腦測試用 DesktopMain）。
 * · 同一個埠號（預設 8790）同時提供：
 *     一般網頁（遊戲選單與所有遊戲，玩家用瀏覽器打開 http://手機IP:8790/ 即可）
 *     WebSocket 中繼（遊戲網頁連到 ws://手機IP:8790）
 *     /__app/ 手機 App 的控制畫面、/__info 狀態資料（JSON）、/__status 狀態頁
 * · 伺服器本身不跑遊戲，只負責轉送訊息：
 *     玩家 → 伺服器 → 主機：按鍵與指令（起飛／降落）
 *     主機 → 伺服器 → 玩家：比賽狀態（每秒約 30 次）、通知、特效事件
 * · 每場比賽是一個「房間」（遊戲＋場地名稱）；每個房間只能有一台主機、每個位置只能有一位玩家，
 *   只有同一個瀏覽器分頁重新連線（cid 相同）才能接回原本的位置。
 */
public final class LanServer {
    public static final int DEFAULT_PORT = 8790;
    public static final int DEFAULT_TLS_PORT = 8791;   // 加密連線（實驗）：https:// 與 wss://
    private static final String GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
    private static final Pattern ROLE_RE = Pattern.compile("^[a-z0-9-]{1,24}$");
    private static final Pattern ROOM_RE = Pattern.compile("^[^\\x00-\\x1f<>&\"']{1,20}$");
    private static final int IDLE_TIMEOUT_MS = 15000;      // 這麼久沒收到任何訊息就視為斷線
    private static final long MAX_BUFFER = 512 * 1024;     // 某台網路卡住時，暫存超過這個量就先丟掉該台的比賽狀態
    private static final int MAX_MESSAGE = 4 * 1024 * 1024;
    private static final byte[] POISON = new byte[0];

    private final int port;
    private final FileSource files;
    private ServerSocket serverSocket;
    private volatile boolean running;
    private volatile ServerSocket tlsSocket;   // 加密連線（實驗）的監聽埠；未開啟時為 null
    private volatile int tlsPort;
    private volatile String tlsFingerprint = "", tlsError = "";
    private final long startedAt = System.currentTimeMillis();

    private final Map<String, Room> rooms = new LinkedHashMap<>();   // 遊戲 + "\n" + 場地名稱 → Room（以 this 同步）
    private final List<Conn> conns = Collections.synchronizedList(new ArrayList<Conn>());
    private final ArrayDeque<String> logLines = new ArrayDeque<>();
    private final SimpleDateFormat timeFmt = new SimpleDateFormat("HH:mm:ss", Locale.US);

    public LanServer(int port, FileSource files) {
        this.port = port;
        this.files = files;
    }

    public int getPort() { return port; }
    public boolean isRunning() { return running; }

    // ======================= 啟動／停止 =======================
    /** 開始監聽；埠號被占用等錯誤會丟出 IOException。 */
    public synchronized void start() throws IOException {
        if (running) return;
        ServerSocket ss = new ServerSocket();
        ss.setReuseAddress(true);
        ss.bind(new InetSocketAddress(port));   // 0.0.0.0：熱點、Wi-Fi、USB 網路分享都連得到
        serverSocket = ss;
        running = true;
        Thread t = new Thread(new Runnable() {
            @Override public void run() { acceptLoop(ss); }
        }, "lan-accept");
        t.setDaemon(true);
        t.start();
        log("伺服器已啟動，埠號 " + port);
    }

    /**
     * 開啟加密連線（實驗）：另一個埠號提供 https:// 網頁與 wss:// 連線，其餘功能完全相同。
     * 憑證由 CertUtil 自簽產生，瀏覽器第一次連線會警告，按「繼續前往」即可。
     */
    public synchronized void startTls(javax.net.ssl.SSLContext ctx, int port, String fingerprint) throws IOException {
        stopTls();
        final ServerSocket ss = ctx.getServerSocketFactory().createServerSocket();
        try {
            ss.setReuseAddress(true);
            ss.bind(new InetSocketAddress(port));
        } catch (IOException e) {
            try { ss.close(); } catch (IOException ignored) { }
            tlsError = "無法開啟加密連線埠號 " + port + "：" + e.getMessage();
            throw e;
        }
        tlsSocket = ss;
        tlsPort = port;
        tlsFingerprint = fingerprint == null ? "" : fingerprint;
        tlsError = "";
        Thread t = new Thread(new Runnable() {
            @Override public void run() { acceptLoop(ss); }
        }, "lan-accept-tls");
        t.setDaemon(true);
        t.start();
        log("加密連線（實驗）已開啟，埠號 " + port);
    }

    public synchronized void stopTls() {
        ServerSocket ss = tlsSocket;
        tlsSocket = null;
        if (ss != null) {
            try { ss.close(); } catch (IOException ignored) { }
            log("加密連線（實驗）已關閉");
        }
    }

    public boolean isTlsOn() { return tlsSocket != null; }
    public void setTlsError(String msg) { tlsError = msg == null ? "" : msg; }

    public void stop() {
        running = false;
        stopTls();
        try { if (serverSocket != null) serverSocket.close(); } catch (IOException ignored) { }
        List<Conn> copy;
        synchronized (conns) { copy = new ArrayList<>(conns); }
        for (Conn c : copy) c.close();
        log("伺服器已停止");
    }

    private void acceptLoop(ServerSocket listener) {
        while (running && !listener.isClosed()) {
            final Socket s;
            try {
                s = listener.accept();
            } catch (IOException e) {
                if (running && !listener.isClosed()) log("接受連線失敗：" + e.getMessage());
                continue;
            }
            Thread t = new Thread(new Runnable() {
                @Override public void run() { handle(s); }
            }, "lan-conn");
            t.setDaemon(true);
            t.start();
        }
    }

    // ======================= 紀錄 =======================
    public void log(String msg) {
        String line;
        synchronized (logLines) {
            line = timeFmt.format(new Date()) + " " + msg;
            logLines.addLast(line);
            while (logLines.size() > 200) logLines.removeFirst();
        }
        System.out.println(line);
    }

    // ======================= 房間與連線 =======================
    private static final class Room {
        final String game, name;
        String title;
        final Map<String, Conn> clients = new LinkedHashMap<>();   // role → Conn
        final Map<String, String> names = new LinkedHashMap<>();   // role → 顯示名稱
        Room(String game, String name) { this.game = game; this.name = name; this.title = game; }
        String label() { return game + "／" + name; }
        String nameOf(String role) { String n = names.get(role); return n != null ? n : role; }
    }

    private final class Conn {
        final Socket sock;
        final DataInputStream in;
        final OutputStream out;
        final String addr;
        volatile boolean closed;
        String role, cid;
        Room room;
        final LinkedBlockingQueue<byte[]> queue = new LinkedBlockingQueue<>();
        final AtomicLong queued = new AtomicLong();

        Conn(Socket s) throws IOException {
            sock = s;
            in = new DataInputStream(new BufferedInputStream(s.getInputStream(), 16384));
            out = new BufferedOutputStream(s.getOutputStream(), 65536);
            InetAddress a = s.getInetAddress();
            addr = a != null ? a.getHostAddress() : "";
        }

        /** 每條 WebSocket 連線一個傳送執行緒：網路慢的那台只會塞住自己的佇列，不會拖慢其他人。 */
        void startWriter() {
            Thread t = new Thread(new Runnable() {
                @Override public void run() {
                    try {
                        while (true) {
                            byte[] f = queue.take();
                            if (f == POISON) break;
                            out.write(f);
                            queued.addAndGet(-f.length);
                            if (queue.isEmpty()) out.flush();
                        }
                    } catch (Exception ignored) {
                    } finally {
                        close();
                    }
                }
            }, "lan-writer");
            t.setDaemon(true);
            t.start();
        }

        void sendFrame(int opcode, byte[] payload) {
            if (closed) return;
            int n = payload.length;
            byte[] f;
            if (n < 126) {
                f = new byte[2 + n];
                f[1] = (byte) n;
                System.arraycopy(payload, 0, f, 2, n);
            } else if (n < 65536) {
                f = new byte[4 + n];
                f[1] = 126;
                f[2] = (byte) (n >>> 8);
                f[3] = (byte) n;
                System.arraycopy(payload, 0, f, 4, n);
            } else {
                f = new byte[10 + n];
                f[1] = 127;
                for (int k = 0; k < 8; k++) f[2 + k] = (byte) (((long) n) >>> (56 - 8 * k));
                System.arraycopy(payload, 0, f, 10, n);
            }
            f[0] = (byte) (0x80 | opcode);
            queued.addAndGet(f.length);
            queue.offer(f);   // 一次放入整個訊框，不會和其他訊息交錯
        }

        void sendText(String text, boolean droppable) {
            if (droppable && queued.get() > MAX_BUFFER) return;
            sendFrame(0x1, text.getBytes(StandardCharsets.UTF_8));
        }

        void sendJson(Map<String, Object> obj) { sendText(Json.stringify(obj), false); }

        void close() {
            closed = true;
            queue.offer(POISON);
            try { sock.close(); } catch (IOException ignored) { }
        }

        /** 讀一則完整的文字訊息；連線關閉時回傳 null。 */
        String recvMessage() throws IOException {
            ByteArrayOutputStream chunks = null;
            boolean haveMsg = false;
            while (true) {
                int b0 = in.readUnsignedByte(), b1 = in.readUnsignedByte();
                boolean fin = (b0 & 0x80) != 0;
                int opcode = b0 & 0x0F;
                boolean masked = (b1 & 0x80) != 0;
                long n = b1 & 0x7F;
                if (n == 126) n = in.readUnsignedShort();
                else if (n == 127) n = in.readLong();
                if (n < 0 || n > MAX_MESSAGE) return null;
                byte[] mask = new byte[4];
                if (masked) in.readFully(mask);
                byte[] data = new byte[(int) n];
                in.readFully(data);
                if (masked) for (int k = 0; k < data.length; k++) data[k] ^= mask[k & 3];
                if (opcode == 0x8) { sendFrame(0x8, new byte[0]); return null; }   // 關閉
                if (opcode == 0x9) { sendFrame(0xA, data); continue; }             // ping → pong
                if (opcode == 0xA) continue;                                        // pong
                if (opcode == 0x1 || opcode == 0x2) {
                    chunks = new ByteArrayOutputStream();
                    chunks.write(data);
                    haveMsg = true;
                } else if (opcode == 0x0 && chunks != null) {                      // 分段訊息的後續段
                    if (chunks.size() + data.length > MAX_MESSAGE) return null;
                    chunks.write(data);
                }
                if (fin && haveMsg) return new String(chunks.toByteArray(), StandardCharsets.UTF_8);
            }
        }
    }

    private Map<String, Object> roster(Room room) {
        Map<String, Object> players = new LinkedHashMap<>();
        for (String r : room.clients.keySet()) if (!"host".equals(r)) players.put(r, Boolean.TRUE);
        return Json.obj("t", "roster", "host", room.clients.containsKey("host"), "game", room.game, "room", room.name, "players", players);
    }

    private void broadcast(Room room, String text, Conn exclude, boolean droppable) {
        for (Conn c : new ArrayList<>(room.clients.values())) if (c != exclude) c.sendText(text, droppable);
    }

    private static String str(Object o) { return o instanceof String ? (String) o : null; }

    // ======================= 每條連線 =======================
    private void handle(Socket s) {
        Conn conn;
        try {
            s.setTcpNoDelay(true);
            s.setSoTimeout(10000);
            conn = new Conn(s);
        } catch (IOException e) {
            try { s.close(); } catch (IOException ignored) { }
            return;
        }
        conns.add(conn);
        try {
            Map<String, String> headers = new LinkedHashMap<>();
            String requestLine = readRequest(conn.in, headers);
            if (requestLine == null) return;
            String key = headers.get("sec-websocket-key");
            String upgrade = headers.get("upgrade");
            if (upgrade == null || !upgrade.equalsIgnoreCase("websocket") || key == null) {
                serveHttp(conn, requestLine);
                return;
            }
            String accept = base64(MessageDigest.getInstance("SHA-1").digest((key + GUID).getBytes(StandardCharsets.ISO_8859_1)));
            conn.out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                    + "Sec-WebSocket-Accept: " + accept + "\r\n\r\n").getBytes(StandardCharsets.ISO_8859_1));
            conn.out.flush();
            conn.startWriter();
            s.setSoTimeout(IDLE_TIMEOUT_MS);
            wsLoop(conn);
        } catch (SocketTimeoutException e) {
            if (conn.room != null) {
                synchronized (this) {
                    log("逾時：[" + conn.room.label() + "] " + conn.room.nameOf(conn.role) + "（" + (IDLE_TIMEOUT_MS / 1000) + " 秒沒有回應，視為斷線）");
                }
            }
        } catch (EOFException ignored) {
        } catch (Exception ignored) {
        } finally {
            conn.closed = true;
            synchronized (this) {
                Room room = conn.room;
                if (room != null && room.clients.get(conn.role) == conn) {
                    room.clients.remove(conn.role);
                    log("離開：[" + room.label() + "] " + room.nameOf(conn.role));
                    broadcast(room, Json.stringify(roster(room)), null, false);
                    Conn host = room.clients.get("host");
                    if (!"host".equals(conn.role) && host != null) host.sendJson(Json.obj("t", "leave", "from", conn.role));
                    if (room.clients.isEmpty()) rooms.remove(room.game + "\n" + room.name);
                }
            }
            conn.close();
            conns.remove(conn);
        }
    }

    @SuppressWarnings("unchecked")
    private void wsLoop(Conn conn) throws IOException {
        while (true) {
            String text = conn.recvMessage();
            if (text == null) return;
            Map<String, Object> msg;
            try {
                Object o = Json.parse(text);
                if (!(o instanceof Map)) continue;
                msg = (Map<String, Object>) o;
            } catch (IllegalArgumentException e) {
                continue;
            }
            String t = str(msg.get("t"));
            if ("ping".equals(t)) {   // 連線檢查（主機與玩家都會送）
                conn.sendJson(Json.obj("t", "pong", "c", msg.get("c")));
                continue;
            }
            synchronized (this) {
                if ("hello".equals(t)) {
                    hello(conn, msg);
                    continue;
                }
                if (conn.role == null) continue;
                Room room = conn.room;
                if ("host".equals(conn.role)) {
                    // 主機送出的訊息：有指定 to 就只送給那位玩家，否則送給所有玩家
                    boolean droppable = "s".equals(t);   // 比賽狀態每秒很多次，網路塞住時可以丟；通知與事件不丟
                    if (msg.containsKey("to")) {
                        Object to = msg.remove("to");
                        String out = Json.stringify(msg);
                        String toRole = str(to);
                        if (toRole != null && !toRole.isEmpty()) {
                            Conn c = room.clients.get(toRole);
                            if (c != null) c.sendText(out, droppable);
                        } else {
                            broadcast(room, out, conn, droppable);
                        }
                    } else {
                        broadcast(room, text, conn, droppable);   // 原文轉送，省下重新編碼的時間
                    }
                } else {
                    // 玩家送出的訊息（按鍵、起飛／降落指令）一律轉給主機，並標上是誰送的
                    Conn host = room.clients.get("host");
                    if (host != null) {
                        msg.put("from", conn.role);
                        host.sendText(Json.stringify(msg), false);
                    }
                }
            }
        }
    }

    /** 登入（已在 synchronized(this) 內） */
    private void hello(Conn conn, Map<String, Object> msg) {
        if (conn.role != null) return;   // 一條連線只登入一次
        String role = str(msg.get("role")), game = str(msg.get("game")), cid = str(msg.get("cid"));
        Object rn = msg.get("room");
        String rname = (rn == null || "".equals(rn) || Boolean.FALSE.equals(rn)) ? "1" : (rn instanceof Double ? Json.stringify(rn) : String.valueOf(rn));
        if (role == null || !ROLE_RE.matcher(role).matches() || game == null || !ROLE_RE.matcher(game.replace('_', '-')).matches()) {
            conn.sendJson(Json.obj("t", "error", "msg", "未知的角色或遊戲", "fatal", true));
            return;
        }
        rname = rname.trim();
        if (rname.length() > 20) rname = rname.substring(0, 20);
        if (!ROOM_RE.matcher(rname).matches()) {
            conn.sendJson(Json.obj("t", "error", "msg", "場地名稱不能有特殊符號", "fatal", true));
            return;
        }
        String rkey = game + "\n" + rname;
        Room room = rooms.get(rkey);
        if (room == null) room = new Room(game, rname);
        Conn old = room.clients.get(role);
        if (old != null && !old.closed) {
            if (cid == null || cid.isEmpty() || !cid.equals(old.cid)) {
                String who = "host".equals(role) ? "主機" : "這個位置";
                conn.sendJson(Json.obj("t", "error", "fatal", true, "msg", "場地「" + rname + "」的" + who + "已經有人使用，請換一個場地名稱或位置"));
                String nm = str(msg.get("name"));
                log("拒絕：[" + room.label() + "] " + (nm != null && !nm.isEmpty() ? nm : role) + " 已有人使用  " + conn.addr);
                return;
            }
            old.close();   // 同一個分頁重新連線（舊連線還沒斷乾淨）：新的連線接手，舊的關掉
        }
        rooms.put(rkey, room);
        if ("host".equals(role)) {
            Object ti = msg.get("title");
            String title = (ti == null || "".equals(ti)) ? game : String.valueOf(ti);
            room.title = title.length() > 60 ? title.substring(0, 60) : title;
        }
        conn.room = room;
        conn.cid = cid;
        conn.role = role;
        Object nmo = msg.get("name");
        String name = (nmo == null || "".equals(nmo)) ? role : String.valueOf(nmo);
        room.names.put(role, name.length() > 40 ? name.substring(0, 40) : name);
        room.clients.put(role, conn);
        conn.sendJson(Json.obj("t", "welcome", "role", role, "room", rname));
        log("加入：[" + room.label() + "] " + room.nameOf(role) + "  " + conn.addr);
        broadcast(room, Json.stringify(roster(room)), null, false);
        if (!"host".equals(role)) {
            Conn host = room.clients.get("host");
            if (host != null) {
                host.sendJson(Json.obj("t", "join", "from", role));
            } else {
                // 同場地名稱有別的遊戲在進行：多半是玩家開錯網頁，提醒一下（不擋，主機可能稍後才連上）
                for (Room r : rooms.values()) {
                    if (r.name.equals(rname) && !r.game.equals(game) && r.clients.containsKey("host")) {
                        conn.sendJson(Json.obj("t", "error", "msg", "場地「" + rname + "」的主機開的是「" + r.title + "」，請確認你開的遊戲是否正確"));
                        break;
                    }
                }
            }
        }
    }

    // ======================= HTTP =======================
    /** 讀取請求列與標頭（標頭名稱轉小寫）；格式錯誤回傳 null。 */
    private static String readRequest(InputStream in, Map<String, String> headers) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        int state = 0;
        while (state < 4) {
            int c = in.read();
            if (c < 0) return null;
            buf.write(c);
            if (buf.size() > 32768) return null;
            if (c == '\r' && (state == 0 || state == 2)) state++;
            else if (c == '\n' && (state == 1 || state == 3)) state++;
            else state = (c == '\r') ? 1 : 0;
        }
        String[] lines = new String(buf.toByteArray(), StandardCharsets.ISO_8859_1).split("\r\n");
        for (int k = 1; k < lines.length; k++) {
            int p = lines[k].indexOf(':');
            if (p > 0) headers.put(lines[k].substring(0, p).trim().toLowerCase(Locale.US), lines[k].substring(p + 1).trim());
        }
        return lines.length > 0 ? lines[0] : null;
    }

    private void serveHttp(Conn conn, String requestLine) throws IOException {
        String[] parts = requestLine.split(" ");
        if (parts.length < 2 || !(parts[0].equals("GET") || parts[0].equals("HEAD"))) {
            respond(conn, 405, "text/plain; charset=utf-8", "只支援 GET".getBytes(StandardCharsets.UTF_8), false, null);
            return;
        }
        boolean head = parts[0].equals("HEAD");
        String target = parts[1];
        int q = target.indexOf('?');
        if (q >= 0) target = target.substring(0, q);
        int h = target.indexOf('#');
        if (h >= 0) target = target.substring(0, h);
        String path;
        try {
            path = URLDecoder.decode(target.replace("+", "%2B"), "UTF-8");
        } catch (IllegalArgumentException e) {
            respond(conn, 400, "text/plain; charset=utf-8", "網址格式錯誤".getBytes(StandardCharsets.UTF_8), head, null);
            return;
        }
        if (path.equals("/__info")) {
            respond(conn, 200, "application/json; charset=utf-8", infoJson().getBytes(StandardCharsets.UTF_8), head, null);
            return;
        }
        if (path.equals("/__status")) {
            respond(conn, 200, "text/html; charset=utf-8", statusPage().getBytes(StandardCharsets.UTF_8), head, null);
            return;
        }
        if (path.equals("/__app")) {
            respond(conn, 302, "text/plain; charset=utf-8", new byte[0], head, "/__app/");
            return;
        }
        if (!path.startsWith("/") || path.contains("..") || path.contains("\\") || path.indexOf('\0') >= 0 || path.contains("//")) {
            respond(conn, 404, "text/plain; charset=utf-8", "找不到檔案".getBytes(StandardCharsets.UTF_8), head, null);
            return;
        }
        String rel;
        if (path.startsWith("/__app/")) {
            rel = "app/" + path.substring(7);
            if (rel.endsWith("/")) rel += "control.html";
        } else {
            rel = "www" + path;
            if (rel.endsWith("/")) rel += "index.html";
        }
        byte[] body;
        try {
            InputStream is = files.open(rel);
            try { body = readAll(is); } finally { is.close(); }
        } catch (IOException e) {
            // 少了結尾斜線的資料夾（例如 /Keyboard）：導向 /Keyboard/
            boolean dir = false;
            if (!rel.endsWith(".html") && rel.lastIndexOf('.') < rel.lastIndexOf('/')) {
                try { files.open(rel + "/index.html").close(); dir = true; } catch (IOException ignored) { }
            }
            if (dir) respond(conn, 302, "text/plain; charset=utf-8", new byte[0], head, target + "/");
            else respond(conn, 404, "text/html; charset=utf-8",
                    "<meta charset=\"utf-8\"><h3>找不到這個網頁</h3><p><a href=\"/\">回到遊戲選單</a></p>".getBytes(StandardCharsets.UTF_8), head, null);
            return;
        }
        respond(conn, 200, contentType(rel), body, head, null);
    }

    private static void respond(Conn conn, int code, String type, byte[] body, boolean head, String location) throws IOException {
        String reason = code == 200 ? "OK" : code == 302 ? "Found" : code == 400 ? "Bad Request" : code == 405 ? "Method Not Allowed" : "Not Found";
        StringBuilder b = new StringBuilder();
        b.append("HTTP/1.1 ").append(code).append(' ').append(reason).append("\r\n");
        b.append("Content-Type: ").append(type).append("\r\n");
        b.append("Content-Length: ").append(body.length).append("\r\n");
        b.append("Cache-Control: no-cache\r\n");
        if (location != null) b.append("Location: ").append(location).append("\r\n");
        b.append("Connection: close\r\n\r\n");
        conn.out.write(b.toString().getBytes(StandardCharsets.UTF_8));
        if (!head) conn.out.write(body);
        conn.out.flush();
    }

    private static byte[] readAll(InputStream is) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        int n;
        while ((n = is.read(b)) > 0) o.write(b, 0, n);
        return o.toByteArray();
    }

    private static String contentType(String path) {
        String p = path.toLowerCase(Locale.US);
        String ext = p.substring(p.lastIndexOf('.') + 1);
        switch (ext) {
            case "html": case "htm": return "text/html; charset=utf-8";
            case "js": case "mjs": return "text/javascript; charset=utf-8";
            case "css": return "text/css; charset=utf-8";
            case "json": return "application/json; charset=utf-8";
            case "txt": case "md": case "ino": case "py": case "bat": return "text/plain; charset=utf-8";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "gif": return "image/gif";
            case "webp": return "image/webp";
            case "ico": return "image/x-icon";
            case "wasm": return "application/wasm";
            case "mp3": return "audio/mpeg";
            case "wav": return "audio/wav";
            case "ogg": return "audio/ogg";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "glb": return "model/gltf-binary";
            case "gltf": return "model/gltf+json";
            case "xlsx": return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            default: return "application/octet-stream";
        }
    }

    private static String base64(byte[] d) {
        final String tbl = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        StringBuilder b = new StringBuilder();
        for (int k = 0; k < d.length; k += 3) {
            int v = (d[k] & 0xff) << 16 | (k + 1 < d.length ? (d[k + 1] & 0xff) << 8 : 0) | (k + 2 < d.length ? (d[k + 2] & 0xff) : 0);
            b.append(tbl.charAt(v >> 18 & 63)).append(tbl.charAt(v >> 12 & 63));
            b.append(k + 1 < d.length ? tbl.charAt(v >> 6 & 63) : '=');
            b.append(k + 2 < d.length ? tbl.charAt(v & 63) : '=');
        }
        return b.toString();
    }

    // ======================= 狀態 =======================
    /** 本機的區網 IPv4 位址（熱點優先），每筆：ip、網卡名稱、種類（hotspot／usb／wifi／lan）。 */
    public static List<Map<String, Object>> lanAddresses() {
        List<Map<String, Object>> out = new ArrayList<>();
        try {
            Enumeration<NetworkInterface> en = NetworkInterface.getNetworkInterfaces();
            while (en != null && en.hasMoreElements()) {
                NetworkInterface ni = en.nextElement();
                try { if (!ni.isUp() || ni.isLoopback()) continue; } catch (Exception e) { continue; }
                String name = ni.getName() == null ? "" : ni.getName();
                // 行動數據、VPN 等網卡的位址玩家連不到，不列出
                if (name.matches("^(rmnet|ccmni|pdp|v4-|clat|dummy|tun|ppp|ipsec|ifb|sit|ip6).*")) continue;
                String kind;
                if (name.matches("^(ap|swlan|softap|wigig)\\d*.*") || name.matches("^wlan[1-9].*")) kind = "hotspot";
                else if (name.matches("^(rndis|usb|ncm)\\d*.*")) kind = "usb";
                else if (name.matches("^bt-pan.*")) kind = "bt";
                else if (name.matches("^wlan0.*")) kind = "wifi";
                else kind = "lan";
                Enumeration<InetAddress> as = ni.getInetAddresses();
                while (as.hasMoreElements()) {
                    InetAddress a = as.nextElement();
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress() || a.isLinkLocalAddress()) continue;
                    String ip = a.getHostAddress();
                    // 有些手機的熱點網卡也叫 wlan0：常見的熱點網段一併視為熱點
                    if (kind.equals("wifi") && (ip.startsWith("192.168.43.") || ip.startsWith("172.20.10."))) kind = "hotspot";
                    out.add(Json.obj("ip", ip, "name", name, "kind", kind));
                }
            }
        } catch (Exception ignored) { }
        final List<String> order = java.util.Arrays.asList("hotspot", "usb", "wifi", "lan", "bt");
        Collections.sort(out, new java.util.Comparator<Map<String, Object>>() {
            @Override public int compare(Map<String, Object> a, Map<String, Object> b) {
                return order.indexOf((String) a.get("kind")) - order.indexOf((String) b.get("kind"));
            }
        });
        return out;
    }

    public String infoJson() {
        List<Object> rs = new ArrayList<>();
        synchronized (this) {
            for (Room r : rooms.values()) {
                List<Object> members = new ArrayList<>();
                for (String role : r.clients.keySet()) members.add(Json.obj("role", role, "name", r.nameOf(role)));
                rs.add(Json.obj("game", r.game, "room", r.name, "title", r.title, "members", members));
            }
        }
        List<Object> lg;
        synchronized (logLines) { lg = new ArrayList<Object>(logLines); }
        return Json.stringify(Json.obj("port", port, "running", running, "uptime", (System.currentTimeMillis() - startedAt) / 1000.0,
                "tls", Json.obj("on", isTlsOn(), "port", isTlsOn() ? tlsPort : DEFAULT_TLS_PORT, "fingerprint", tlsFingerprint, "error", tlsError),
                "ips", lanAddresses(), "rooms", rs, "log", lg));
    }

    private String statusPage() {
        StringBuilder li = new StringBuilder();
        synchronized (this) {
            for (Room r : rooms.values()) {
                StringBuilder who = new StringBuilder();
                for (String role : r.clients.keySet()) { if (who.length() > 0) who.append('、'); who.append(r.nameOf(role)); }
                li.append("<li>").append(esc("[" + r.label() + "] " + who)).append("</li>");
            }
        }
        if (li.length() == 0) li.append("<li>（尚無）</li>");
        return "<meta charset=\"utf-8\"><h3>無人機足球區網伺服器運作中</h3><p>目前進行中的場地：</p><ul>" + li + "</ul><p><a href=\"/\">遊戲選單</a></p>";
    }

    private static String esc(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }
}
