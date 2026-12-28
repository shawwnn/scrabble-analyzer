package com.scrabbleanalyzer.companion;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.lang.ref.WeakReference;

final class WebHost {
    private static WeakReference<WebView> authSource = new WeakReference<>(null);

    // The trusted HTTPS origin hosts the React app, which requires JavaScript.
    @android.annotation.SuppressLint("SetJavaScriptEnabled")
    static WebView create(Context context, String path) {
        WebView web = new WebView(context);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUserAgentString(settings.getUserAgentString() + " ScrabbleAnalyzerAndroid/1");
        settings.setMediaPlaybackRequiresUserGesture(true);
        CookieManager.getInstance().setAcceptCookie(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (sameOrigin(url)) return false;
                if (!request.isForMainFrame()) return true;
                if ("https".equalsIgnoreCase(url.getScheme())) {
                    if (url.getPath() != null && url.getPath().contains("/auth/v1/authorize")) {
                        authSource = new WeakReference<>(view);
                    }
                    openBrowser(context, url);
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view,
                    android.webkit.ValueCallback<Uri[]> callback, FileChooserParams params) {
                ImagePickerActivity.open(context, callback, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                return true;
            }
        });
        web.loadUrl(BuildConfig.WEB_ORIGIN + path);
        return web;
    }

    static boolean sameOrigin(Uri url) {
        Uri origin = Uri.parse(BuildConfig.WEB_ORIGIN);
        return "https".equalsIgnoreCase(url.getScheme()) &&
            origin.getHost().equalsIgnoreCase(url.getHost() == null ? "" : url.getHost()) &&
            effectivePort(origin) == effectivePort(url) && url.getUserInfo() == null;
    }

    private static int effectivePort(Uri uri) {
        return uri.getPort() == -1 ? 443 : uri.getPort();
    }

    private static void openBrowser(Context context, Uri url) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE);
            if (!(context instanceof Activity)) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (RuntimeException error) {
            Toast.makeText(context, "No browser is available to open this link.", Toast.LENGTH_LONG).show();
        }
    }

    static boolean deliverToSource(JSONObject callback) {
        WebView web = authSource.get();
        authSource.clear();
        if (web == null || !web.isAttachedToWindow() || web.getUrl() == null ||
                !sameOrigin(Uri.parse(web.getUrl()))) return false;
        deliver(web, callback);
        return true;
    }

    static void deliver(WebView web, JSONObject callback) {
        web.evaluateJavascript("window.__scrabbleAndroidAuth=" + callback.toString() +
            ";window.dispatchEvent(new Event('scrabble-android-auth'));", null);
    }

    static void destroy(WebView web) {
        if (web == null) return;
        web.stopLoading();
        web.setWebChromeClient(null);
        web.setWebViewClient(new WebViewClient());
        web.destroy();
    }

    private WebHost() {}
}
