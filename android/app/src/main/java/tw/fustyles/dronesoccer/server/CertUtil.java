// 作者：法蘭斯 (台灣高雄)
// 網站：https://github.com/fustyles
package tw.fustyles.dronesoccer.server;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.math.BigInteger;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.cert.Certificate;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;

/**
 * 加密連線（實驗）用的自簽憑證：只用 Java 標準函式庫產生，不需要網路、不需要購買。
 * 每支手機第一次開啟加密連線時各自產生一組金鑰，私鑰只存在手機的 App 私有資料夾。
 * 瀏覽器不認識這張憑證，第一次連線時會警告，按「進階 → 繼續前往」即可使用。
 */
public final class CertUtil {
    public static final String ALIAS = "dronesoccer";

    private CertUtil() { }

    /** 產生新的金鑰與自簽憑證，回傳 PKCS12 金鑰庫的內容（可存成檔案）。 */
    public static byte[] createKeyStore(char[] password, List<String> ips) throws GeneralSecurityException, IOException {
        KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA");
        kpg.initialize(2048, new SecureRandom());
        KeyPair kp = kpg.generateKeyPair();
        X509Certificate cert = selfSign(kp, "Drone Soccer LAN Host", ips);
        KeyStore ks = KeyStore.getInstance("PKCS12");
        ks.load(null, null);
        ks.setKeyEntry(ALIAS, kp.getPrivate(), password, new Certificate[]{cert});
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ks.store(out, password);
        return out.toByteArray();
    }

    /** 由 PKCS12 金鑰庫建立 TLS 設定 */
    public static SSLContext sslContext(byte[] keyStore, char[] password) throws GeneralSecurityException, IOException {
        KeyStore ks = KeyStore.getInstance("PKCS12");
        InputStream in = new ByteArrayInputStream(keyStore);
        try { ks.load(in, password); } finally { in.close(); }
        KeyManagerFactory kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        kmf.init(ks, password);
        SSLContext ctx = SSLContext.getInstance("TLS");
        ctx.init(kmf.getKeyManagers(), null, new SecureRandom());
        return ctx;
    }

    /** 憑證的 SHA-256 指紋（顯示在控制畫面，方便比對瀏覽器看到的是不是這支手機） */
    public static String fingerprint(byte[] keyStore, char[] password) {
        try {
            KeyStore ks = KeyStore.getInstance("PKCS12");
            ks.load(new ByteArrayInputStream(keyStore), password);
            byte[] d = java.security.MessageDigest.getInstance("SHA-256").digest(ks.getCertificate(ALIAS).getEncoded());
            StringBuilder b = new StringBuilder();
            for (int k = 0; k < 6; k++) { if (k > 0) b.append(':'); b.append(String.format("%02X", d[k] & 0xff)); }
            return b.toString();
        } catch (Exception e) {
            return "";
        }
    }

    // ======================= 自簽 X.509 憑證（DER 編碼） =======================
    private static final byte[] OID_SHA256_RSA = oid(1, 2, 840, 113549, 1, 1, 11);
    private static final byte[] OID_CN = oid(2, 5, 4, 3);
    private static final byte[] OID_O = oid(2, 5, 4, 10);
    private static final byte[] OID_SAN = oid(2, 5, 29, 17);
    private static final byte[] OID_BASIC = oid(2, 5, 29, 19);
    private static final byte[] OID_EKU = oid(2, 5, 29, 37);
    private static final byte[] OID_SERVER_AUTH = oid(1, 3, 6, 1, 5, 5, 7, 3, 1);

    static X509Certificate selfSign(KeyPair kp, String cn, List<String> ips) throws GeneralSecurityException, IOException {
        long now = System.currentTimeMillis();
        Date from = new Date(now - 24L * 3600 * 1000);
        Date to = new Date(now + 3650L * 24 * 3600 * 1000);   // 十年
        byte[] name = seq(set(seq(cat(OID_CN, utf8(cn)))), set(seq(cat(OID_O, utf8("fustyles")))));
        byte[] algId = seq(cat(OID_SHA256_RSA, new byte[]{0x05, 0x00}));

        // 主體別名：localhost、127.0.0.1 與目前的區網位址（瀏覽器仍不會信任，只是讓憑證內容完整）
        ByteArrayOutputStream san = new ByteArrayOutputStream();
        san.write(tlv(0x82, "localhost".getBytes(StandardCharsets.US_ASCII)));
        san.write(tlv(0x87, new byte[]{127, 0, 0, 1}));
        if (ips != null) for (String ip : ips) {
            try {
                byte[] a = InetAddress.getByName(ip).getAddress();
                if (a.length == 4 && !(a[0] == 127)) san.write(tlv(0x87, a));
            } catch (Exception ignored) { }
        }
        byte[] exts = seq(
                seq(cat(OID_BASIC, tlv(0x04, seq(new byte[0])))),                      // CA:FALSE
                seq(cat(OID_EKU, tlv(0x04, seq(OID_SERVER_AUTH)))),                    // 伺服器驗證
                seq(cat(OID_SAN, tlv(0x04, seq(san.toByteArray())))));
        byte[] serial = new BigInteger(64, new SecureRandom()).abs().add(BigInteger.ONE).toByteArray();
        byte[] tbs = seq(
                tlv(0xA0, tlv(0x02, new byte[]{2})),                                   // 版本 v3
                tlv(0x02, serial),
                algId,
                name,
                seq(time(from), time(to)),
                name,
                kp.getPublic().getEncoded(),                                           // SubjectPublicKeyInfo
                tlv(0xA3, exts));
        Signature sig = Signature.getInstance("SHA256withRSA");
        sig.initSign(kp.getPrivate());
        sig.update(tbs);
        byte[] s = sig.sign();
        byte[] bits = new byte[s.length + 1];
        System.arraycopy(s, 0, bits, 1, s.length);
        byte[] der = seq(tbs, algId, tlv(0x03, bits));
        CertificateFactory cf = CertificateFactory.getInstance("X.509");
        return (X509Certificate) cf.generateCertificate(new ByteArrayInputStream(der));
    }

    private static byte[] time(Date d) {
        SimpleDateFormat f = new SimpleDateFormat("yyMMddHHmmss'Z'", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return tlv(0x17, f.format(d).getBytes(StandardCharsets.US_ASCII));   // UTCTime（2049 年前有效）
    }

    private static byte[] utf8(String s) { return tlv(0x0C, s.getBytes(StandardCharsets.UTF_8)); }

    private static byte[] seq(byte[]... parts) { return tlv(0x30, cat(parts)); }

    private static byte[] set(byte[]... parts) { return tlv(0x31, cat(parts)); }

    private static byte[] cat(byte[]... parts) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        for (byte[] p : parts) o.write(p, 0, p.length);
        return o.toByteArray();
    }

    private static byte[] tlv(int tag, byte[] value) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        o.write(tag);
        int n = value.length;
        if (n < 128) o.write(n);
        else if (n < 256) { o.write(0x81); o.write(n); }
        else if (n < 65536) { o.write(0x82); o.write(n >> 8); o.write(n); }
        else { o.write(0x83); o.write(n >> 16); o.write(n >> 8); o.write(n); }
        o.write(value, 0, n);
        return o.toByteArray();
    }

    private static byte[] oid(int... parts) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        o.write(parts[0] * 40 + parts[1]);
        for (int k = 2; k < parts.length; k++) {
            int v = parts[k];
            byte[] tmp = new byte[5];
            int n = 0;
            do { tmp[n++] = (byte) (v & 0x7F); v >>>= 7; } while (v != 0);
            for (int j = n - 1; j >= 0; j--) o.write(tmp[j] | (j > 0 ? 0x80 : 0));
        }
        return tlv(0x06, o.toByteArray());
    }

    /** 測試用：把 PKCS12 內的憑證寫成 DER 檔 */
    public static void writeCert(byte[] keyStore, char[] password, OutputStream out) throws GeneralSecurityException, IOException {
        KeyStore ks = KeyStore.getInstance("PKCS12");
        ks.load(new ByteArrayInputStream(keyStore), password);
        out.write(ks.getCertificate(ALIAS).getEncoded());
    }
}
