package com.campusmobility.app;

import android.os.Bundle;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    public static boolean isAppInForeground = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Register native plugins before super.onCreate
        registerPlugin(RideOverlayPlugin.class);
        registerPlugin(CallOverlayPlugin.class);
        super.onCreate(savedInstanceState);

        // Enable edge-to-edge: let the WebView render behind system bars
        // (status bar + navigation bar). This is required because Android 12+
        // splash screen API enables edge-to-edge by default, and the WebView
        // needs to match. CSS env(safe-area-inset-*) does NOT work reliably
        // in Android WebViews, so we inject the actual pixel values below.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);

        // Read actual system bar insets and inject as CSS custom properties
        WebView webView = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(webView, (v, windowInsets) -> {
            Insets insets = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            float density = getResources().getDisplayMetrics().density;

            // Convert physical pixels → dp (CSS px in WebViews map to dp)
            int topDp = Math.round(insets.top / density);
            int bottomDp = Math.round(insets.bottom / density);
            int leftDp = Math.round(insets.left / density);
            int rightDp = Math.round(insets.right / density);

            String js = String.format(
                "document.documentElement.style.setProperty('--sat','%dpx');" +
                "document.documentElement.style.setProperty('--sab','%dpx');" +
                "document.documentElement.style.setProperty('--sal','%dpx');" +
                "document.documentElement.style.setProperty('--sar','%dpx');",
                topDp, bottomDp, leftDp, rightDp
            );

            // Post to WebView thread to ensure the DOM is ready
            webView.post(() -> webView.evaluateJavascript(js, null));

            return windowInsets; // Don't consume – let child views also receive insets
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        isAppInForeground = true;
    }

    @Override
    public void onPause() {
        super.onPause();
        isAppInForeground = false;
    }
}
