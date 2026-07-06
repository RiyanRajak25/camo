package com.campusmobility.app;

import android.animation.ObjectAnimator;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.view.animation.AlphaAnimation;
import android.view.animation.Animation;
import android.view.animation.LinearInterpolator;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

/**
 * IncomingCallActivity — Fullscreen incoming call UI (RIDER path).
 *
 * This is a proper Activity (NOT a WindowManager overlay) so it does NOT
 * require the SYSTEM_ALERT_WINDOW permission.
 *
 * Launched via a FullScreenIntent notification from IncomingCallService.
 * On locked/screen-off devices Android shows this activity directly over
 * the lock screen.  On unlocked devices the user sees a heads-up
 * notification and can tap to open.
 *
 * On Accept / Reject the activity:
 *   1. Stores the action in SharedPreferences (for the JS layer)
 *   2. Tells IncomingCallService to stop sound/vibration
 *   3. Launches MainActivity with intent extras
 *   4. Finishes itself
 */
public class IncomingCallActivity extends AppCompatActivity {

    private static final String TAG = "IncomingCallActivity";

    private String callId;
    private String callerName;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // ── Lock screen & wake flags ────────────────────────────────────────
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);

            // Request dismissal of the Keyguard (so the user can interact)
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (km != null) {
                km.requestDismissKeyguard(this, null);
            }
        }

        Window window = getWindow();
        window.addFlags(
                WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                        | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                        | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                        | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD
        );

        // Remove any title/action bar (belt-and-suspenders with the theme)
        supportRequestWindowFeature(Window.FEATURE_NO_TITLE);

        setContentView(R.layout.overlay_incoming_call);

        // Read intent extras
        Intent intent = getIntent();
        callId = intent.getStringExtra("callId");
        callerName = intent.getStringExtra("callerName");
        if (callerName == null || callerName.isEmpty()) callerName = "Someone";

        setupUI();
    }

    private void setupUI() {
        // Populate views
        TextView textCallerName = findViewById(R.id.text_caller_name);
        TextView textCallerInitials = findViewById(R.id.text_caller_initials);
        TextView btnAccept = findViewById(R.id.btn_call_accept);
        TextView btnReject = findViewById(R.id.btn_call_reject);
        View timerBar = findViewById(R.id.call_timer_bar);
        View pulseDot = findViewById(R.id.call_pulse_dot);

        textCallerName.setText(callerName);
        textCallerInitials.setText(getInitials(callerName));

        // Pulsing animation for the green dot
        AlphaAnimation pulse = new AlphaAnimation(1f, 0.3f);
        pulse.setDuration(800);
        pulse.setRepeatMode(Animation.REVERSE);
        pulse.setRepeatCount(Animation.INFINITE);
        pulseDot.startAnimation(pulse);

        // Fade-in animation
        LinearLayout card = findViewById(R.id.call_card_container);
        card.setAlpha(0f);
        card.animate().alpha(1f).setDuration(400).start();

        // Timer countdown bar (45s to match IncomingCallService timeout)
        ObjectAnimator timerAnim = ObjectAnimator.ofFloat(timerBar, "scaleX", 1f, 0f);
        timerAnim.setDuration(45_000);
        timerAnim.setInterpolator(new LinearInterpolator());
        timerBar.setPivotX(0f);
        timerAnim.start();

        // Accept button
        btnAccept.setOnClickListener(v -> {
            Log.d(TAG, "Call ACCEPTED from Activity: " + callId);
            handleAction("accepted");
        });

        // Reject button
        btnReject.setOnClickListener(v -> {
            Log.d(TAG, "Call REJECTED from Activity: " + callId);
            handleAction("rejected");
        });
    }

    private void handleAction(String action) {
        // 1. Store in SharedPreferences for JS layer
        SharedPreferences prefs = getSharedPreferences(
                IncomingCallService.PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
                .putString(IncomingCallService.PREF_PENDING_ACTION, action)
                .putString(IncomingCallService.PREF_PENDING_CALL_ID, callId)
                .putString(IncomingCallService.PREF_PENDING_CALLER_NAME, callerName)
                .apply();

        // 2. Tell IncomingCallService to stop sound/vibration and dismiss
        Intent dismissIntent = new Intent(this, IncomingCallService.class);
        dismissIntent.setAction(IncomingCallService.ACTION_DISMISS);
        try {
            startService(dismissIntent);
        } catch (Exception e) {
            Log.w(TAG, "Could not dismiss service, using fallback stopService", e);
            stopService(new Intent(this, IncomingCallService.class));
        }

        // 3. Notify the static listener (if CallOverlayPlugin is alive)
        IncomingCallService.notifyActionListener(action, callId);

        // 4. Launch MainActivity with intent extras
        Intent mainIntent = new Intent(this, MainActivity.class);
        mainIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        mainIntent.putExtra("call_action", action);
        mainIntent.putExtra("callId", callId);
        mainIntent.putExtra("callerName", callerName);
        startActivity(mainIntent);

        // 5. Close this activity
        finish();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // If another call arrives while this activity is showing, update
        setIntent(intent);
        callId = intent.getStringExtra("callId");
        callerName = intent.getStringExtra("callerName");
        if (callerName == null || callerName.isEmpty()) callerName = "Someone";
        setupUI();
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

    @Override
    public void onBackPressed() {
        // Don't allow back-press to dismiss — user must Accept or Reject
    }
}
