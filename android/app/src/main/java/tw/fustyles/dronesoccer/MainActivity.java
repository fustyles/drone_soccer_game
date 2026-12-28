// 作者：法蘭斯 (台灣高雄)
// 網站：https://github.com/fustyles
package tw.fustyles.dronesoccer;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import tw.fustyles.dronesoccer.server.LanServer;

/**
 * 主畫面：一個全螢幕瀏覽器，先顯示控制畫面（連線網址、QR Code、進行中的場地），
 * 也可以直接開遊戲選單，讓這支手機當主機或玩家。
 */
public class MainActivity extends Activity {
    private static final String LOCAL = "http://127.0.0.1:" + LanServer.DEFAULT_PORT;
    private WebView web;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private int waitTries;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        }
        startServer();

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0b1220"));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        web.addJavascriptInterface(new Bridge(), "DroneApp");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String host = u.getHost();
                if ("127.0.0.1".equals(host) || "localhost".equals(host)) return false;   // App 內的網頁
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }   // 外部連結交給瀏覽器
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError err) {
                if (request.isForMainFrame() && !ServerService.isRunning()) handler.postDelayed(MainActivity.this::loadWhenReady, 400);
            }
        });
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else loadWhenReady();
    }

    private void startServer() {
        Intent i = new Intent(this, ServerService.class);
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(i); else startService(i);
    }

    /** 等伺服器啟動後再載入控制畫面 */
    private void loadWhenReady() {
        if (ServerService.isRunning()) {
            waitTries = 0;
            web.loadUrl(LOCAL + "/__app/");
            return;
        }
        String err = ServerService.error;
        if (err != null || waitTries++ > 50) {
            String msg = err != null ? err : "伺服器沒有回應，請關閉 App 後重新開啟。";
            web.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='background:#0b1220;color:#fecaca;font:16px sans-serif;padding:20px;white-space:pre-wrap'>"
                    + msg.replace("&", "&amp;").replace("<", "&lt;") + "</body>", "text/html", "utf-8", null);
            return;
        }
        handler.postDelayed(this::loadWhenReady, 100);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (!ServerService.isRunning()) { startServer(); waitTries = 0; loadWhenReady(); }   // 從通知回來且伺服器已停：重新啟動
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web != null && web.canGoBack()) { web.goBack(); return; }
        moveTaskToBack(true);   // 不關閉：伺服器繼續在背景運作
        Toast.makeText(this, "伺服器仍在背景運作，可從通知列停止", Toast.LENGTH_SHORT).show();
    }

    @Override
    protected void onDestroy() {
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    /** 給控制畫面使用的功能（window.DroneApp） */
    private final class Bridge {
        @JavascriptInterface
        public void share(final String text) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
                try { startActivity(Intent.createChooser(i, "分享連線網址")); } catch (Exception ignored) { }
            });
        }

        @JavascriptInterface
        public void copy(final String text) {
            runOnUiThread(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("網址", text));
            });
        }

        /** 加密連線（實驗）開關：回傳空字串表示成功，否則為錯誤訊息（產生憑證約需 1～2 秒） */
        @JavascriptInterface
        public String setTls(boolean on) {
            return ServerService.setTls(MainActivity.this, on);
        }

        @JavascriptInterface
        public void quit() {
            runOnUiThread(() -> {
                startService(new Intent(MainActivity.this, ServerService.class).setAction(ServerService.ACTION_STOP));
                finishAndRemoveTask();
            });
        }
    }
}
