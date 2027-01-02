package com.lostak.kickline;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.util.Log;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * The photo you chose, as a copy of our own. The WebView refuses a file that the album touches between your tap and its look at it
 * ("NotReadableError": a photo just taken, or still on its way from the cloud), and lets go of it when the album does. So the photo is
 * copied the moment it is chosen and the page reads the copy. One at a time, in the cache, for this app only (exported=false).
 */
public class Picked extends ContentProvider {
    static final String AUTHORITY = "com.lostak.kickline.picked";
    static final long MOST = 80L << 20;      // (a photo of more than this is no photo)

    private static File dir(Context c) { return new File(c.getCacheDir(), "picked"); }

    /** Copies what u shows; the copy's address, or u itself where it can't be copied. Not on the main thread. */
    static Uri keep(Context c, Uri u) {
        File d = dir(c), f = new File(d, System.currentTimeMillis() + ".img"); d.mkdirs();
        File[] old = d.listFiles(); if (old != null) for (File o : old) if (!o.equals(f)) o.delete();
        for (int n = 0; n < 3; n++) {
            try (InputStream in = c.getContentResolver().openInputStream(u); OutputStream out = new FileOutputStream(f)) {
                if (in == null) throw new IOException("nothing there");
                byte[] b = new byte[65536]; long all = 0; for (int k; (k = in.read(b)) > 0; ) { all += k; if (all > MOST) throw new IOException("too big"); out.write(b, 0, k); }
                if (all > 0) { String t = c.getContentResolver().getType(u); return new Uri.Builder().scheme("content").authority(AUTHORITY).appendPath(f.getName()).appendQueryParameter("type", t == null ? "image/*" : t).build(); }
            } catch (IOException | RuntimeException e) { Log.w("KicklineWeb", "photo not copied yet: " + e); }
            try { Thread.sleep(400L * (n + 1)); } catch (InterruptedException e) { break; }
        }
        f.delete(); return u;
    }

    private File at(Uri u) throws FileNotFoundException {
        String n = u.getLastPathSegment(); File f = n != null && n.matches("\\d+\\.img") ? new File(dir(getContext()), n) : null;
        if (f == null || !f.isFile()) throw new FileNotFoundException(String.valueOf(u)); return f;
    }

    @Override public boolean onCreate() { return true; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(at(u), ParcelFileDescriptor.MODE_READ_ONLY); }
    @Override public String getType(Uri u) { String t = u.getQueryParameter("type"); return t == null ? "image/*" : t; }
    @Override public Cursor query(Uri u, String[] want, String where, String[] args, String order) {
        String[] cols = want != null ? want : new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }; MatrixCursor c = new MatrixCursor(cols, 1);
        try { File f = at(u); MatrixCursor.RowBuilder r = c.newRow(); for (String q : cols) r.add(OpenableColumns.SIZE.equals(q) ? (Object) f.length() : OpenableColumns.DISPLAY_NAME.equals(q) ? f.getName() : "last_modified".equals(q) ? (Object) f.lastModified() : "mime_type".equals(q) ? getType(u) : null); } catch (FileNotFoundException e) { /* an empty answer */ }
        return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String where, String[] args) { return 0; }
    @Override public int update(Uri u, ContentValues v, String where, String[] args) { return 0; }
}
