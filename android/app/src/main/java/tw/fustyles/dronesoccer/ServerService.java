// 作者：法蘭斯 (台灣高雄)
// 網站：https://github.com/fustyles
package tw.fustyles.dronesoccer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import tw.fustyles.dronesoccer.server.CertUtil;

import tw.fustyles.dronesoccer.server.LanServer;

/**
 * 前景服務：讓伺服器在切到其他 App、關掉螢幕時繼續運作（通知列會顯示「伺服器運作中」）。
 */
public class ServerService extends Service {
    static final String ACTION_STOP = "tw.fustyles.dronesoccer.STOP";
    private static final String CHANNEL = "server";
    private static final int NOTIFY_ID = 1;

    static volatile LanServer server;
    static volatile String error;

    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;

    static boolean isRunning() { return server != null && server.isRunning(); }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopEverything();
            return START_NOT_STICKY;
        }
        goForeground();
        if (server == null) {
            LanServer s = new LanServer(LanServer.DEFAULT_PORT, new AssetSource(getAssets()));
            try {
                s.start();
                server = s;
                error = null;
                if (prefs(this).getBoolean("tls", false)) startTls(this, s);   // 上次有開加密連線（實驗）就自動開啟
            } catch (IOException e) {
                error = "無法啟動伺服器（埠號 " + LanServer.DEFAULT_PORT + "）：" + e.getMessage()
                        + "\n可能有其他程式（例如 Termux 裡的 lan_server.py）正在使用這個埠號，請先關閉它再重新開啟 App。";
                stopForeground(STOP_FOREGROUND_REMOVE);   // 沒有成功啟動就不要顯示「運作中」
                stopSelf();
                return START_NOT_STICKY;
            }
        }
        acquireLocks();
        return START_STICKY;
    }

    private void goForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "區網伺服器", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("伺服器運作中時顯示");
            nm.createNotificationChannel(ch);
        }
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPi = PendingIntent.getActivity(this, 0, open, piFlags);
        Intent stop = new Intent(this, ServerService.class).setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(this, 1, stop, piFlags);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setSmallIcon(R.drawable.ic_stat_server)
                .setContentTitle("無人機足球 區網伺服器運作中")
                .setContentText("點一下回到 App 查看連線網址")
                .setContentIntent(openPi)
                .setOngoing(true)
                .addAction(new Notification.Action.Builder(null, "停止伺服器", stopPi).build());
        Notification n = b.build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(NOTIFY_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(NOTIFY_ID, n);
    }

    @SuppressWarnings("deprecation")
    private void acquireLocks() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "DroneSoccer:server");
                wakeLock.setReferenceCounted(false);
                wakeLock.acquire();
            }
            if (wifiLock == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) {
                    int mode = Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF;
                    wifiLock = wm.createWifiLock(mode, "DroneSoccer:server");
                    wifiLock.setReferenceCounted(false);
                    wifiLock.acquire();
                }
            }
        } catch (Exception ignored) {
            // 鎖定失敗不影響伺服器運作，只是關螢幕後可能較容易延遲
        }
    }

    private void stopEverything() {
        LanServer s = server;
        server = null;
        if (s != null) s.stop();
        try { if (wakeLock != null && wakeLock.isHeld()) wakeLock.release(); } catch (Exception ignored) { }
        try { if (wifiLock != null && wifiLock.isHeld()) wifiLock.release(); } catch (Exception ignored) { }
        wakeLock = null;
        wifiLock = null;
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    // ======================= 加密連線（實驗） =======================
    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences("server", Context.MODE_PRIVATE);
    }

    /** 開關加密連線（實驗）；回傳空字串表示成功，否則為錯誤訊息。設定會記住，下次開 App 沿用。 */
    static String setTls(Context ctx, boolean on) {
        prefs(ctx).edit().putBoolean("tls", on).apply();
        LanServer s = server;
        if (s == null) return "伺服器尚未啟動";
        if (!on) { s.stopTls(); return ""; }
        return startTls(ctx, s);
    }

    /** 第一次使用時在手機上產生自簽憑證（私鑰只存在 App 私有資料夾），之後沿用同一張 */
    private static synchronized String startTls(Context ctx, LanServer s) {
        try {
            SharedPreferences sp = prefs(ctx);
            File f = new File(ctx.getFilesDir(), "tls.p12");
            String pw = sp.getString("tlsPw", null);
            byte[] ks = (pw != null && f.isFile()) ? readFile(f) : null;
            if (ks == null) {
                byte[] r = new byte[18];
                new SecureRandom().nextBytes(r);
                StringBuilder b = new StringBuilder();
                for (byte x : r) b.append(String.format("%02x", x & 0xff));
                pw = b.toString();
                List<String> ips = new ArrayList<>();
                for (Map<String, Object> a : LanServer.lanAddresses()) ips.add((String) a.get("ip"));
                ks = CertUtil.createKeyStore(pw.toCharArray(), ips);
                FileOutputStream out = new FileOutputStream(f);
                try { out.write(ks); } finally { out.close(); }
                sp.edit().putString("tlsPw", pw).apply();
            }
            s.startTls(CertUtil.sslContext(ks, pw.toCharArray()), LanServer.DEFAULT_TLS_PORT, CertUtil.fingerprint(ks, pw.toCharArray()));
            return "";
        } catch (Exception e) {
            String m = "無法開啟加密連線：" + e.getMessage();
            s.setTlsError(m);
            return m;
        }
    }

    private static byte[] readFile(File f) throws IOException {
        FileInputStream in = new FileInputStream(f);
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            return o.toByteArray();
        } finally {
            in.close();
        }
    }

    @Override
    public void onDestroy() {
        LanServer s = server;
        server = null;
        if (s != null) s.stop();
        try { if (wakeLock != null && wakeLock.isHeld()) wakeLock.release(); } catch (Exception ignored) { }
        try { if (wifiLock != null && wifiLock.isHeld()) wifiLock.release(); } catch (Exception ignored) { }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
