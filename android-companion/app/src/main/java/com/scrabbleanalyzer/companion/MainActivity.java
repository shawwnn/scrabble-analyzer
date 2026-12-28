package com.scrabbleanalyzer.companion;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView web;
    private Button toggle;
    private JSONObject pendingCallback;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        JSONObject callback = readCallback(getIntent());
        if (callback != null && WebHost.deliverToSource(callback)) {
            finish();
            return;
        }
        pendingCallback = callback;
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(12), 0, dp(8), 0);
        bar.setBackgroundColor(Color.rgb(7, 94, 85));
        TextView label = new TextView(this);
        label.setText(R.string.app_name);
        label.setTextColor(Color.WHITE);
        label.setTextSize(16);
        bar.addView(label, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        toggle = new Button(this);
        toggle.setAllCaps(false);
        toggle.setOnClickListener(v -> toggleOverlay());
        bar.addView(toggle);
        layout.addView(bar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(56)));
        web = WebHost.create(this, "/analyzer");
        // Reinstall the navigation client through WebHost only; pending callbacks are
        // delivered after the application has had time to initialize.
        layout.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(layout);
        if (pendingCallback != null) deliverWhenReady(0);
        updateToggle();
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        JSONObject callback = readCallback(intent);
        if (callback != null && !WebHost.deliverToSource(callback)) {
            pendingCallback = callback;
            deliverWhenReady(0);
        }
    }

    private JSONObject readCallback(Intent intent) {
        Uri uri = intent == null ? null : intent.getData();
        if (uri == null || !"scrabble-analyzer".equals(uri.getScheme()) ||
                !"auth".equals(uri.getHost()) || !"/callback".equals(uri.getPath())) return null;
        String code = uri.getQueryParameter("code");
        JSONObject result = new JSONObject();
        try {
            if (code != null && code.matches("[A-Za-z0-9_-]{1,512}")) result.put("code", code);
            else result.put("error", "Google sign-in was cancelled or failed. Please try again.");
        } catch (Exception ignored) { return null; }
        return result;
    }

    private void deliverWhenReady(int attempts) {
        if (web == null || pendingCallback == null || isFinishing()) return;
        if (web.getUrl() != null && WebHost.sameOrigin(Uri.parse(web.getUrl())) &&
                web.getProgress() == 100) {
            WebHost.deliver(web, pendingCallback);
            pendingCallback = null;
        } else if (attempts < 120) {
            web.postDelayed(() -> deliverWhenReady(attempts + 1), 500);
        } else {
            Toast.makeText(this, "Unable to finish sign-in. Please try again.", Toast.LENGTH_LONG).show();
            pendingCallback = null;
        }
    }

    private void toggleOverlay() {
        if (OverlayService.isRunning()) {
            stopService(new Intent(this, OverlayService.class));
            toggle.postDelayed(this::updateToggle, 500);
            return;
        }
        if (!Settings.canDrawOverlays(this)) {
            try {
                startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getPackageName())));
            } catch (RuntimeException error) {
                Toast.makeText(this, "Enable display over other apps in Android Settings.", Toast.LENGTH_LONG).show();
            }
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 10);
        } else startOverlay();
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == 10) startOverlay();
    }

    private void startOverlay() {
        if (!Settings.canDrawOverlays(this)) return;
        try {
            Intent intent = new Intent(this, OverlayService.class);
            startForegroundService(intent);
            toggle.postDelayed(this::updateToggle, 500);
        } catch (RuntimeException error) {
            Toast.makeText(this, "Android could not start the floating workspace.", Toast.LENGTH_LONG).show();
        }
    }

    @Override protected void onResume() {
        super.onResume();
        updateToggle();
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) updateToggle();
    }

    private void updateToggle() {
        if (toggle != null) toggle.setText(OverlayService.isRunning() ? "Stop bubble" :
            Settings.canDrawOverlays(this) ? "Start bubble" : "Allow bubble");
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (web != null) {
            if (web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
            WebHost.destroy(web);
        }
        super.onDestroy();
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}
