package com.lostak.kickline;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * Automatic updates from the first build. Reads version.json from the "android" release of
 * lostak/kickline ({versionCode, versionName, url, sha256}); a newer build is downloaded in the
 * background and installed through PackageInstaller:
 *  - once Kickline installed itself (it is its own installer of record, Android 12+), updates are
 *    silent and happen when you leave the app;
 *  - the very first self-update (the APK came from the browser) shows Android's one-tap "Update"
 *    dialog, right away while you're in the app. After that they're silent.
 * With no signal it just tries again later; the game never waits for it.
 */
public class Updater {
    static final String TAG = "KicklineUpdate";
    static final long CHECK_EVERY_MS = 30 * 60 * 1000L;

    final MainActivity a;
    final SharedPreferences prefs;
    volatile String state = "up to date";
    volatile String latest = "";          // newest versionName seen on the release (home screen button)
    volatile boolean checking;            // a check is running (the button shows "Checking...")
    volatile File ready;          // a downloaded, verified newer APK
    volatile boolean busy;

    Updater(MainActivity a) {
        this.a = a;
        this.prefs = a.getSharedPreferences("update", Context.MODE_PRIVATE);
    }

    String updateUrl() {
        try {
            ApplicationInfo ai = a.getPackageManager().getApplicationInfo(a.getPackageName(), PackageManager.GET_META_DATA);
            String u = ai.metaData != null ? ai.metaData.getString("kickline.update_url") : null;
            if (u != null && !u.isEmpty()) return u;
        } catch (Exception e) { /* fall through */ }
        return "https://github.com/lostak/kickline/releases/download/android/version.json";
    }

    boolean ownInstaller() {
        try {
            String who = Build.VERSION.SDK_INT >= 30
                ? a.getPackageManager().getInstallSourceInfo(a.getPackageName()).getInstallingPackageName()
                : a.getPackageManager().getInstallerPackageName(a.getPackageName());
            return a.getPackageName().equals(who);
        } catch (Exception e) { return false; }
    }

    // every time the app comes to the front: finish a pending one-time setup, offer it on first launch,
    // and look for a newer build (forced on launch, then at most every 30 min)
    boolean launched;
    void onForeground() {
        boolean first = !launched; launched = true;
        if (setupPending && canInstall()) { setupPending = false; selfInstall(); return; }
        if (ready != null && !ownInstaller()) { install(); return; }
        if (!ownInstaller() && !prefs.getBoolean("setupDone", false)) offerSetup();
        check(first);
    }

    boolean canInstall() { return Build.VERSION.SDK_INT < 26 || a.getPackageManager().canRequestPackageInstalls(); }

    // One time, the first launch: Android lets an app update itself silently only once it installed
    // itself. So Kickline reinstalls its own APK (or a newer one, if found) through PackageInstaller:
    // Android asks "allow from this source" once and "Update" once; from then on updates are silent.
    volatile boolean setupPending;
    void offerSetup() {
        a.showBanner("Turn on automatic updates (one time): tap here. Android asks twice, then Kickline updates itself silently.", (v) -> {
            if (canInstall()) { selfInstall(); return; }
            setupPending = true;
            try {
                a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName())));
            } catch (Exception e) { Log.w(TAG, "settings: " + e); }
        });
    }

    void selfInstall() {
        prefs.edit().putBoolean("setupDone", true).apply();
        if (ready == null) ready = new File(a.getPackageCodePath());     // this very APK: same version, now installed by Kickline
        state = "turning on automatic updates";
        install();
    }

    void onBackground() {
        if (ready != null && ownInstaller()) install();
    }

    void check(boolean force) {
        long now = System.currentTimeMillis();
        if (busy) return;
        if (!force && now - prefs.getLong("lastCheck", 0) < CHECK_EVERY_MS && ready == null) return;
        busy = true; checking = true;
        if (force) state = "checking";
        new Thread(() -> {
            try {
                JSONObject v = new JSONObject(new String(get(updateUrl(), 64 * 1024), "UTF-8"));
                prefs.edit().putLong("lastCheck", System.currentTimeMillis()).apply();
                long code = v.getLong("versionCode");
                latest = v.optString("versionName");
                if (code <= a.versionCode()) { state = "up to date"; ready = null; return; }
                state = "downloading " + v.optString("versionName");
                File f = new File(a.getCacheDir(), "update-" + code + ".apk");
                if (!f.exists() || !sha256(f).equalsIgnoreCase(v.optString("sha256"))) download(v.getString("url"), f);
                String want = v.optString("sha256");
                if (!want.isEmpty() && !sha256(f).equalsIgnoreCase(want)) { f.delete(); state = "download failed"; return; }
                ready = f;
                state = "update " + v.optString("versionName") + " ready";
                Log.i(TAG, "ready " + code + " own installer " + ownInstaller());
                a.runOnUiThread(() -> { if (!ownInstaller()) install(); });
            } catch (Exception e) {
                state = "offline, will check later";
                Log.i(TAG, "check failed: " + e);
            } finally { busy = false; checking = false; }
        }).start();
    }

    // The home screen's "Check for updates" (Bradley Dec 20: he dismissed Android's prompt by mistake
    // and had no way back). Checks now; a found update installs straight away with Android's prompt if
    // Kickline isn't its own installer yet, else the button turns into "Install" (installNow).
    void checkFromButton() { check(true); }
    void installNow() { a.runOnUiThread(() -> { if (ready != null) install(); else check(true); }); }
    String infoJson() {
        try {
            JSONObject o = new JSONObject();
            o.put("state", state); o.put("version", a.versionName()); o.put("latest", latest);
            o.put("ready", ready != null); o.put("checking", checking); o.put("own", ownInstaller()); o.put("canInstall", canInstall());
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }

    // Android asks once for permission to let Kickline install its own updates
    void install() {
        File f = ready;
        if (f == null) return;
        if (Build.VERSION.SDK_INT >= 26 && !a.getPackageManager().canRequestPackageInstalls()) {
            a.showBanner("A new Kickline is ready. Tap here, turn on \"Allow from this source\", then come back.", (v) -> {
                setupPending = true;
                try {
                    a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName())));
                } catch (Exception e) { Log.w(TAG, "settings: " + e); }
            });
            return;
        }
        a.showBanner(null, null);
        try {
            PackageInstaller pi = a.getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            p.setAppPackageName(a.getPackageName());
            if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            int id = pi.createSession(p);
            try (PackageInstaller.Session s = pi.openSession(id)) {
                try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("kickline.apk", 0, f.length())) {
                    byte[] buf = new byte[1 << 16]; int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    s.fsync(out);
                }
                Intent done = new Intent(a, UpdateReceiver.class);
                int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                s.commit(PendingIntent.getBroadcast(a, id, done, flags).getIntentSender());
            }
            ready = null;
            prefs.edit().putBoolean("setupDone", true).apply();
            state = "installing";
        } catch (Exception e) {
            Log.w(TAG, "install failed: " + e);
            state = "install failed, will retry";
        }
    }

    static void download(String url, File to) throws Exception {
        HttpURLConnection c = open(url);
        try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(to)) {
            byte[] buf = new byte[1 << 16]; int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        } finally { c.disconnect(); }
    }

    static byte[] get(String url, int max) throws Exception {
        HttpURLConnection c = open(url);
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192]; int n;
            while ((n = in.read(buf)) > 0) { b.write(buf, 0, n); if (b.size() > max) throw new Exception("too big"); }
            return b.toByteArray();
        } finally { c.disconnect(); }
    }

    // GitHub release downloads redirect to another host; follow up to 5 hops
    static HttpURLConnection open(String url) throws Exception {
        for (int hop = 0; hop < 5; hop++) {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(15000); c.setReadTimeout(30000);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Cache-Control", "no-cache");
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) { url = new URL(new URL(url), c.getHeaderField("Location")).toString(); c.disconnect(); continue; }
            if (code != 200) { c.disconnect(); throw new Exception("http " + code); }
            return c;
        }
        throw new Exception("too many redirects");
    }

    static String sha256(File f) {
        try (InputStream in = new FileInputStream(f)) {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[1 << 16]; int n;
            while ((n = in.read(buf)) > 0) d.update(buf, 0, n);
            StringBuilder sb = new StringBuilder();
            for (byte x : d.digest()) sb.append(String.format("%02x", x));
            return sb.toString();
        } catch (Exception e) { return ""; }
    }
}
