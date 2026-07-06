package com.campusmobility.app;

import android.animation.ObjectAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.PixelFormat;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.CountDownTimer;
import android.os.IBinder;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.util.Log;
import android.view.Gravity;
import android.view.LayoutInflater;
import android.view.View;
import android.view.WindowManager;
import android.view.animation.AlphaAnimation;
import android.view.animation.Animation;
import android.view.animation.LinearInterpolator;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

/**
 * IncomingCallService — Foreground service for incoming call alerts.
 *
 * HYBRID approach based on available permissions:
 *
 *   DRIVERS (have SYSTEM_ALERT_WINDOW):
 *     → Shows a fullscreen WindowManager overlay directly over other apps.
 *       Premium experience, immediate visibility, no user tap required.
 *
 *   RIDERS (no SYSTEM_ALERT_WINDOW):
 *     → Posts a FullScreenIntent notification → IncomingCallActivity.
 *       Android shows the activity fullscreen on locked/off screens,
 *       or as a heads-up notification on unlocked screens.
 *
 * Both paths share the same sound + vibration + auto-dismiss logic.
 */
public class IncomingCallService extends Service {

    private static final String TAG = "IncomingCallService";
    private static final String CHANNEL_ID = "incoming_call_channel";
    private static final int NOTIFICATION_ID = 3001;
    private static final long CALL_TIMEOUT_MS = 45_000; // 45 seconds

    public static final String ACTION_SHOW = "com.campusmobility.app.SHOW_CALL_OVERLAY";
    public static final String ACTION_DISMISS = "com.campusmobility.app.DISMISS_CALL_OVERLAY";

    public static final String PREFS_NAME = "call_overlay_prefs";
    public static final String PREF_PENDING_ACTION = "pending_call_action";
    public static final String PREF_PENDING_CALL_ID = "pending_call_id";
    public static final String PREF_PENDING_CALLER_NAME = "pending_caller_name";

    private WindowManager windowManager;
    private View overlayView;
    private CountDownTimer countDownTimer;
    private MediaPlayer mediaPlayer;
    private Vibrator vibrator;

    private String callId;
    private String callerName;

    /** Tracks which UI mode was used so dismiss() cleans up correctly. */
    private boolean usingOverlayMode = false;

    // Static listener for plugin communication (when app is alive)
    private static CallActionListener actionListener;

    public interface CallActionListener {
        void onCallAccepted(String callId);
        void onCallRejected(String callId);
        void onCallDismissed(String callId);
    }

    public static void setActionListener(CallActionListener listener) {
        actionListener = listener;
    }

    /**
     * Called by IncomingCallActivity when the user taps Accept/Reject.
     * Notifies the static listener (CallOverlayPlugin) if it's alive.
     */
    public static void notifyActionListener(String action, String callId) {
        if (actionListener == null) return;
        switch (action) {
            case "accepted":
                actionListener.onCallAccepted(callId);
                break;
            case "rejected":
                actionListener.onCallRejected(callId);
                break;
            default:
                actionListener.onCallDismissed(callId);
                break;
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopSelf();
            return START_NOT_STICKY;
        }

        String action = intent.getAction();

        if (ACTION_DISMISS.equals(action)) {
            dismiss("dismissed");
            return START_NOT_STICKY;
        }

        if (ACTION_SHOW.equals(action)) {
            callId = intent.getStringExtra("callId");
            callerName = intent.getStringExtra("callerName");

            if (callerName == null || callerName.isEmpty()) {
                callerName = "Someone";
            }

            // Decide which UI mode to use based on overlay permission
            boolean hasOverlayPermission = Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                    || Settings.canDrawOverlays(getApplicationContext());

            if (hasOverlayPermission) {
                // ─── DRIVER PATH: WindowManager overlay ─────────────────────
                usingOverlayMode = true;
                startForeground(NOTIFICATION_ID, buildSimpleForegroundNotification());
                showWindowManagerOverlay();
                Log.d(TAG, "Using OVERLAY mode for callId=" + callId);
            } else {
                // ─── RIDER PATH: FullScreenIntent or direct Activity launch ─
                usingOverlayMode = false;

                // Android 14+ (API 34): USE_FULL_SCREEN_INTENT may not be granted
                boolean canUseFullScreen = true;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    NotificationManager nm = getSystemService(NotificationManager.class);
                    if (nm != null) {
                        canUseFullScreen = nm.canUseFullScreenIntent();
                    }
                }

                if (canUseFullScreen) {
                    // FullScreenIntent notification — Android auto-launches activity
                    startForeground(NOTIFICATION_ID, buildFullScreenIntentNotification());
                    Log.d(TAG, "Using FULLSCREEN_INTENT mode for callId=" + callId);
                } else {
                    // Fallback: directly launch the Activity + simple notification
                    startForeground(NOTIFICATION_ID, buildSimpleForegroundNotification());
                    launchCallActivity();
                    Log.d(TAG, "Using DIRECT_ACTIVITY mode (no FSI permission) for callId=" + callId);
                }
            }

            // Sound + vibration (shared by both paths)
            startAlertFeedback();

            // Auto-dismiss after timeout (shared by both paths)
            countDownTimer = new CountDownTimer(CALL_TIMEOUT_MS, 1000) {
                @Override
                public void onTick(long millisUntilFinished) { }

                @Override
                public void onFinish() {
                    Log.d(TAG, "Call timed out for callId: " + callId);
                    if (actionListener != null) {
                        actionListener.onCallDismissed(callId);
                    }
                    dismiss("timeout");
                }
            }.start();
        }

        return START_NOT_STICKY;
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // Notification channel
    // ═══════════════════════════════════════════════════════════════════════════

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager mgr = getSystemService(NotificationManager.class);
            if (mgr == null) return;

            // Delete and recreate to ensure settings are fresh
            // (Android caches channel config — code changes don't take effect otherwise)
            mgr.deleteNotificationChannel(CHANNEL_ID);

            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Incoming Calls",
                    NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Shows incoming WebRTC calls");
            channel.enableVibration(false); // We handle vibration ourselves
            channel.setSound(null, null);   // We handle sound ourselves
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            channel.setBypassDnd(true);     // Ring even in DND mode

            mgr.createNotificationChannel(channel);
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // DRIVER PATH: WindowManager overlay (requires SYSTEM_ALERT_WINDOW)
    // ═══════════════════════════════════════════════════════════════════════════

    /** Simple foreground notification for the overlay path (no FullScreenIntent). */
    private Notification buildSimpleForegroundNotification() {
        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
                this, 0, openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("Incoming Call")
                .setContentText(callerName + " is calling")
                .setSmallIcon(android.R.drawable.ic_menu_call)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setContentIntent(pendingIntent)
                .setAutoCancel(true)
                .setOngoing(true)
                .build();
    }

    private void showWindowManagerOverlay() {
        removeOverlayView();

        LayoutInflater inflater = (LayoutInflater) getSystemService(LAYOUT_INFLATER_SERVICE);
        overlayView = inflater.inflate(R.layout.overlay_incoming_call, null);

        int layoutType;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            layoutType = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY;
        } else {
            layoutType = WindowManager.LayoutParams.TYPE_PHONE;
        }

        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                layoutType,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                        | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                        | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
                PixelFormat.TRANSLUCENT
        );
        params.gravity = Gravity.CENTER;

        // Populate views
        TextView textCallerName = overlayView.findViewById(R.id.text_caller_name);
        TextView textCallerInitials = overlayView.findViewById(R.id.text_caller_initials);
        TextView btnAccept = overlayView.findViewById(R.id.btn_call_accept);
        TextView btnReject = overlayView.findViewById(R.id.btn_call_reject);
        View timerBar = overlayView.findViewById(R.id.call_timer_bar);
        View pulseDot = overlayView.findViewById(R.id.call_pulse_dot);

        textCallerName.setText(callerName);
        textCallerInitials.setText(getInitials(callerName));

        // Pulsing animation
        AlphaAnimation pulse = new AlphaAnimation(1f, 0.3f);
        pulse.setDuration(800);
        pulse.setRepeatMode(Animation.REVERSE);
        pulse.setRepeatCount(Animation.INFINITE);
        pulseDot.startAnimation(pulse);

        // Fade-in
        LinearLayout card = overlayView.findViewById(R.id.call_card_container);
        card.setAlpha(0f);
        card.animate().alpha(1f).setDuration(400).start();

        // Timer bar animation
        ObjectAnimator timerAnim = ObjectAnimator.ofFloat(timerBar, "scaleX", 1f, 0f);
        timerAnim.setDuration(CALL_TIMEOUT_MS);
        timerAnim.setInterpolator(new LinearInterpolator());
        timerBar.setPivotX(0f);
        timerAnim.start();

        // Accept button
        btnAccept.setOnClickListener(v -> {
            Log.d(TAG, "Call ACCEPTED (overlay): " + callId);
            storePendingAction("accepted");
            notifyActionListener("accepted", callId);
            launchMainActivity("accepted");
            dismiss("accepted");
        });

        // Reject button
        btnReject.setOnClickListener(v -> {
            Log.d(TAG, "Call REJECTED (overlay): " + callId);
            storePendingAction("rejected");
            notifyActionListener("rejected", callId);
            launchMainActivity("rejected");
            dismiss("rejected");
        });

        try {
            windowManager.addView(overlayView, params);
            Log.d(TAG, "Overlay shown for callId=" + callId);
        } catch (Exception e) {
            Log.e(TAG, "Failed to add overlay view", e);
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // RIDER PATH: FullScreenIntent notification (no overlay permission needed)
    // ═══════════════════════════════════════════════════════════════════════════

    private Notification buildFullScreenIntentNotification() {
        Intent fullScreenIntent = new Intent(this, IncomingCallActivity.class);
        fullScreenIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        fullScreenIntent.putExtra("callId", callId);
        fullScreenIntent.putExtra("callerName", callerName);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent fullScreenPendingIntent = PendingIntent.getActivity(
                this, (int) System.currentTimeMillis(), fullScreenIntent, flags);

        PendingIntent contentPendingIntent = PendingIntent.getActivity(
                this, 0, fullScreenIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_menu_call)
                .setContentTitle("Incoming Call")
                .setContentText(callerName + " is calling")
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setFullScreenIntent(fullScreenPendingIntent, true)
                .setContentIntent(contentPendingIntent)
                .setAutoCancel(false)
                .setOngoing(true)
                .setTimeoutAfter(CALL_TIMEOUT_MS)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .build();
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // Shared helpers
    // ═══════════════════════════════════════════════════════════════════════════

    private void launchMainActivity(String action) {
        Intent intent = new Intent(this, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra("call_action", action);
        intent.putExtra("callId", callId);
        intent.putExtra("callerName", callerName);
        startActivity(intent);
    }

    /** Directly launches IncomingCallActivity — fallback for Android 14+
     *  when USE_FULL_SCREEN_INTENT is not granted. */
    private void launchCallActivity() {
        Intent intent = new Intent(this, IncomingCallActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra("callId", callId);
        intent.putExtra("callerName", callerName);
        startActivity(intent);
    }

    private void storePendingAction(String action) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
                .putString(PREF_PENDING_ACTION, action)
                .putString(PREF_PENDING_CALL_ID, callId)
                .putString(PREF_PENDING_CALLER_NAME, callerName != null ? callerName : "")
                .apply();
    }

    private String getInitials(String name) {
        if (name == null || name.isEmpty()) return "?";
        String[] parts = name.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < Math.min(parts.length, 2); i++) {
            if (!parts[i].isEmpty()) {
                sb.append(Character.toUpperCase(parts[i].charAt(0)));
            }
        }
        return sb.length() > 0 ? sb.toString() : "?";
    }

    private void startAlertFeedback() {
        stopAlertFeedback();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                vibrator = vm.getDefaultVibrator();
            } else {
                vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            }

            if (vibrator != null && vibrator.hasVibrator()) {
                long[] pattern = {0, 800, 400, 800, 400, 800, 1200, 800, 400, 800, 400, 800};
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
                } else {
                    vibrator.vibrate(pattern, 0);
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Vibration failed", e);
        }

        try {
            mediaPlayer = MediaPlayer.create(this, R.raw.sound);
            if (mediaPlayer != null) {
                mediaPlayer.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build());
                mediaPlayer.setLooping(true);
                mediaPlayer.start();
            }
        } catch (Exception e) {
            Log.e(TAG, "Sound playback failed", e);
        }
    }

    private void stopAlertFeedback() {
        if (vibrator != null) {
            vibrator.cancel();
            vibrator = null;
        }
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) {
                    mediaPlayer.stop();
                }
                mediaPlayer.release();
            } catch (Exception e) {
                Log.e(TAG, "Error stopping media player", e);
            }
            mediaPlayer = null;
        }
    }

    private void dismiss(String reason) {
        Log.d(TAG, "Dismissing, reason=" + reason + " overlayMode=" + usingOverlayMode);

        if (countDownTimer != null) {
            countDownTimer.cancel();
            countDownTimer = null;
        }

        stopAlertFeedback();

        // Clean up overlay view if driver path was used
        if (usingOverlayMode && overlayView != null) {
            LinearLayout card = overlayView.findViewById(R.id.call_card_container);
            if (card != null) {
                card.animate()
                        .alpha(0f)
                        .setDuration(250)
                        .withEndAction(() -> {
                            removeOverlayView();
                            finishService();
                        })
                        .start();
                return; // finishService called in withEndAction
            }
            removeOverlayView();
        }

        finishService();
    }

    private void finishService() {
        NotificationManager mgr = getSystemService(NotificationManager.class);
        if (mgr != null) {
            mgr.cancel(NOTIFICATION_ID);
        }
        stopForeground(true);
        stopSelf();
    }

    private void removeOverlayView() {
        if (overlayView != null && overlayView.isAttachedToWindow()) {
            try {
                windowManager.removeView(overlayView);
            } catch (Exception e) {
                Log.e(TAG, "Error removing overlay view", e);
            }
        }
        overlayView = null;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        if (countDownTimer != null) {
            countDownTimer.cancel();
        }
        stopAlertFeedback();
        removeOverlayView();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
