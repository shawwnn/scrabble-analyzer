# Scrabble Analyzer Android companion

This Android app adds an opt-in floating workspace over other apps. The bubble opens the deployed Scrabble Analyzer in a WebView. The app also provides a main WebView and controls to start or stop the bubble.

## Build

Install JDK 17 and the Android SDK with platform 35 and Build Tools 35.0.0. Set `ANDROID_HOME` or configure `local.properties` with your SDK path.

```sh
cd android-companion
./gradlew assembleDebug testDebugUnitTest lintDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

The default web origin is `https://scrabble-analyzer.vercel.app`. To use another deployment, pass an HTTPS origin without a path or query.

```sh
./gradlew assembleDebug -PwebOrigin=https://your-deployment.example
```

The deployment must include the Android companion sign-in bridge. For Google sign-in, add `scrabble-analyzer://auth/callback` to the Supabase Auth redirect allowlist. The existing owner authorization rules still apply. The companion has its own WebView storage and does not share the browser's PWA session.

## Use

1. Open Scrabble Analyzer and tap **Allow bubble**.
2. Grant display-over-other-apps access in Android Settings.
3. Return and tap **Start bubble**. Android may also ask for notification permission.
4. Switch to another app. Tap the bubble to open the workspace, drag its header to move it, or collapse it to keep the page alive.
5. Stop the service from the workspace, the app, or the persistent notification. If notifications are denied, use the workspace or app controls.

The bubble can be dragged to either edge. The panel stays within the screen's system insets. Android and some apps can suppress overlays on sensitive screens.

## Verification

Run the Gradle unit tests and lint as shown above. On a physical Android device, verify permission denial and approval, switching to another app, dragging and rotation, keyboard input, image selection, Google sign-in and return, collapsing and reopening, and stopping from each control.

The debug APK uses the Android debug signing key. Configure a private release signing key for distribution and keep it out of source control. Distribution through Google Play also requires review of the overlay permission and foreground service use.
