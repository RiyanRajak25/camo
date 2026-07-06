package com.campusmobility.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * CallOverlayPlugin — Capacitor bridge for IncomingCallService.
 *
 * Exposes pending call actions to the JS layer (CallContext.tsx) so that
 * when the app launches from a killed state after the user taps Accept/Reject
 * on the native overlay, the React code can pick up the action and handle
 * the WebRTC flow.
 */
@CapacitorPlugin(name = "CallOverlay")
public class CallOverlayPlugin extends Plugin {

    private static final String TAG = "CallOverlayPlugin";
    private JSObject pendingCallEvent = null;

    @Override
    public void load() {
        // Register as the call action listener so we can relay events to JS
        IncomingCallService.setActionListener(new IncomingCallService.CallActionListener() {
            @Override
            public void onCallAccepted(String callId) {
                JSObject data = new JSObject();
                data.put("callId", callId);
                data.put("action", "accepted");
                pendingCallEvent = data;
                notifyListeners("callOverlayAction", data);
                Log.d(TAG, "Notified JS: call accepted " + callId);
            }

            @Override
            public void onCallRejected(String callId) {
                JSObject data = new JSObject();
                data.put("callId", callId);
                data.put("action", "rejected");
                pendingCallEvent = data;
                notifyListeners("callOverlayAction", data);
                Log.d(TAG, "Notified JS: call rejected " + callId);
            }

            @Override
            public void onCallDismissed(String callId) {
                JSObject data = new JSObject();
                data.put("callId", callId);
                data.put("action", "dismissed");
                notifyListeners("callOverlayAction", data);
                Log.d(TAG, "Notified JS: call dismissed (timeout) " + callId);
            }
        });

        // Check for pending intent from app launch
        Intent intent = getActivity().getIntent();
        if (intent != null && intent.hasExtra("call_action")) {
            processCallIntent(intent);
        }
    }

    /**
     * Retrieve any pending call action (from SharedPreferences or intent).
     * Called by CallContext.tsx on mount / app resume.
     */
    @PluginMethod
    public void getPendingCallAction(PluginCall call) {
        // First check the current intent
        Intent intent = getActivity().getIntent();
        if (intent != null && intent.hasExtra("call_action")) {
            processCallIntent(intent);
        }

        // Check SharedPreferences for actions stored by IncomingCallService
        if (pendingCallEvent == null) {
            SharedPreferences prefs = getContext().getSharedPreferences(
                    IncomingCallService.PREFS_NAME, Context.MODE_PRIVATE);

            String action = prefs.getString(IncomingCallService.PREF_PENDING_ACTION, null);
            String callId = prefs.getString(IncomingCallService.PREF_PENDING_CALL_ID, null);
            String callerName = prefs.getString(IncomingCallService.PREF_PENDING_CALLER_NAME, "");

            if (action != null && callId != null) {
                pendingCallEvent = new JSObject();
                pendingCallEvent.put("callId", callId);
                pendingCallEvent.put("action", action);
                pendingCallEvent.put("callerName", callerName);

                // Clear SharedPreferences after reading
                prefs.edit().clear().apply();
                Log.d(TAG, "Read pending action from SharedPreferences: " + action + " for " + callId);
            }
        }

        if (pendingCallEvent != null) {
            call.resolve(pendingCallEvent);
            pendingCallEvent = null;
        } else {
            call.resolve(new JSObject());
        }
    }

    /**
     * Dismiss the incoming call overlay programmatically.
     */
    @PluginMethod
    public void dismissCallOverlay(PluginCall call) {
        Intent serviceIntent = new Intent(getContext(), IncomingCallService.class);
        serviceIntent.setAction(IncomingCallService.ACTION_DISMISS);

        try {
            getContext().startService(serviceIntent);
        } catch (Exception e) {
            Log.w(TAG, "Could not dismiss call overlay service via startService, using fallback stopService", e);
            getContext().stopService(new Intent(getContext(), IncomingCallService.class));
        }

        call.resolve();
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        processCallIntent(intent);
    }

    private void processCallIntent(Intent intent) {
        if (intent != null && intent.hasExtra("call_action")) {
            String action = intent.getStringExtra("call_action");
            String callId = intent.getStringExtra("callId");
            String callerName = intent.getStringExtra("callerName");

            JSObject data = new JSObject();
            data.put("callId", callId);
            data.put("action", action);
            if (callerName != null) data.put("callerName", callerName);

            // Remove extras so they're not processed again
            intent.removeExtra("call_action");
            intent.removeExtra("callId");
            intent.removeExtra("callerName");

            pendingCallEvent = data;
            notifyListeners("callOverlayAction", data);
            Log.d(TAG, "Processed call intent: " + action + " for " + callId);
        }
    }
}
