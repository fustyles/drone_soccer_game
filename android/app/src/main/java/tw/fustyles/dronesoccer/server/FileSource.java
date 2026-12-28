// 作者：法蘭斯 (台灣高雄)
// 網站：https://github.com/fustyles
package tw.fustyles.dronesoccer.server;

import java.io.IOException;
import java.io.InputStream;

/**
 * 網頁檔案來源：Android 版從 App 內的 assets 讀取，電腦測試版從資料夾讀取。
 * path 為相對路徑，例如 "www/index.html"、"app/control.html"（已檢查過不含 ..）。
 * 找不到檔案（或是資料夾）時丟出 IOException。
 */
public interface FileSource {
    InputStream open(String path) throws IOException;
}
