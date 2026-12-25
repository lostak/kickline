package com.lostak.kickline;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;

import java.io.OutputStream;

/**
 * Pictures and videos out of the page and into the phone's gallery (src/clipper.js). A WebView has no downloads and no
 * share sheet of its own, so the page hands the file over in pieces: begin, chunk..., end. It lands in
 * Pictures/Kickline or Movies/Kickline, hidden from the gallery until it is whole, and can then be sent on.
 * Android 10 and later need no permission for that; older phones get a plain "didn't work".
 */
class MediaOut {
    static final long MOST = 80L * 1024 * 1024;
    final Activity act;
    int next = 1, open;
    Uri uri;
    OutputStream out;
    String type;
    long size;

    MediaOut(Activity a) { act = a; }

    static String folder(String type) { return type.startsWith("video/") ? "Movies/Kickline" : "Pictures/Kickline"; }
    static boolean known(String type) { return "video/mp4".equals(type) || "video/webm".equals(type) || "image/jpeg".equals(type); }
    static String clean(String name) {
        String n = name == null ? "" : name.replaceAll("[^A-Za-z0-9._-]", "");
        while (n.startsWith(".")) n = n.substring(1);
        return n.isEmpty() ? "kickline" : n.length() > 90 ? n.substring(n.length() - 90) : n;
    }

    synchronized int begin(String name, String mime) {
        drop();
        if (Build.VERSION.SDK_INT < 29 || !known(mime)) return 0;
        try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, clean(name));
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, folder(mime));
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            ContentResolver r = act.getContentResolver();
            uri = r.insert(mime.startsWith("video/") ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (uri == null) return 0;
            out = r.openOutputStream(uri);
            type = mime; size = 0;
            return open = next++;
        } catch (Exception e) { Log.w(MainActivity.TAG, "media begin", e); drop(); return 0; }
    }

    synchronized boolean chunk(int id, String b64) {
        if (id != open || out == null) return false;
        try {
            byte[] b = Base64.decode(b64, Base64.DEFAULT);
            size += b.length;
            if (size > MOST) { drop(); return false; }
            out.write(b);
            return true;
        } catch (Exception e) { Log.w(MainActivity.TAG, "media chunk", e); drop(); return false; }
    }

    synchronized boolean end(int id, boolean share) {
        if (id != open || out == null) return false;
        try {
            out.close(); out = null;
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.IS_PENDING, 0);
            act.getContentResolver().update(uri, v, null, null);
            Log.i(MainActivity.TAG, "media saved " + type + " " + size);
            final Uri u = uri; final String t = type;
            uri = null; open = 0;
            if (share) act.runOnUiThread(() -> {
                Intent s = new Intent(Intent.ACTION_SEND).setType(t).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                s.setClipData(android.content.ClipData.newRawUri("Kickline", u));
                try { act.startActivity(Intent.createChooser(s, "Share your clip")); } catch (Exception e) { Log.w(MainActivity.TAG, "media share", e); }
            });
            return true;
        } catch (Exception e) { Log.w(MainActivity.TAG, "media end", e); drop(); return false; }
    }

    // a file that never got finished is taken away again
    void drop() {
        try { if (out != null) out.close(); } catch (Exception e) { /* it is going anyway */ }
        if (uri != null) try { act.getContentResolver().delete(uri, null, null); } catch (Exception e) { /* gone already */ }
        out = null; uri = null; open = 0;
    }
}
