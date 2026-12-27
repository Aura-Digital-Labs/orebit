/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

package com.orebit.app;

import android.app.Activity;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

public final class GameBridge {
    private static final String TAG = "OrebitBridge";
    private final Activity activity;
    private final WebView webView;

    GameBridge(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
    }

    @JavascriptInterface
    public void haptic(int milliseconds) {
        int duration = Math.max(1, Math.min(milliseconds, 500));
        Vibrator vibrator;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            vibrator = activity.getSystemService(VibratorManager.class).getDefaultVibrator();
        } else {
            vibrator = (Vibrator) activity.getSystemService(Activity.VIBRATOR_SERVICE);
        }
        if (vibrator != null && vibrator.hasVibrator()) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) vibrator.vibrate(VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE));
            else vibrator.vibrate(duration);
        }
    }

    @JavascriptInterface
    public void track(String name, String propertiesJson) {
        // Replace this single boundary with Firebase, Play Games, or another
        // analytics provider once the product consent flow is approved.
        if (BuildConfig.DEBUG) Log.d(TAG, name + " " + propertiesJson);
    }

    @JavascriptInterface
    public void requestRewardedAd(String placement, String callbackId) {
        // Ads are deliberately unavailable until the AdMob app ID, consent
        // flow, and test-device configuration are supplied for the environment.
        activity.runOnUiThread(() -> {
            String callback = "window.OrebitPlatform.resolveRewardedAd(" + JSONObject.quote(callbackId)
                    + ",{status:'unavailable',placement:" + JSONObject.quote(placement) + "})";
            webView.evaluateJavascript(callback, null);
        });
    }
}
