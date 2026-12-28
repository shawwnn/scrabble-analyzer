# Android floating companion

The Android companion provides a movable Scrabble Analyzer bubble over other apps. It requires the user to grant Android's display-over-other-apps permission. The existing PWA remains available on all supported browsers.

## Architecture

The native app hosts the deployed Scrabble Analyzer in a WebView. A foreground service owns the overlay and its WebView. Collapsing the panel keeps its page state alive while the service runs. Stopping the service releases that state.

Google sign-in opens in the system browser. The companion receives the authorization code through the `scrabble-analyzer://auth/callback` link and exchanges it using PKCE in the WebView. The native app only loads the configured HTTPS origin inside its WebViews.

The browser's in-page floating workspace is hidden in the companion. Android owns the system overlay there.

## Platform limits

Android requires the user to grant overlay access. Some system screens and apps can hide overlays. iOS and iPadOS do not support a general interactive overlay over other apps. The PWA remains available on Apple devices.
