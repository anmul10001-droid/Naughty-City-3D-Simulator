# Android APK Build Instructions — Naughty City 3D Simulator

This repository includes a complete offline-capable Android Studio / Gradle project in `/android` wrapping the Three.js WebGL game in a hardware-accelerated, full-screen Android `WebViewAssetLoader` host (`com.naughtycity.simulator`).

> **Note**: No APK binary has been pre-compiled in this web workspace because the Android SDK / Gradle toolchain must be executed locally or in CI. Follow the steps below to build a signed or debug APK.

## Prerequisites

1. **Node.js 20+** and **npm**
2. **Java Development Kit (JDK 17)**
3. **Android Studio** (Hedgehog / Jellyfish / Koala or newer) with **Android SDK Platform 35** and **Build-Tools 35.0.0**

## Step 1: Bundle the 3D Game into Android Assets

From the project root directory, run:

```bash
npm install
npm run build:android
```

This compiles the TypeScript + Vite + Three.js production bundle into `/dist` and copies the offline assets into `/android/app/src/main/assets/`.

## Step 2: Build the Debug APK

### Option A — Android Studio (Recommended)
1. Open Android Studio and choose **Open**.
2. Select the `/android` folder inside this project.
3. Let Gradle sync dependencies (`androidx.webkit`, `androidx.appcompat`, `androidx.core`).
4. Connect an Android device (API 24+, OpenGL ES 3.0+) or launch an emulator, then click **Run ▶** or **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

### Option B — Command Line (Gradle)
If you have Gradle / Android SDK configured (`ANDROID_HOME` set):

```bash
cd android
gradle assembleDebug
```

The output debug APK will be written to:
`android/app/build/outputs/apk/debug/app-debug.apk`

## Step 3: Release APK Signing (Optional)
1. In Android Studio, select **Build → Generate Signed Bundle / APK → APK**.
2. Create or select your keystore, choose `release`, and build `app-release.apk`.
