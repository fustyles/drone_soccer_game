// 作者：法蘭斯 (台灣高雄)
// 網站：https://github.com/fustyles
// 在電腦上直接執行 App 內的伺服器（開發測試用，不會打包進 App）：
//   javac -encoding UTF-8 -d /tmp/lanjava android/app/src/main/java/tw/fustyles/dronesoccer/server/*.java android/server-test/DesktopMain.java
//   java -cp /tmp/lanjava DesktopMain 8790 .
// 第二個參數是遊戲資料夾的上一層（含 index.html、Keyboard…），App 控制畫面讀 android/app/src/main/assets/app。

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;

import tw.fustyles.dronesoccer.server.FileSource;
import tw.fustyles.dronesoccer.server.LanServer;

public class DesktopMain {
    public static void main(String[] args) throws Exception {
        int port = args.length > 0 ? Integer.parseInt(args[0]) : LanServer.DEFAULT_PORT;
        final File root = new File(args.length > 1 ? args[1] : ".").getCanonicalFile();
        final File app = new File(root, "android/app/src/main/assets/app");
        LanServer s = new LanServer(port, new FileSource() {
            @Override public InputStream open(String path) throws IOException {
                File f = path.startsWith("app/") ? new File(app, path.substring(4)) : new File(root, path.substring(4));
                if (!f.isFile()) throw new IOException("not found");
                return new FileInputStream(f);
            }
        });
        s.start();
        System.out.println("http://127.0.0.1:" + port + "/   控制畫面：http://127.0.0.1:" + port + "/__app/");
        Thread.currentThread().join();
    }
}
