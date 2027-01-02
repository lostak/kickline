package com.lostak.kickline;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Kickline Offline: the Kickline web game run from files inside the APK (assets/www), served to a
 * WebView on https://appassets.androidplatform.net so ES modules and fetch work with no network.
 * Full screen (system bars hidden, swipe to peek); the root pads itself by the display cutout and
 * any bars that are showing, so nothing is drawn under the notch, status bar or navigation bar.
 */
public class MainActivity extends Activity {
    static final String TAG = "Kickline";
    static final String HOST = "appassets.androidplatform.net";
    static final String START = "https://" + HOST + "/index.html?app=android";

    WebView web;
    FrameLayout root;
    TextView banner;
    int inL, inT, inR, inB;      // notch + bar insets (device px), handed to the page as CSS variables
    Updater updater;
    final MediaOut media = new MediaOut(this);
    boolean selfTest;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);

        root = new FrameLayout(this);
        root.setBackgroundColor(0xFF0B0E24);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        banner = new TextView(this);
        banner.setBackgroundColor(0xF0141833);
        banner.setTextColor(Color.WHITE);
        banner.setTextSize(15);
        banner.setPadding(dp(16), dp(12), dp(16), dp(12));
        banner.setVisibility(View.GONE);
        FrameLayout.LayoutParams bl = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM);
        root.addView(banner, bl); banner.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> { if (b - t != ob - ot) v.post(this::pushInsets); });
        setContentView(root);
        padForInsets();
        immersive();

        lastExit = readLastExit();
        setupWebView();
        updater = new Updater(this);
        Intent in = getIntent();
        selfTest = in != null && in.getBooleanExtra("selftest", false);
        String go = goOf(in), spot = go != null ? go : in != null ? in.getStringExtra("spot") : null;
        String q = in != null ? in.getStringExtra("quality") : null;
        String extra = in != null ? in.getStringExtra("urlextra") : null;   // tests only, e.g. &sc=1
        // (nothing to restore when the page had been taken away before the app was)
        if (saved == null || go != null || web.restoreState(saved) == null) web.loadUrl(START + (q != null ? "&q=" + q : "") + (extra != null && extra.matches("(&[a-z]+=[a-z0-9]+)+") ? extra : "") + (spot != null ? "#" + spot : ""));
    }

    /** How the app's last run ended: "native" (a crash below Java: in this app that is the graphics driver), "other",
     *  or "" when the phone can't say (before Android 11). The page reads it once and steps the quality down. */
    volatile String lastExit = "";
    String readLastExit() {
        if (Build.VERSION.SDK_INT < 30) return "";
        try {
            android.content.SharedPreferences p = getSharedPreferences("exits", MODE_PRIVATE);
            long seen = p.getLong("seen", 0), newest = seen;
            String how = "other";
            for (android.app.ApplicationExitInfo i : getSystemService(android.app.ActivityManager.class).getHistoricalProcessExitReasons(null, 0, 8)) {
                if (!getPackageName().equals(i.getProcessName()) || i.getTimestamp() <= seen) continue;
                newest = Math.max(newest, i.getTimestamp());
                Log.i(TAG, "last exit: reason=" + i.getReason() + " " + i.getDescription());
                if (i.getReason() == android.app.ApplicationExitInfo.REASON_CRASH_NATIVE) how = "native";
            }
            p.edit().putLong("seen", newest).apply();
            return how;
        } catch (RuntimeException e) { return ""; }
    }

    int rebuilds;
    boolean front;                  // the app is on the screen
    String freed = "";              // where you were ("#spot") when the page was taken away in the background
    static String spotOf(WebView v) { String u = v.getUrl(); return u != null && u.contains("#") ? u.substring(u.indexOf('#')) : ""; }
    void newWebView() {
        web = new WebView(this);
        root.addView(web, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setupWebView();
    }

    void rebuildWebView(WebView dead) {
        String hash = spotOf(dead);
        root.removeView(dead);
        dead.destroy();
        newWebView();
        rebuilds++;
        // drop a quality step for the next load (the page reads ?q=); after 3 rebuilds stay on low
        String q = rebuilds >= 2 ? "low" : "medium";
        web.loadUrl(START + "&q=" + q + "&recovered=" + rebuilds + hash);
    }

    void setupWebView() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " KicklineAndroid/" + versionCode());
        web.setBackgroundColor(0xFF0B0E24);
        if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        web.addJavascriptInterface(new Bridge(), "KicklineApp");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i("KicklineWeb", m.messageLevel() + " " + m.message() + " @" + m.sourceId() + ":" + m.lineNumber());
                return true;
            }
            // a photo for your own deck (src/deckroom.js): the phone's own page of photos, which needs no permission
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                picked(null); picking = cb;
                try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PICK); return true; }
                catch (Exception e) { Log.w("KicklineWeb", "no page of photos", e); picking = null; return false; }
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return serve(r.getUrl().getHost(), r.getUrl().getPath());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                String h = r.getUrl().getHost();
                if (HOST.equals(h)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { /* no browser */ }
                return true;
            }
            @Override public void onPageFinished(WebView v, String url) { pushInsets(); if (selfTest) runSelfTest(); }
            // the page's renderer died (crash or killed for memory): never take the app down with it;
            // build a fresh WebView and reopen at the same spot, one quality step lower
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                Log.e(TAG, "renderer gone, crashed=" + d.didCrash() + " priority=" + d.rendererPriorityAtExit());
                // taken away while another app was open, because memory was short: no fault of the graphics, so nothing is
                // turned down, and the page comes back when the app does (a new one now would only be taken away too)
                if (!front && !d.didCrash()) { freed = spotOf(v); root.removeView(v); v.destroy(); web = null; Log.i(TAG, "page freed in the background"); }
                else rebuildWebView(v);
                return true;
            }
        });

    }

    // ---------- files from the APK ----------
    static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html"); TYPES.put("js", "text/javascript"); TYPES.put("mjs", "text/javascript");
        TYPES.put("css", "text/css"); TYPES.put("json", "application/json"); TYPES.put("png", "image/png");
        TYPES.put("jpg", "image/jpeg"); TYPES.put("svg", "image/svg+xml"); TYPES.put("woff2", "font/woff2");
        TYPES.put("wasm", "application/wasm"); TYPES.put("webp", "image/webp"); TYPES.put("txt", "text/plain");
    }

    WebResourceResponse serve(String host, String path) {
        if ("fonts.googleapis.com".equals(host)) {
            // the page also links Google Fonts; the same fonts ship in vendor/fonts, so answer at once, offline or not
            return respond(200, "text/css", new ByteArrayInputStream(new byte[0]));
        }
        if (!HOST.equals(host)) return null;           // anything else (maps, multiplayer) goes to the network as usual
        if (path == null || path.equals("/")) path = "/index.html";
        String rel = path.startsWith("/") ? path.substring(1) : path;
        if (rel.contains("..")) return respond(404, "text/plain", new ByteArrayInputStream(new byte[0]));
        int dot = rel.lastIndexOf('.');
        String type = TYPES.get(dot >= 0 ? rel.substring(dot + 1).toLowerCase() : "");
        if (type == null) type = "application/octet-stream";
        try {
            InputStream in = getAssets().open("www/" + rel);
            return respond(200, type, in);
        } catch (IOException e) {
            return respond(404, "text/plain", new ByteArrayInputStream(new byte[0]));
        }
    }

    static WebResourceResponse respond(int code, String type, InputStream in) {
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        h.put("Cache-Control", "no-cache");
        String charset = type.startsWith("text/") || type.equals("application/json") ? "utf-8" : null;
        return new WebResourceResponse(type, charset, code, code == 200 ? "OK" : "Not Found", h, in);
    }

    // ---------- full screen, clear of the notch and bars ----------
    void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    void padForInsets() {
        root.setOnApplyWindowInsetsListener((v, wi) -> {
            int l, t, r, b;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = wi.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                l = i.left; t = i.top; r = i.right; b = i.bottom;
            } else {
                l = wi.getSystemWindowInsetLeft(); t = wi.getSystemWindowInsetTop(); r = wi.getSystemWindowInsetRight(); b = wi.getSystemWindowInsetBottom();
                if (Build.VERSION.SDK_INT >= 28 && wi.getDisplayCutout() != null) {
                    android.view.DisplayCutout dc = wi.getDisplayCutout();
                    l = Math.max(l, dc.getSafeInsetLeft()); t = Math.max(t, dc.getSafeInsetTop());
                    r = Math.max(r, dc.getSafeInsetRight()); b = Math.max(b, dc.getSafeInsetBottom());
                }
            }
            // The game draws edge to edge (behind the camera hole too); the PAGE keeps its HUD clear of
            // the notch and bars through CSS (--sat etc. = max(env(), these)). Padding the view here as well
            // counted the notch twice: a ~170 px empty band over the HUD on the Pixel 10 (Dec 20 2026).
            // the keyboard: the page ends above it, so that what you type into is never under it (an app that draws edge to edge gets no room made for it by Android)
            int key = Build.VERSION.SDK_INT >= 30 && wi.isVisible(WindowInsets.Type.ime()) ? wi.getInsets(WindowInsets.Type.ime()).bottom : 0; if (key > 0) b = 0;
            if (web != null) { FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) web.getLayoutParams(); if (p.bottomMargin != key) { p.bottomMargin = key; web.setLayoutParams(p); } }
            inL = l; inT = t; inR = r; inB = b;
            FrameLayout.LayoutParams bl = (FrameLayout.LayoutParams) banner.getLayoutParams();
            bl.setMargins(l, 0, r, b + key); banner.setLayoutParams(bl);
            pushInsets();
            Log.i(TAG, "insets l=" + l + " t=" + t + " r=" + r + " b=" + b);
            return wi;
        });
    }

    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) immersive(); }

    // ---------- lifecycle ----------
    // ---- a long press on the app's icon: the place you skated last, today's challenge, the story (src/home.js quickList) ----
    /** Where an intent from there goes: a place of the page's own, never anything else */
    static String goOf(Intent in) { String g = in != null ? in.getStringExtra("go") : null; return g != null && g.matches("[a-z0-9-]{1,60}") ? g : null; }
    @Override protected void onNewIntent(Intent in) {
        super.onNewIntent(in); String go = goOf(in); if (go == null) return; Log.i(TAG, "go " + go);
        if (web == null) freed = "#" + go; else web.evaluateJavascript("(function(h){var k=window.__kickline;if(k&&k.goTo)k.goTo(h);else location.hash='#'+h})('" + go + "')", null);
    }
    void setGoes(String json) {
        try {
            ShortcutManager m = getSystemService(ShortcutManager.class); if (m == null) return; JSONArray L = new JSONArray(json); ArrayList<ShortcutInfo> all = new ArrayList<>();
            for (int i = 0; i < L.length() && i < 4; i++) {
                JSONObject o = L.getJSONObject(i); Intent to = new Intent(Intent.ACTION_VIEW).setClass(this, MainActivity.class).putExtra("go", o.getString("go")); if (goOf(to) == null) continue;
                all.add(new ShortcutInfo.Builder(this, o.getString("id")).setShortLabel(o.getString("name")).setLongLabel(o.getString("long")).setRank(i).setIcon(goIcon(o.optString("pic"))).setIntent(to).build());
            }
            m.setDynamicShortcuts(all); Log.i(TAG, "goes " + all.size());
        } catch (Exception e) { Log.w(TAG, "goes: " + e); }
    }
    /** The place's own picture as an icon (the launcher cuts its shape out of the middle two thirds), or the app's */
    Icon goIcon(String pic) {
        if (pic != null && pic.matches("[a-z0-9-]{1,60}")) try (InputStream f = getAssets().open("www/data/pics/" + pic + ".webp")) {
            Bitmap b = BitmapFactory.decodeStream(f); int n = dp(108), s = Math.min(b.getWidth(), b.getHeight()), x = (b.getWidth() - s) / 2; Bitmap c = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888);
            new Canvas(c).drawBitmap(b, new Rect(x, 0, x + s, s), new Rect(0, 0, n, n), new Paint(Paint.FILTER_BITMAP_FLAG)); return Icon.createWithAdaptiveBitmap(c);
        } catch (Exception e) { Log.w(TAG, "icon " + pic + ": " + e); }
        return Icon.createWithResource(this, R.mipmap.ic_launcher);
    }

    @Override protected void onResume() { super.onResume(); front = true;
        if (web == null) { newWebView(); web.loadUrl(START + freed); }
        web.onResume(); web.resumeTimers(); updater.onForeground(); }
    @Override protected void onPause() { front = false; if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onStop() { super.onStop(); updater.onBackground(); }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); if (web != null) web.saveState(out); }
    @Override protected void onDestroy() { if (web != null) web.destroy(); super.onDestroy(); }

    private static final int PICK = 41;
    private ValueCallback<Uri[]> picking;
    // (always answered, with nothing too: a page that waits for an answer never asks again)
    private void picked(Uri u) { ValueCallback<Uri[]> cb = picking; picking = null; if (cb != null) cb.onReceiveValue(u == null ? null : new Uri[] { u }); }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK) { super.onActivityResult(request, result, data); return; }
        Uri u = result == RESULT_OK && data != null ? data.getData() : null; if (u == null) { picked(null); return; }
        // (a copy of it, made off the main thread: Picked. Meanwhile another question may have come: this answer is for the one that was open)
        ValueCallback<Uri[]> cb = picking; new Thread(() -> { Uri mine = Picked.keep(getApplicationContext(), u); runOnUiThread(() -> { if (cb != null && cb == picking) picked(mine); }); }, "picked").start();
    }

    @Override public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        // one step out of what is open (main.js stepBack); on the list: leave the app (keeps it in memory)
        web.evaluateJavascript("(function(){var k=window.__kickline;if(k&&k.stepBack)return k.stepBack();var m=document.querySelector('.modal:not(.hide)');if(m){m.classList.add('hide');return 'modal'}"
            + "if(k&&k.g&&k.g.view==='play'){document.getElementById('tMap').click();return 'menu'}return 'list'})()", (r) -> {
            if (r == null || r.contains("list")) moveTaskToBack(true);
        });
    }

    // ---------- small helpers ----------
    int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    long versionCode() {
        try {
            PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
        } catch (Exception e) { return 0; }
    }

    String versionName() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
    }

    void showBanner(String text, View.OnClickListener tap) {
        runOnUiThread(() -> {
            bannerOn = text != null;
            if (bannerOn) { banner.setText(text); banner.setOnClickListener(tap); }
            drawBanner();
        });
    }

    // The banner lies over the bottom of the page, where the Ollie button is: never while skating. Everywhere else the page ends above it (pushInsets), as the tabs are down there.
    // The page says when a run starts and ends (Bridge.playing).
    boolean bannerOn, playing;
    void drawBanner() { banner.setVisibility(bannerOn && !playing ? View.VISIBLE : View.GONE); pushInsets(); }

    String insetsJson() {
        float d = getResources().getDisplayMetrics().density; int inB = this.inB + (banner != null && banner.getVisibility() == View.VISIBLE ? banner.getHeight() : 0);
        return "{\"t\":" + Math.round(inT / d) + ",\"r\":" + Math.round(inR / d) + ",\"b\":" + Math.round(inB / d) + ",\"l\":" + Math.round(inL / d) + "}";
    }
    void pushInsets() {
        if (web == null) return;
        web.evaluateJavascript("(function(i){window.__klInsets=i;var d=document.documentElement;if(!d)return;var s=d.style;"
            + "s.setProperty('--nat-t',i.t+'px');s.setProperty('--nat-r',i.r+'px');s.setProperty('--nat-b',i.b+'px');s.setProperty('--nat-l',i.l+'px')})(" + insetsJson() + ")", null);
    }

    // selftest (CI emulator check): actually play. Starts the tutorial when the welcome card is up,
    // holds push + steer (left, then right) like a thumb on the pad, ollies now and then, and reports
    // every 10 s: view, spot, tutorial step, frames drawn since the last report, GL context state.
    void runSelfTest() {
        new Handler(Looper.getMainLooper()).postDelayed(() -> { if (web != null) web.evaluateJavascript(
            "(function(){if(window.__klTest)return;window.__klTest=1;var k=window.__kickline,frames=0,longest=0,lastF=performance.now(),t0=Date.now();"
            + "(function f(){var n=performance.now();frames++;longest=Math.max(longest,Math.round(n-lastF));lastF=n;requestAnimationFrame(f)})();"
            + "var key=function(c,down){window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:c,key:c,bubbles:true}))};"
            + "var tut=document.getElementById('wTut');if(tut&&tut.offsetParent){tut.click()}"
            // story mode (spot "story"): skip the opening, talk to Pim, take the first mission, then skate it
            + "setInterval(function(){var S=k&&k.story;if(!S||!S.on||S.fading)return;var b=function(i){document.getElementById(i).click()};if(S.cine)b('stCineSkip');else if(S.talk)b('stNext');else if(!S.run)S.meet('pim')},700);"
            // the land to the horizon is made in what time is left over: a slow test phone gives it more
            + "setInterval(function(){var s=k&&k.scene;for(var i=0;i<20&&s&&s.landDue&&!s.grassDue&&!s.grassSteps;i++)s.growLand()},500);"
            // a photo into the gallery through the bridge (MediaOut), as the page does it; and what videos this phone can write
            + "setTimeout(function(){try{var c=document.createElement('canvas');c.width=c.height=64;var b=c.toDataURL('image/jpeg').split(',')[1],A=window.KicklineApp,i=A.mediaBegin('kickline-selftest.jpg','image/jpeg'),R=window.MediaRecorder;"
            + "console.log('KLMEDIA '+JSON.stringify({id:i,chunk:A.mediaChunk(i,b),end:A.mediaEnd(i,false),types:R?['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].filter(function(t){return R.isTypeSupported(t)}):null}))}catch(e){console.log('KLMEDIA failed '+e)}},15000);"
            + "var step=0;setInterval(function(){step++;var s=step%8;key('KeyW',true);key('KeyA',s<4);key('KeyD',s>=4);if(step%5==0){key('Space',true);setTimeout(function(){key('Space',false)},150)}},500);"
            + "var rep=function(){var gl=k&&k.scene&&k.scene.renderer&&k.scene.renderer.getContext();var tt=document.getElementById('tut');"
            + "console.log('KLSTATE '+JSON.stringify({t:Math.round((Date.now()-t0)/1000),app:document.body.classList.contains('appmode'),view:k&&k.g&&k.g.view,"
            + "spot:k&&k.level&&k.level.spot&&k.level.spot.id,tut:tt&&!tt.classList.contains('hide')?(tt.textContent||'').slice(0,40):null,frames:frames,"
            + "lost:gl?gl.isContextLost():null,kept:window.__klKept||null,q:JSON.parse(localStorage.getItem('kickline.settings')||'{}').quality||null,"
            + "spots:document.querySelectorAll('#specialList .spot').length,font:document.fonts?document.fonts.check('700 16px Manrope'):null,w:innerWidth,h:innerHeight,"
            + "story:(function(S){return S&&S.on?S.cine?'opening':S.run?S.run.m.id:S.talk?'talk':'roam':null})(k&&k.story),"
            + "land:k&&k.scene&&k.scene.hills?k.scene.hills.geometry.instanceCount:0,"
            // a real park out of the app's own files: how many houses round it, and that its ground is the painted one
            + "real:(function(G){return G&&G.pack?{id:G.pack.id,houses:G.surround?G.surround.buildings.length:0,painted:!!(G.imagery&&G.imagery.painted),sea:!!(G.surround&&G.surround.water)}:null})(k&&k.level&&k.level.geo),"
            + "nat:window.__klInsets||null,hudTop:(function(e){return e&&e.offsetParent?Math.round(e.getBoundingClientRect().top):null})(document.querySelector('#hud .tl')),"
            + "speed:k&&k.s?Math.round(Math.hypot(k.s.vel?k.s.vel.x:0,k.s.vel?k.s.vel.z:0)*3.6):null,longest:longest,pr:k&&k.scene&&k.scene.rung?k.scene.rung.pr:null}));frames=longest=0};"
            // after the ride: the sheets you read (not on Medium, which plays the Circuit and a rival then), one every 15 s, each measured (KLREAD) and then photographed by emulator-check.sh
            + "var read=function(btn,id,to){document.querySelectorAll('.modal').forEach(function(m){m.classList.add('hide')});document.getElementById(btn).click();"
            + "var g=document.querySelector('#'+id+' .glass'),B=g.getBoundingClientRect(),top=g.scrollTop,cut=[],n=0;"
            + "g.querySelectorAll('.nm b,.nm small,.how,.how kbd,.pts,.keys kbd,.keys span,h3,p').forEach(function(e){if(!e.textContent)return;n++;var r=document.createRange();r.selectNodeContents(e);var w=r.getBoundingClientRect();"
            + "if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!='inline'||w.right>B.right-8||w.left<B.left||getComputedStyle(e).textOverflow=='ellipsis')cut.push(e.textContent.slice(0,40))});"
            + "if(to){var h=[].filter.call(g.querySelectorAll('h3'),function(e){return e.textContent==to})[0];if(h)g.scrollTop+=h.getBoundingClientRect().top-B.top-20}"
            + "setTimeout(function(){console.log('KLREAD '+JSON.stringify({id:id,at:to||'top',texts:n,top:top,side:g.scrollWidth-g.clientWidth,cut:cut}))},3000)};"
            + "if(!/[?&]q=medium/.test(location.search)){setTimeout(function(){read('tMoves','moves')},150000);setTimeout(function(){read('tMoves','moves','Stance')},165000);setTimeout(function(){read('tHelp','help')},180000);"
            // and a trick shown by the game itself (KLSHOW): its own picture beside the game's, both alive, held at the keys (for good: the keys this test still skates with would let it go on), all of it between the bars of the phone
            + "setTimeout(function(){document.querySelectorAll('.modal').forEach(function(m){m.classList.add('hide')});document.getElementById('tMoves').click();document.querySelector('[data-see=\"Tre Flip\"]').click();var n=0,T=setInterval(function(){n++;var S=k.school;if(n<900&&(!S||!S.on||!S.now||S.now.held.indexOf('L')<0))return;clearInterval(T);if(S)Object.defineProperty(S,'held',{get:function(){return true},set:function(){},configurable:true});"
            + "setTimeout(function(){var g=S&&S.renderer&&S.renderer.getContext(),I=window.__klInsets||{},R=function(q){return document.querySelector(q).getBoundingClientRect()};console.log('KLSHOW '+JSON.stringify({on:!!(S&&S.on),n:n,drawn:g?S.renderer.info.render.triangles:0,lost:g?g.isContextLost():true,game:k.scene.renderer.getContext().isContextLost(),says:S?S.say.textContent:'',lit:[].map.call(document.querySelectorAll('#lsKeys .on b'),function(e){return e.textContent}),"
            + "top:Math.round(R('#lsTop').top-(I.t||0)),low:Math.round(innerHeight-(I.b||0)-R('#lsRow').bottom),pic:Math.round(R('#lsPic').height)}));setTimeout(pads,12000)},2500)},100)},195000);"
            // then the page to put the buttons where you want them (KLPADS): where WALK is, for a real finger to drag (emulator-check.sh), and once the phone's Back has closed it, where it went
            + "function pads(){document.querySelectorAll('.modal').forEach(function(m){m.classList.add('hide')});document.getElementById('tHelp').click();document.getElementById('hPads').click();var n=0,d=devicePixelRatio,I=window.__klInsets||{},T=setInterval(function(){var P=k.pads;if(++n<300&&!(P&&P.on))return;clearInterval(T);if(!P)return console.log('KLPADS {}');"
            + "setTimeout(function(){var A=P.rects(),w=A.walk,c=document.querySelector('#padRoom .glass').getBoundingClientRect(),low=0,top=9999;for(var q in A){low=Math.max(low,A[q].y+A[q].h);top=Math.min(top,A[q].y)}console.log('KLPADS '+JSON.stringify({x:Math.round((w.x+w.w/2)*d),y:Math.round((w.y+w.h/2)*d),by:Math.round(170*d),card:Math.round(c.top-(I.t||0)),free:Math.round(top-c.bottom),low:Math.round(innerHeight-(I.b||0)-low)}));"
            + "var C=setInterval(function(){if(P.on)return;clearInterval(C);console.log('KLPADEND '+JSON.stringify({walk:P.p.up.walk||null,kept:JSON.parse(localStorage.getItem('kickline.settings')).pads||null,lost:k.scene.renderer.getContext().isContextLost()}));setTimeout(deck,6000)},200)},1500)},200)}"
            // and the page of your own deck (KLDECK): where PHOTO is, for a real finger; the phone's page of photos comes up, and what is chosen there lands on the board (KLPHOTO)
            + "function deck(){document.querySelectorAll('.modal').forEach(function(m){m.classList.add('hide')});k.openDeckRoom(function(){});var n=0,d=devicePixelRatio,I=window.__klInsets||{},T=setInterval(function(){var D=k.deckRoom;if(++n<300&&!(D&&D.on&&D.V))return;clearInterval(T);if(!D)return console.log('KLDECK {}');"
            + "setTimeout(function(){var b=document.getElementById('dkPhoto').getBoundingClientRect(),w=document.getElementById('dkWords').getBoundingClientRect(),t=document.getElementById('dkDone').getBoundingClientRect();console.log('KLDECK '+JSON.stringify({wx:Math.round((w.x+w.width/2)*d),wy:Math.round((w.y+w.height/2)*d),x:Math.round((b.x+b.width/2)*d),y:Math.round((b.y+b.height/2)*d),low:Math.round(innerHeight-(I.b||0)-b.bottom),top:Math.round(t.top-(I.t||0)),board:Math.round(D.V.k)}));"
            + "var C=setInterval(function(){var q=D.d.items[0];if(!q)return;clearInterval(C);console.log('KLPHOTO '+JSON.stringify({k:q.k,ar:Math.round(q.ar*100)/100,bytes:q.src.length,lost:k.scene.renderer.getContext().isContextLost()}));words(innerHeight)},300)},1500)},200)}"
            // and its words, with the phone's keyboard up (KLWORDS): what you type is above it
            + "function words(h){var n=0,C=setInterval(function(){var e=document.getElementById('dkText');if(++n<200&&!(e&&innerHeight<h-120))return;clearInterval(C);setTimeout(function(){var r=e&&e.getBoundingClientRect();console.log('KLWORDS '+JSON.stringify({was:h,now:innerHeight,low:r?Math.round(innerHeight-r.bottom):-1,top:r?Math.round(r.top):-1}))},1500)},300)}}"
            // the desert, begun on Low: Medium is chosen in Settings while you ride. How many graphics programs that made between two frames, and the longest
            // wait (KLGFX): all at once it stood still for seconds (Bradley, Dec 27 2026: "changing the settings ... freezes the whole site")
            + "if(k&&k.level&&k.level.spot&&k.level.spot.id=='dryfork')setTimeout(function(){var P=WebGL2RenderingContext.prototype,L=P.linkProgram,n=0,most=0,all=0,slow=0,fr=0,t=performance.now(),b=t,on=1;"
            + "P.linkProgram=function(p){n++;all++;most=Math.max(most,n);return L.call(this,p)};(function f(){var w=performance.now();slow=Math.max(slow,w-t);t=w;n=0;fr++;if(on)requestAnimationFrame(f)})();"
            + "var q=document.getElementById('sQuality'),was=k.scene.renderer.shadowMap.enabled;q.value='medium';q.dispatchEvent(new Event('input',{bubbles:true}));var held=!!k.scene.swap;"
            + "var i=setInterval(function(){if(k.scene.swap)return;clearInterval(i);on=0;P.linkProgram=L;console.log('KLGFX '+JSON.stringify({was:was,held:held,now:k.scene.renderer.shadowMap.enabled,all:all,most:most,frames:fr,longest:Math.round(slow),ms:Math.round(performance.now()-b),lost:k.scene.renderer.getContext().isContextLost()}))},500)},130000);"
            // the battery saver, switched on as the menu does it while the big map runs on High (KLSAVE): the pixels before, with it and after, and what the phone says about its battery
            + "if(k&&k.level&&k.level.spot&&k.level.spot.id=='titan-mega'&&/[?&]q=high/.test(location.search))setTimeout(function(){var S=k.scene,pr=function(){return S.rung&&S.rung.pr},R=S.renderer.info.render,b=document.querySelector('#saver button'),o={was:pr()},f=R.frame,g0=k.g.time;b.click();o.on=pr();o.says=b.textContent;"
            + "setTimeout(function(){o.frames=R.frame-f;o.secs=Math.round((k.g.time-g0)*10)/10;o.line=document.querySelector('#saver small').textContent;o.lost=S.renderer.getContext().isContextLost();b.click();o.back=pr();o.off=b.textContent;console.log('KLSAVE '+JSON.stringify(o))},20000)},75000);"
            // the locals at the desert town's park (KLLOCAL): filmed on the phone, standing there and riding. They wait out of sight for you to look away; not here
            + "if(k&&k.level&&k.level.spot&&k.level.spot.id=='dryfork')(function(){var n=0,i=setInterval(function(){var L=k.locals,G=k.scene.ghosts?Array.from(k.scene.ghosts.keys()).filter(function(q){return q.indexOf('~local')==0}).length:0;if(L){L.since=-99;L.work(250)}if(++n<150&&!(L&&L.ready&&G==L.n))return;clearInterval(i);"
            + "console.log('KLLOCAL '+JSON.stringify({n:L?L.n:-1,runs:L?L.runs.length:0,tried:L?L.tried:0,drawn:G,secs:n,lost:k.scene.renderer.getContext().isContextLost()}))},1000)})();"
            // the radio after it, turned on as Settings does it (KLRADIO): its own thread in this WebView, what it plays heard at the end of it, and off again
            + "if(k&&k.level&&k.level.spot&&k.level.spot.id=='titan-mega'&&/[?&]q=high/.test(location.search))setTimeout(function(){var e=document.getElementById('sRadio'),n=0,i;e.value='curb';e.dispatchEvent(new Event('input',{bubbles:true}));"
            + "i=setInterval(function(){var r=k.radio,c=r&&r.ctx;if(++n<60&&!(c&&r.queue.length>1&&r.zero&&c.currentTime>r.zero.ctx+2))return;clearInterval(i);var o={n:n,ctx:c?c.state:null,pieces:r?r.queue.length:0,own:!!(r&&r.engine&&r.engine.stop),rms:0,says:document.getElementById('onAir').textContent};"
            + "if(c){var a=c.createAnalyser(),b=new Float32Array(2048),j=0,s=0;r.gain.connect(a);var q=setInterval(function(){a.getFloatTimeDomainData(b);for(var z=0;z<2048;z++)s+=b[z]*b[z];if(++j<20)return;clearInterval(q);o.rms=Math.round(Math.sqrt(s/20/2048)*1e4)/1e4;e.value='';e.dispatchEvent(new Event('input',{bubbles:true}));o.off=!r.on;console.log('KLRADIO '+JSON.stringify(o))},150)}else console.log('KLRADIO '+JSON.stringify(o))},1000)},100000);"
            // the Circuit, from its card on the menu to its first star (KLCIRCUIT): the tutorial run on Medium goes back to the menu and skates stop 1, its clock cut short
            + "if(/[?&]q=medium/.test(location.search)&&!/^#(story|venice)$/.test(location.hash))setTimeout(function(){var Q=function(s){return document.querySelector(s)},o={};Q('#tMap').click();rooms(function(){o.card=Q('#circuitCard .meta').textContent;o.daily=Q('#dailyCard .meta').textContent;Q('#circuitCard [data-stop]').click();"
            + "setTimeout(function(){o.hash=location.hash;o.view=k.g.view;o.goals=document.querySelectorAll('#dgoals li').length;k.combo.score+=4000;k.g.daily.t=1;var i=setInterval(function(){if(Q('#result').classList.contains('hide'))return;clearInterval(i);"
            + "o.title=Q('#rTitle').textContent;o.stars=Q('#rBody .cstar').textContent;o.next=!Q('#rNext').classList.contains('hide');o.kept=(k.prog.d.circuit[1]||[]).length;o.lost=k.scene.renderer.getContext().isContextLost();console.log('KLCIRCUIT '+JSON.stringify(o));setTimeout(rival,12000)},500)},15000)})},95000);"
            // the first page's three rooms, 15 s each to be photographed (KLROOM), and what was measured in them (KLHOME): the pictures in sight, the tabs over the system's bar, the first card under the other one
            + "function rooms(go){var L=['play','parks','challenges'],n=0,all=[];(function next(){if(n>=L.length){console.log('KLHOME '+JSON.stringify(all));return go()}var id=L[n++];document.querySelector('#homeTabs [data-tab='+id+']').click();"
            + "setTimeout(function(){var P=document.getElementById('panel'),I=window.__klInsets||{},on=function(e){return e.getClientRects().length>0},im=[].filter.call(P.querySelectorAll('img'),function(i){return on(i)&&i.getBoundingClientRect().top<P.getBoundingClientRect().bottom-4}),b=document.querySelector('#homeTabs button').getBoundingClientRect(),c=[].filter.call(P.children,on)[0];c=(c.id=='homeChips'?c.firstElementChild:c).getBoundingClientRect();"
            + "all.push({id:id,imgs:im.length,ok:im.filter(function(i){return i.naturalWidth==480}).length,tabs:Math.round(innerHeight-b.bottom-(I.b||0)),top:Math.round(c.top-(I.t||0)),wide:P.scrollWidth-P.clientWidth,low:Math.min.apply(null,im.map(function(i){var q=i.getBoundingClientRect();return Math.round(Math.min(q.width,q.height))})),sum:Math.round(innerHeight-b.bottom)});console.log('KLROOM '+id)},8000);setTimeout(next,22000)})()}"
            // then a game of S.K.A.T.E. against the first rival (KLRIVAL): they set one, seen through the camera, and lose on the next; its clock goes faster than a slow test phone draws (and the camera waits for you to land, which at a picture a second takes too long: set down)
            + "function rival(){var Q=function(s){return document.querySelector(s)},o={go:0,cam:0,far:0,bar:''};Q('#rMap').click();setTimeout(function(){o.card=Q('#rivalCard').textContent;Q('#rivalCard [data-rival]').click();setTimeout(function(){"
            + "var D=k.duel;o.hash=location.hash;o.view=k.g.view;D.rnd=function(){return 0};if(D.g.phase=='set'&&D.g.turn==0)D.skate('miss');var p0=null,i=setInterval(function(){if(D.filming&&D.go.kind=='land'){o.go++;if(!k.duelCam.on&&k.s.air){var P=k.s.pos;P.y=k.world.height(P.x,P.z);k.s.vel={x:0,y:0,z:0};k.s.air=null;k.s.grounded=true}if(k.duelCam.on)o.cam++;else o.no=[!!k.s.air,!!k.s.walk,k.duelCam.off,k.duelCam.free,document.hidden,Q('.modal:not(.hide)')?Q('.modal:not(.hide)').id:''];var p=D.pose().pos;p0=p0||p;o.far=Math.max(o.far,Math.hypot(p.x-p0.x,p.z-p0.z));o.bar=Q('#skBar').textContent}"
            + "if(o.go&&!D.filming&&!o.end){o.end=1;D.rnd=function(){return 0.999};D.g.players[0].l=0;D.g.players[1].l=4}if(!D.over){for(var n=0;n<4;n++)D.tick(0.05);if(o.end&&D.mine&&!D.filming){if(D.g.phase=='match')D.skate('land',D.g.trick);else D.skate('land',['Tre Flip','Laser Flip','Hardflip','Impossible'].filter(function(t){return D.g.used.indexOf(t.toLowerCase())<0})[0])}return}"
            + "if(Q('#result').classList.contains('hide'))return;clearInterval(i);o.title=Q('#rTitle').textContent;o.kept=k.prog.d.rivals.pip||0;o.lost=k.scene.renderer.getContext().isContextLost();console.log('KLRIVAL '+JSON.stringify(o));setTimeout(gap,14000)},400)},15000)},3000)}"
            // then the gap hunt (KLGAP): its card, the book, one tapped, drawn in the air from its run-up, and cleared
            + "function gap(){var Q=function(s){return document.querySelector(s)},o={};Q('#rMap').click();setTimeout(function(){o.card=Q('#gapCard').textContent;Q('#gapCard [data-gaps]').click();o.n=document.querySelectorAll('#gapList [data-gap]').length;Q('[data-gap=\"rooftops/alley-one\"]').click();"
            + "setTimeout(function(){var h=k.g.hunt,l=h&&h.line,p=k.s.pos;o.view=k.g.view;o.mode=Q('#hMode').textContent;o.marks=k.scene.gapMarks?k.scene.gapMarks.children.length:0;if(l){var put=function(i){p.x=l[i];p.y=l[i+1];p.z=l[i+2]};put(0);k.handle([{type:'launch'}]);put(3);k.handle([{type:'land',air:{popped:true,flips:[],grabs:[],spin:0,t:0.8},height:1,impact:2}])}"
            + "o.toast=Q('#toast').textContent;o.book=k.prog.d.gaps;o.lost=k.scene.renderer.getContext().isContextLost();console.log('KLGAP '+JSON.stringify(o));setTimeout(over,16000)},24000)},3000)}"
            // then Overtime (KLOVER) on the same map, from More: a trick winds the clock up, it runs out, the card comes
            + "function over(){var Q=function(s){return document.querySelector(s)},o={};Q('#tOver').click();setTimeout(function(){var R=k.g.over&&k.g.over.run;if(!R){console.log('KLOVER {}');return}o.mode=Q('#hMode').textContent;o.ran=R.t;k.combo.hold=true;var was=R.left;"
            + "k.handle([{type:'land',air:{popped:true,flips:['Kickflip'],grabs:[],spin:0,t:0.7},height:0.8,impact:2}]);o.won=R.left-was;o.pop=Q('#otPop').textContent;o.clock=Q('#timer').textContent;setTimeout(function(){k.combo.hold=false;k.combo.bail();R.t=61;R.left=0.02;"
            + "var n=0,w=setInterval(function(){o.card=!Q('#result').classList.contains('hide');if(!o.card&&++n<45){k.combo.bail();R.t=61;R.left=Math.min(R.left,0.02);return}clearInterval(w);o.n=n;o.at=[R.t,R.left,R.over,k.s.grounded,k.g.view];o.title=Q('#rTitle').textContent;o.score=Q('#rScore').textContent;o.kept=k.prog.d.overtime;o.lost=k.scene.renderer.getContext().isContextLost();console.log('KLOVER '+JSON.stringify(o))},1000)},9000)},6000)}"
            + "rep();setInterval(rep,10000)})()", null); }, 4000);
    }

    /** window.KicklineApp in the page: version and update state for the menu */
    class Bridge {
        @JavascriptInterface public String version() { return versionName(); }
        @JavascriptInterface public String update() { return updater.state; }
        @JavascriptInterface public void checkNow() { updater.checkFromButton(); }
        @JavascriptInterface public void installNow() { updater.installNow(); }
        @JavascriptInterface public String updateInfo() { return updater.infoJson(); }
        @JavascriptInterface public void playing(boolean on) { runOnUiThread(() -> { playing = on; drawBanner(); }); }
        @JavascriptInterface public String lastExit() { String e = lastExit; lastExit = "other"; return e; }
        @JavascriptInterface public void goes(String json) { setGoes(json); }
        @JavascriptInterface public String insets() { return insetsJson(); }
        @JavascriptInterface public int mediaBegin(String name, String type) { return media.begin(name, type); }
        @JavascriptInterface public boolean mediaChunk(int id, String b64) { return media.chunk(id, b64); }
        @JavascriptInterface public boolean mediaEnd(int id, boolean share) { return media.end(id, share); }
    }
}
