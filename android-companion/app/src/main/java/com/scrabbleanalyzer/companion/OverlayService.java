package com.scrabbleanalyzer.companion;

import android.animation.ValueAnimator;
import android.app.AlertDialog;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.ContextThemeWrapper;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

public class OverlayService extends Service {
    private static final String CHANNEL = "scrabble-floating-workspace";
    private static final String SHOW = "show";
    private static final String STOP = "stop";
    private static final int NOTIFICATION_ID = 4107;
    private static boolean running;

    private Context overlayContext;
    private WindowManager windows;
    private WindowManager.LayoutParams layout;
    private FrameLayout root;
    private DragImageButton bubble;
    private LinearLayout panel;
    private WebView web;
    private ValueAnimator snap;
    private boolean expanded;
    private boolean left = false;
    private float position = .6f;
    private int panelX = -1, panelY = -1;

    static boolean isRunning() { return running; }

    @Override public void onCreate() {
        super.onCreate();
        running = true;
        overlayContext = this;
        if (Build.VERSION.SDK_INT >= 30) {
            android.hardware.display.DisplayManager displays = getSystemService(android.hardware.display.DisplayManager.class);
            android.view.Display display = displays.getDisplay(android.view.Display.DEFAULT_DISPLAY);
            if (display != null) {
                overlayContext = createDisplayContext(display).createWindowContext(
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, null);
            }
        }
        windows = (WindowManager) overlayContext.getSystemService(WINDOW_SERVICE);
        SharedPreferences prefs = getSharedPreferences("overlay", MODE_PRIVATE);
        left = prefs.getBoolean("left", false);
        position = prefs.getFloat("position", .6f);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (STOP.equals(action)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (!Settings.canDrawOverlays(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        try {
            Notification notification = notification();
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            } else startForeground(NOTIFICATION_ID, notification);
            if (root == null) createOverlay();
            if (SHOW.equals(action)) expand();
        } catch (RuntimeException error) {
            Toast.makeText(this, "Unable to display the floating workspace.", Toast.LENGTH_LONG).show();
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    private Notification notification() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Floating workspace",
            NotificationManager.IMPORTANCE_LOW));
        int immutable = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent open = PendingIntent.getService(this, 1,
            new Intent(this, OverlayService.class).setAction(SHOW), immutable);
        PendingIntent stop = PendingIntent.getService(this, 2,
            new Intent(this, OverlayService.class).setAction(STOP), immutable);
        PendingIntent activity = PendingIntent.getActivity(this, 3, new Intent(this, MainActivity.class), immutable);
        return new Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle("Scrabble floating workspace")
            .setContentText("The bubble is active over other apps.")
            .setContentIntent(activity)
            .setOngoing(true)
            .addAction(new Notification.Action.Builder(null, "Show", open).build())
            .addAction(new Notification.Action.Builder(null, "Stop", stop).build())
            .build();
    }

    private static final class DragImageButton extends ImageButton {
        DragImageButton(Context context) { super(context); }
        @Override public boolean performClick() { super.performClick(); return true; }
    }

    private static final class DragTitle extends TextView {
        DragTitle(Context context) { super(context); }
        @Override public boolean performClick() { super.performClick(); return true; }
    }

    @android.annotation.SuppressLint("RtlHardcoded")
    private void createOverlay() {
        root = new FrameLayout(overlayContext);
        root.setElevation(dp(8));
        bubble = new DragImageButton(overlayContext);
        bubble.setImageResource(R.drawable.ic_tile);
        bubble.setScaleType(android.widget.ImageView.ScaleType.FIT_CENTER);
        bubble.setPadding(0, 0, 0, 0);
        bubble.setBackgroundColor(Color.TRANSPARENT);
        bubble.setContentDescription("Open Scrabble Analyzer floating workspace");
        bubble.setOnClickListener(v -> expand());
        bubble.setOnTouchListener(new DragListener(false));
        root.addView(bubble, new FrameLayout.LayoutParams(-1, -1));

        layout = new WindowManager.LayoutParams(
            dp(56), dp(56), WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE |
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL |
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT);
        layout.gravity = Gravity.TOP | Gravity.LEFT;
        layout.softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE;
        placeBubble();
        windows.addView(root, layout);
    }

    private void createPanel() {
        panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable background = new GradientDrawable();
        background.setColor(Color.WHITE);
        background.setCornerRadius(dp(16));
        panel.setBackground(background);
        panel.setClipToOutline(true);
        LinearLayout header = new LinearLayout(this);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setBackgroundColor(Color.rgb(7, 94, 85));
        header.setPadding(dp(12), 0, dp(4), 0);
        DragTitle title = new DragTitle(this);
        title.setText(R.string.app_name);
        title.setTextColor(Color.WHITE);
        title.setTextSize(16);
        title.setGravity(Gravity.CENTER_VERTICAL);
        title.setContentDescription("Drag floating workspace");
        title.setOnTouchListener(new DragListener(true));
        header.addView(title, new LinearLayout.LayoutParams(0, -1, 1));
        Button collapse = headerButton("−", "Collapse workspace");
        collapse.setOnClickListener(v -> collapse());
        header.addView(collapse);
        Button stop = headerButton("×", "Stop floating workspace");
        stop.setOnClickListener(v -> confirmStop());
        header.addView(stop);
        panel.addView(header, new LinearLayout.LayoutParams(-1, dp(52)));
        web = WebHost.create(this, "/analyzer/manual");
        panel.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        root.addView(panel, new FrameLayout.LayoutParams(-1, -1));
    }

    private Button headerButton(String text, String description) {
        Button button = new Button(this, null, android.R.attr.borderlessButtonStyle);
        button.setText(text);
        button.setTextSize(24);
        button.setTextColor(Color.WHITE);
        button.setContentDescription(description);
        button.setMinWidth(0);
        button.setMinimumWidth(0);
        button.setPadding(0, 0, 0, 0);
        button.setLayoutParams(new LinearLayout.LayoutParams(dp(48), dp(48)));
        return button;
    }

    private void expand() {
        if (root == null || expanded) return;
        if (snap != null) snap.cancel();
        if (panel == null) createPanel();
        expanded = true;
        bubble.setVisibility(View.GONE);
        panel.setVisibility(View.VISIBLE);
        Screen screen = screen();
        layout.width = Math.min(dp(560), Math.max(dp(200), screen.width - screen.left - screen.right - dp(16)));
        layout.height = Math.min(dp(760), Math.max(dp(200), (int)((screen.height - screen.top - screen.bottom) * .82f)));
        layout.flags &= ~WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
        layout.x = panelX < 0 ? (screen.width - layout.width) / 2 : panelX;
        layout.y = panelY < 0 ? (screen.height - layout.height) / 2 : panelY;
        clampPanel(screen);
        update();
    }

    private void collapse() {
        if (root == null || !expanded) return;
        panelX = layout.x;
        panelY = layout.y;
        expanded = false;
        panel.setVisibility(View.GONE);
        bubble.setVisibility(View.VISIBLE);
        layout.flags |= WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
        placeBubble();
        update();
    }

    private void confirmStop() {
        AlertDialog dialog = new AlertDialog.Builder(new ContextThemeWrapper(this,
                android.R.style.Theme_Material_Light_Dialog_Alert))
            .setTitle("Stop floating workspace?")
            .setMessage("The floating page will close and its unsaved work will be lost.")
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Stop", (d, which) -> stopSelf())
            .create();
        if (dialog.getWindow() != null) dialog.getWindow().setType(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY);
        dialog.show();
    }

    private void placeBubble() {
        Screen screen = screen();
        layout.width = dp(56);
        layout.height = dp(56);
        layout.x = DockGeometry.edgeX(left, screen.width, layout.width, screen.left, screen.right, dp(8));
        layout.y = DockGeometry.top(position, screen.height, layout.height, screen.top, screen.bottom, dp(8));
    }

    private void clampPanel(Screen screen) {
        layout.x = DockGeometry.clamp(layout.x, screen.left + dp(4), screen.width - screen.right - layout.width - dp(4));
        layout.y = DockGeometry.clamp(layout.y, screen.top + dp(4), screen.height - screen.bottom - layout.height - dp(4));
    }

    private void update() {
        if (root == null || !root.isAttachedToWindow()) return;
        try { windows.updateViewLayout(root, layout); }
        catch (RuntimeException error) { stopSelf(); }
    }

    private static final class Screen {
        int width, height, left, top, right, bottom;
    }

    private Screen screen() {
        Screen screen = new Screen();
        if (Build.VERSION.SDK_INT >= 30) {
            android.view.WindowMetrics metrics = windows.getCurrentWindowMetrics();
            Rect bounds = metrics.getBounds();
            screen.width = bounds.width();
            screen.height = bounds.height();
            android.graphics.Insets insets = metrics.getWindowInsets().getInsetsIgnoringVisibility(
                WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            screen.left = insets.left; screen.top = insets.top;
            screen.right = insets.right; screen.bottom = insets.bottom;
        } else {
            DisplayMetrics metrics = new DisplayMetrics();
            windows.getDefaultDisplay().getRealMetrics(metrics);
            screen.width = metrics.widthPixels; screen.height = metrics.heightPixels;
            if (root != null && root.getRootWindowInsets() != null) {
                android.view.WindowInsets insets = root.getRootWindowInsets();
                screen.left = insets.getSystemWindowInsetLeft(); screen.top = insets.getSystemWindowInsetTop();
                screen.right = insets.getSystemWindowInsetRight(); screen.bottom = insets.getSystemWindowInsetBottom();
            } else {
                // Before attachment, use a conservative inset until window insets arrive.
                screen.top = dp(24);
                screen.bottom = dp(24);
            }
        }
        return screen;
    }

    private final class DragListener implements View.OnTouchListener {
        private final boolean panelDrag;
        private float rawX, rawY;
        private int startX, startY;
        private boolean moved;
        DragListener(boolean panelDrag) { this.panelDrag = panelDrag; }

        @Override public boolean onTouch(View view, MotionEvent event) {
            if (layout == null) return false;
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    if (snap != null) snap.cancel();
                    rawX = event.getRawX(); rawY = event.getRawY();
                    startX = layout.x; startY = layout.y; moved = false;
                    return true;
                case MotionEvent.ACTION_MOVE:
                    float dx = event.getRawX() - rawX, dy = event.getRawY() - rawY;
                    if (!moved && Math.hypot(dx, dy) < dp(5)) return true;
                    moved = true;
                    Screen screen = screen();
                    layout.x = startX + Math.round(dx);
                    layout.y = startY + Math.round(dy);
                    if (panelDrag) clampPanel(screen);
                    else {
                        layout.x = DockGeometry.clamp(layout.x, screen.left, screen.width - screen.right - layout.width);
                        layout.y = DockGeometry.clamp(layout.y, screen.top, screen.height - screen.bottom - layout.height);
                    }
                    update();
                    return true;
                case MotionEvent.ACTION_UP:
                    if (!moved) { view.performClick(); return true; }
                    if (!panelDrag) snapBubble(event.getRawX());
                    return true;
                case MotionEvent.ACTION_CANCEL:
                    if (!panelDrag && moved) snapBubble(event.getRawX());
                    return true;
                default: return true;
            }
        }
    }

    private void snapBubble(float rawX) {
        Screen screen = screen();
        left = rawX < screen.width / 2f;
        position = DockGeometry.fraction(layout.y, screen.height, layout.height, screen.top, screen.bottom, dp(8));
        getSharedPreferences("overlay", MODE_PRIVATE).edit().putBoolean("left", left)
            .putFloat("position", position).apply();
        int targetX = DockGeometry.edgeX(left, screen.width, layout.width, screen.left, screen.right, dp(8));
        int targetY = DockGeometry.top(position, screen.height, layout.height, screen.top, screen.bottom, dp(8));
        int startX = layout.x, startY = layout.y;
        if (!ValueAnimator.areAnimatorsEnabled()) {
            layout.x = targetX; layout.y = targetY; update(); return;
        }
        snap = ValueAnimator.ofFloat(0f, 1f);
        snap.setDuration(180);
        snap.addUpdateListener(animation -> {
            float t = (float) animation.getAnimatedValue();
            layout.x = Math.round(startX + (targetX - startX) * t);
            layout.y = Math.round(startY + (targetY - startY) * t);
            update();
        });
        snap.start();
    }

    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        if (layout == null) return;
        if (expanded) {
            Screen screen = screen();
            layout.width = Math.min(dp(560), Math.max(dp(200), screen.width - screen.left - screen.right - dp(16)));
            layout.height = Math.min(dp(760), Math.max(dp(200), (int)((screen.height - screen.top - screen.bottom) * .82f)));
            clampPanel(screen);
        } else placeBubble();
        update();
    }

    @Override public void onDestroy() {
        running = false;
        if (snap != null) snap.cancel();
        if (root != null && root.isAttachedToWindow()) {
            try { windows.removeView(root); } catch (RuntimeException ignored) {}
        }
        if (web != null) {
            if (web.getParent() instanceof ViewGroup) ((ViewGroup)web.getParent()).removeView(web);
            WebHost.destroy(web);
        }
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}
