// 作者：法蘭斯 (台灣高雄)
// 網站：https://github.com/fustyles
package tw.fustyles.dronesoccer;

import android.content.res.AssetManager;

import java.io.IOException;
import java.io.InputStream;

import tw.fustyles.dronesoccer.server.FileSource;

/** 從 App 內的 assets 讀取網頁：assets/www（遊戲，建置時自動複製）與 assets/app（控制畫面）。 */
final class AssetSource implements FileSource {
    private final AssetManager assets;

    AssetSource(AssetManager assets) { this.assets = assets; }

    @Override
    public InputStream open(String path) throws IOException {
        return assets.open(path, AssetManager.ACCESS_STREAMING);
    }
}
