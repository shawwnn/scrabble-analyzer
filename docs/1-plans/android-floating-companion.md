# Android floating companion

The Android companion provides a movable Scrabble Analyzer bubble over other apps. It requires the user to grant Android's display-over-other-apps permission. The existing PWA remains available on all supported browsers.

## Architecture

The native app hosts the deployed Scrabble Analyzer in a WebView. A foreground service owns the overlay and its WebView. Collapsing the panel keeps its page state alive while the service runs. Stopping the service releases that state.

Google sign-in opens in the system browser. The companion receives the authorization code through the `scrabble-analyzer://auth/callback` link and exchanges it using PKCE in the WebView. The native app only loads the configured HTTPS origin inside its WebViews.

The browser's in-page floating workspace is hidden in the companion and on iOS and iPadOS. Android owns the system overlay in the companion.

## Platform limits

Android requires the user to grant overlay access. Some system screens and apps can hide overlays. iOS and iPadOS do not support a general interactive overlay over other apps. The PWA remains available on Apple devices with the floating workspace and its setting hidden.

## Build and verification

The native project lives in [android-companion](../../android-companion/README.md). It uses Java 17, Gradle, Android's WindowManager and a foreground service. The web bridge uses Supabase PKCE and the system browser for Google sign-in.

The Android README covers SDK requirements, the HTTPS deployment origin, the Supabase redirect allowlist, installation and device checks. A physical device is needed to verify overlay behavior and the sign-in return flow.
