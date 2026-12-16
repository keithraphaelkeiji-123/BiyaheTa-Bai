package com.colorpanic.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.MailTo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;
import java.io.File;
import java.io.FileOutputStream;

/**
 * COLOR PANIC: shows the HTML5 game (assets/, copied from colorpanic/web) full screen. Fully offline.
 *
 * Security:
 *  - The game is served by WebViewAssetLoader from https://appassets.androidplatform.net/assets/ (a secure,
 *    app-private address), so the WebView needs NO file access at all.
 *  - Only that address may load; every other navigation is blocked. The app has no INTERNET permission.
 *  - The JavaScript bridge (window.CPShare) only answers while the game page is loaded, and checks its input.
 *
 * Android events connected to the game:
 *   app goes to background -> window.cpPause()   (the game pauses and mutes)
 *   app comes back         -> window.cpResume()  (sound resumes; the game stays paused until RESUME is tapped)
 *   back button            -> window.cpBack()    (closes panels / pauses; returns false on the main menu -> app closes)
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String START_URL = "https://" + HOST + "/assets/index.html";
    private static final int MAX_PICTURE_CHARS = 8 * 1024 * 1024;   // a 1080x1350 PNG is far smaller
    private static final int MAX_TEXT_CHARS = 300;

    private WebView web;
    private WebViewAssetLoader assets;
    /** true only while our own game page is shown (set on the UI thread, read by the bridge thread) */
    private volatile boolean trustedPage = false;

    static boolean isGameUrl(Uri u) {
        return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getHost())
                && u.getPath() != null && u.getPath().startsWith("/assets/");
    }

    /** Shares the score picture through the phone's share sheet. Nothing is uploaded by the app itself. */
    private class Share {
        @JavascriptInterface
        public void shareImage(String dataUrl, String text) {
            if (!trustedPage) return;
            String prefix = "data:image/png;base64,";
            if (dataUrl == null || !dataUrl.startsWith(prefix) || dataUrl.length() > MAX_PICTURE_CHARS) return;
            String safeText = clean(text);
            try {
                byte[] png = Base64.decode(dataUrl.substring(prefix.length()), Base64.DEFAULT);
                // must really be a PNG file (8-byte signature)
                if (png.length < 8 || (png[0] & 0xFF) != 0x89 || png[1] != 'P' || png[2] != 'N' || png[3] != 'G') return;
                File dir = new File(getCacheDir(), "shared");
                if (!dir.exists() && !dir.mkdirs()) { shareText(safeText); return; }
                File f = new File(dir, "color-panic-score.png");   // fixed name: the page cannot choose a path
                try (FileOutputStream out = new FileOutputStream(f)) { out.write(png); }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                Intent send = new Intent(Intent.ACTION_SEND).setType("image/png")
                        .putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_TEXT, safeText)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> { try { startActivity(Intent.createChooser(send, null)); } catch (Exception ignored) { } });
            } catch (Exception e) {
                shareText(safeText);
            }
        }

        @JavascriptInterface
        public void shareText(String text) {
            if (!trustedPage) return;
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, clean(text));
            runOnUiThread(() -> { try { startActivity(Intent.createChooser(send, null)); } catch (Exception ignored) { } });
        }

        private String clean(String text) {
            if (text == null) return "";
            String t = text.replaceAll("[\\p{Cntrl}&&[^\\n]]", "");
            return t.length() > MAX_TEXT_CHARS ? t.substring(0, MAX_TEXT_CHARS) : t;
        }
    }

    private static final int MAX_MAIL_CHARS = 100_000;

    /** Opens the phone's mail app with a mailto: link from the game page (backup code). Checked and size-limited. */
    private void openMail(String url) {
        if (!trustedPage || url == null || url.length() > MAX_MAIL_CHARS || !MailTo.isMailTo(url)) return;
        try {
            MailTo m = MailTo.parse(url);
            String to = m.getTo() == null ? "" : m.getTo().trim();
            if (!to.isEmpty() && !to.matches("[^\\s@<>(),;:\"\\[\\]]{1,64}@[A-Za-z0-9.-]{1,253}")) to = "";
            Intent mail = new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"));
            if (!to.isEmpty()) mail.putExtra(Intent.EXTRA_EMAIL, new String[] { to });
            if (m.getSubject() != null) mail.putExtra(Intent.EXTRA_SUBJECT, m.getSubject());
            if (m.getBody() != null) mail.putExtra(Intent.EXTRA_TEXT, m.getBody());
            startActivity(Intent.createChooser(mail, null));
        } catch (Exception ignored) {
            // no mail app: the player can still use COPY CODE
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            w.getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }

        // assets/ -> https://appassets.androidplatform.net/assets/
        assets = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#07060F"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);            // saves scores, statistics and settings (localStorage)
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);             // not needed: files come through the asset loader
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);                      // the game sizes its own text; avoids broken layouts with huge system fonts
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setOffscreenPreRaster(true);           // smoother animation: the page is drawn ahead of time
        if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Share(), "CPShare");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (isGameUrl(u)) return assets.shouldInterceptRequest(u);
                // data: URLs (the share picture) are handled by the WebView itself; anything else is refused
                if ("data".equals(u.getScheme())) return null;
                return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked", null, null);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                // "Email it to me" (backup code): hand it to the phone's own mail app. The app sends nothing itself.
                if (u != null && "mailto".equals(u.getScheme())) { openMail(u.toString()); return true; }
                // the game never navigates away; block anything that is not the bundled game
                return !isGameUrl(u);
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                trustedPage = isGameUrl(Uri.parse(url));
                super.onPageStarted(view, url, favicon);
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // the web engine was killed (e.g. low memory): rebuild the screen instead of crashing
                trustedPage = false;
                recreate();
                return true;
            }
        });
        setContentView(web);
        web.loadUrl(START_URL);

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        hideSystemBars();
    }

    private void handleBack() {
        web.evaluateJavascript("(window.cpBack && window.cpBack()) ? 1 : 0", value -> {
            if (!"1".equals(value)) finish();
        });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        handleBack();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("window.cpPause && window.cpPause()", null);
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.cpResume && window.cpResume()", null);
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.removeJavascriptInterface("CPShare");
            web.destroy();
        }
        super.onDestroy();
    }
}
