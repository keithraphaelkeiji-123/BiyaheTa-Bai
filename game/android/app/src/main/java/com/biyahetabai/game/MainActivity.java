package com.biyahetabai.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;
import java.io.File;
import java.io.FileOutputStream;
import android.webkit.RenderProcessGoneDetail;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import java.util.Locale;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

/** Hosts the HTML5 game (assets/index.html) full screen. No network access is used. */
public class MainActivity extends Activity {
    private WebView web;
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;

    /** Lets the game speak passenger lines with the phone's own voice engine (no internet needed). */
    private class Speech {
        private Locale locale(String lang) {
            switch (lang) {
                case "fil": case "ceb": return new Locale("fil", "PH");
                case "zh": return Locale.SIMPLIFIED_CHINESE;
                case "pt": return new Locale("pt", "BR");
                case "en": return Locale.US;
                default: return new Locale(lang);
            }
        }
        @JavascriptInterface
        public boolean has(String lang) {
            if (!ttsReady) return false;
            int r = tts.isLanguageAvailable(locale(lang));
            return r >= TextToSpeech.LANG_AVAILABLE;
        }
        @JavascriptInterface
        public void speak(String text, String lang, float pitch, float rate) {
            if (!has(lang)) return;   // never read a line with the wrong language's voice
            tts.setLanguage(locale(lang));
            tts.setPitch(pitch);
            tts.setSpeechRate(rate);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "bai");
        }
        @JavascriptInterface
        public void stop() { if (ttsReady) tts.stop(); }
    }

    /** Shares the score picture (a PNG data URL) or text through the phone's share sheet. */
    private class Share {
        @JavascriptInterface
        public void shareImage(String dataUrl, String text) {
            try {
                byte[] png = Base64.decode(dataUrl.substring(dataUrl.indexOf(',') + 1), Base64.DEFAULT);
                File dir = new File(getCacheDir(), "shared"); dir.mkdirs();
                File f = new File(dir, "biyaheta-bai.png");
                try (FileOutputStream out = new FileOutputStream(f)) { out.write(png); }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                Intent send = new Intent(Intent.ACTION_SEND).setType("image/png")
                        .putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_TEXT, text)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(send, null)));
            } catch (Exception e) { shareText(text); }
        }
        @JavascriptInterface
        public void shareText(String text) {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> { try { startActivity(Intent.createChooser(send, null)); } catch (Exception ignored) { } });
        }
    }

    /** Asks Google Play to show its in-app review card (Play decides if and when it appears). */
    private class Review {
        @JavascriptInterface
        public void ask() {
            runOnUiThread(() -> {
                try {
                    ReviewManager m = ReviewManagerFactory.create(MainActivity.this);
                    m.requestReviewFlow().addOnCompleteListener(task -> {
                        if (task.isSuccessful()) { ReviewInfo info = task.getResult(); m.launchReviewFlow(MainActivity.this, info); }
                    });
                } catch (Exception ignored) { }
            });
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

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#1B1430"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // saves best score, wallet, garage
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);            // only to read the bundled game files
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);                    // ignore system font scaling in the game UI
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setWebChromeClient(new WebChromeClient());
        tts = new TextToSpeech(this, status -> ttsReady = status == TextToSpeech.SUCCESS);
        web.addJavascriptInterface(new Speech(), "BaiTTS");
        web.addJavascriptInterface(new Share(), "BaiShare");
        web.addJavascriptInterface(new Review(), "BaiReview");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("mailto:")) {   // in-game feedback button opens the email app
                    try { startActivity(new Intent(Intent.ACTION_SENDTO, request.getUrl())); } catch (Exception ignored) { }
                    return true;
                }
                return !url.startsWith("file:///android_asset/");
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // the web engine crashed or was killed for memory: rebuild the screen instead of closing the app
                recreate();
                return true;
            }
        });
        setContentView(web);
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl("file:///android_asset/" + getString(R.string.start_page));

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        hideSystemBars();
    }

    /** Lets the game handle Back (pause / close menus); exits from the title screen. */
    private void handleBack() {
        web.evaluateJavascript("(window.baiBack && window.baiBack()) ? 1 : 0", value -> {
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
        web.evaluateJavascript("window.baiBack && typeof pauseGame==='function' && pauseGame()", null);
        if (ttsReady) tts.stop();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (tts != null) tts.shutdown();
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
