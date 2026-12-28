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
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import java.io.IOException;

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
