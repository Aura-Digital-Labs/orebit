# Copyright (c) 2026 Aura Digital Labs
# SPDX-License-Identifier: MIT

# Keep the JavaScript bridge methods available to WebView reflection.
-keepclassmembers class com.orebit.app.GameBridge {
    <methods>;
}
