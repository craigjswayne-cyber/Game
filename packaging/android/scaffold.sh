#!/usr/bin/env bash
#
# Generate the Android shell and install the purchase plugin into it.
#
# The Android twin of packaging/ios/scaffold.sh. Everything here runs on any
# machine with Node: the platform scaffold, the plugin install, the Gradle and
# manifest patches, the icons. What it CANNOT do is compile or sign - that
# needs the Android SDK, which is Android Studio's job on the owner's machine
# (PLAY-WALKTHROUGH.md). The script stops where the SDK becomes necessary and
# prints exactly what is left.
#
# Usage:  cd packaging/android && npm install && ./scaffold.sh
#
# Re-runnable: `cap add` runs once, `cap sync` every time after, and every
# patch below checks whether it has already been applied. `cap sync` rewrites
# the web assets and the plugin list but NOT app/build.gradle, MainActivity or
# the resources, so the patches survive a sync; they are re-applied anyway in
# case the platform was regenerated from scratch.
#
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "==> installing the shell toolchain (pinned in package.json)"
  npm install
fi

echo "==> building the game"
npm --prefix ../.. run build

if [ -d android ]; then
  echo "==> platform exists: syncing web assets and plugins"
  npx cap sync android
else
  echo "==> adding the Android platform"
  npx cap add android
fi

APP=android/app
PKG_DIR=$APP/src/main/java/com/phaserugbymanager/app

# ---- THE PURCHASE PLUGIN ----
echo "==> installing the purchase plugin"
cp PhaseBilling.java "$PKG_DIR/PhaseBilling.java"
echo "    PhaseBilling.java"

# REGISTER IT, OR IT DOES NOT EXIST. Capacitor Android finds plugins written
# into the app (as opposed to npm packages) only through registerPlugin() in
# the activity, before super.onCreate. The iOS shell had exactly this failure
# mode in a different costume (packageClassList): a plugin that compiled,
# loaded, and was invisible to the web view, so the game had no shop.
MAIN=$PKG_DIR/MainActivity.java
#
# MainActivity.java lives in this folder and is COPIED EVERY TIME, like
# PhaseBilling.java: it carries the Back button handler (1.8.10), and the old
# "write it only if PhaseBilling is not registered" check would have left every
# existing shell on the activity that let Back close the game.
cp MainActivity.java "$MAIN"
echo "    MainActivity.java (PhaseBilling registered; Back never closes the game)"

# ---- GRADLE: the billing library, and the version Play will see ----
GRADLE=$APP/build.gradle
BILLING_VERSION=$(node -p "require('./version.json').billingLibrary")
if ! grep -q "com.android.billingclient:billing" "$GRADLE"; then
  sed -i.bak "s|    implementation project(':capacitor-android')|    implementation project(':capacitor-android')\n    // Play Billing, for PhaseBilling.java - the same products the TWA sold\n    implementation \"com.android.billingclient:billing:${BILLING_VERSION}\"|" "$GRADLE"
  rm -f "$GRADLE.bak"
  echo "    added Play Billing ${BILLING_VERSION} to app/build.gradle"
else
  # the line is there from an earlier run: move it to the pinned version,
  # because Play refuses uploads on a library it has retired and the pin in
  # version.json is the only place that has to change
  sed -i.bak -E "s|com.android.billingclient:billing:[0-9.]+|com.android.billingclient:billing:${BILLING_VERSION}|" "$GRADLE"
  rm -f "$GRADLE.bak"
  echo "    Play Billing ${BILLING_VERSION} in app/build.gradle"
fi

# the Play in-app review card (1.9.3): PhaseBilling.review() asks for a rating
# once, after the manager's eighth match. Pinned in version.json like billing.
REVIEW_VERSION=$(node -p "require('./version.json').reviewLibrary")
if ! grep -q "com.google.android.play:review" "$GRADLE"; then
  sed -i.bak "s|    implementation project(':capacitor-android')|    implementation project(':capacitor-android')\n    // Play In-App Review, for PhaseBilling.review()\n    implementation \"com.google.android.play:review:${REVIEW_VERSION}\"|" "$GRADLE"
  rm -f "$GRADLE.bak"
  echo "    added Play In-App Review ${REVIEW_VERSION} to app/build.gradle"
else
  sed -i.bak -E "s|com.google.android.play:review:[0-9.]+|com.google.android.play:review:${REVIEW_VERSION}|" "$GRADLE"
  rm -f "$GRADLE.bak"
  echo "    Play In-App Review ${REVIEW_VERSION} in app/build.gradle"
fi

# versionCode is the number Play counts uploads by; it must beat the highest
# Play has ever accepted for this package (15, the last TWA build) and it is
# recorded in version.json rather than typed into Gradle so nobody has to
# remember it. versionName is the release the game calls itself.
VCODE=$(node -p "require('./version.json').versionCode")
VNAME=$(node -p "require('../../package.json').version")
sed -i.bak -E "s/versionCode [0-9]+/versionCode ${VCODE}/; s/versionName \"[^\"]*\"/versionName \"${VNAME}\"/" "$GRADLE"
rm -f "$GRADLE.bak"
echo "    versionCode ${VCODE}, versionName ${VNAME}"

# ---- PROGUARD: the preset that every Android Gradle Plugin accepts ----
# Capacitor's template asks for proguard-android.txt. AGP 9 refuses that file
# outright (it carries -dontoptimize), and Android Studio offers to move a
# freshly opened project onto AGP 9. The -optimize preset is accepted by both
# generations; with minifyEnabled false it changes nothing about the build.
if grep -q "getDefaultProguardFile('proguard-android.txt')" "$GRADLE"; then
  sed -i.bak "s|getDefaultProguardFile('proguard-android.txt')|getDefaultProguardFile('proguard-android-optimize.txt')|" "$GRADLE"
  rm -f "$GRADLE.bak"
  echo "    proguard preset: proguard-android-optimize.txt"
fi

# The same line lives in every Capacitor plugin's own build.gradle under
# node_modules (the AdMob plugin's did; the owner's AGP 9 build stopped on it
# on 5 Sep), and npm install puts the original back, so this runs every time.
for g in node_modules/@capacitor*/*/android/build.gradle node_modules/@capacitor-community/*/android/build.gradle; do
  [ -f "$g" ] || continue
  if grep -q "getDefaultProguardFile('proguard-android.txt')" "$g"; then
    sed -i.bak "s|getDefaultProguardFile('proguard-android.txt')|getDefaultProguardFile('proguard-android-optimize.txt')|" "$g"
    rm -f "$g.bak"
    echo "    proguard preset in $(echo "$g" | cut -d/ -f2-3)"
  fi
done

# ---- MANIFEST: portrait, like the game ----
MANIFEST=$APP/src/main/AndroidManifest.xml
if ! grep -q 'android:screenOrientation="portrait"' "$MANIFEST"; then
  sed -i.bak 's|android:name=".MainActivity"|android:name=".MainActivity"\n            android:screenOrientation="portrait"|' "$MANIFEST"
  rm -f "$MANIFEST.bak"
  echo "    portrait only"
fi

# ---- MANIFEST: portrait is a preference, not a hardware requirement ----
# A portrait lock makes Android assume android.hardware.screen.portrait is
# REQUIRED, and from 1.9.14 Play refuses to send a release for review over
# it ("Required hardware feature declarations are restricting your app's
# availability ... android.hardware.screen.portrait", 19 Nov 2026). Declared
# optional, every phone, tablet and desktop can install the game; it still
# opens in portrait. No newline in the replacement: macOS sed does not
# understand one.
if ! grep -q 'android.hardware.screen.portrait' "$MANIFEST"; then
  sed -i.bak 's|<application|<uses-feature android:name="android.hardware.screen.portrait" android:required="false" /><application|' "$MANIFEST"
  rm -f "$MANIFEST.bak"
fi
if grep -q 'android:name="android.hardware.screen.portrait" android:required="false"' "$MANIFEST"; then
  echo "    portrait screen optional (uses-feature required=false)"
else
  echo "    could not mark android.hardware.screen.portrait optional in $MANIFEST" >&2
  exit 1
fi

# ---- MANIFEST: no Android backup of the web view's storage ----
# Capacitor's template says android:allowBackup="true", which lets Android copy
# the app's data directory (IndexedDB careers, the localStorage that holds the
# Pro Manager entitlement and settings) into the user's cloud backup, and on
# older phones out over adb. The game does not rely on it: careers have their
# own Export and share-sheet backup on the Saves screen, and Pro Manager comes
# back through Play Billing's restore. So the manifest says false, every run,
# and the result is read back because a sed that matches nothing says nothing.
# (On Android 12 and later a device-to-device transfer still carries the data
# to the owner's new phone; that is their own device, and their saves with it.)
if grep -q 'android:allowBackup="true"' "$MANIFEST"; then
  sed -i.bak 's|android:allowBackup="true"|android:allowBackup="false"|' "$MANIFEST"
  rm -f "$MANIFEST.bak"
elif ! grep -q 'android:allowBackup=' "$MANIFEST"; then
  # no newline in the replacement: macOS sed does not understand one
  sed -i.bak 's|<application|<application android:allowBackup="false"|' "$MANIFEST"
  rm -f "$MANIFEST.bak"
fi
if grep -q 'android:allowBackup="false"' "$MANIFEST"; then
  echo "    no Android backup of game data (allowBackup=false)"
else
  echo "    could not set android:allowBackup=\"false\" in $MANIFEST" >&2
  exit 1
fi

# ---- ADVERTS: the bridge the game speaks to, and the App ID the SDK needs ----
# @capacitor-community/admob is an npm plugin, so `cap sync` above already
# registered its native side. What it cannot do is give the page a provider in
# the game's shape or the manifest an App ID: packaging/shell/install-ads.mjs
# does both, from packaging/shell/ads.json, after every sync (sync rewrites
# index.html).
echo "==> installing the advert bridge"
node ../shell/install-ads.mjs android

# ---- THE BANNER AND THE NAVIGATION BAR (2.0.3) ----
# @capacitor-community/admob 8.1.0, on Android 15 and later, sets its insets
# listener on the window's DECOR VIEW. A view has one such listener, so that
# REPLACES Capacitor's SystemBars one (the safe-area variables stop following
# the bars), and it reads the raw navigation-bar height even where SystemBars
# has already padded the whole window by it (WebView older than 140): the
# banner was then lifted twice and lay over the foot of the page. Listening on
# the banner's own layout instead, it gets the insets as they stand after
# SystemBars: the bar's height where the page runs under it, 0 where not.
# The plugin's getSystemWindowInsetBottom() also carries the keyboard's height
# (adjustResize), and SystemBars has already padded the window by the keyboard,
# so the second edit reads the bars alone and nothing while the keyboard is up.
echo "==> keeping the advert banner clear of the navigation bar"
node -e '
  const fs = require("fs")
  const f = "node_modules/@capacitor-community/admob/android/src/main/java/com/getcapacitor/community/admob/banner/BannerExecutor.java"
  if (!fs.existsSync(f)) { console.log("!! " + f + " is missing - adverts will not work"); process.exit(1) }
  let s = fs.readFileSync(f, "utf8")
  // each edit carries its own mark, so a half-patched file gets the other one;
  // nothing is written unless every edit still finds exactly one line to change
  const edits = [
    ["PHASE: insets on the banner",
      "View rootView = activitySupplier.get().getWindow().getDecorView();",
      "// PHASE: insets on the banner, not the decor view (scaffold.sh)\n                View rootView = mAdViewLayout;\n                rootView.post(rootView::requestApplyInsets);"],
    ["PHASE: the bars only",
      "int bottomInset = insets.getSystemWindowInsetBottom();",
      "// PHASE: the bars only, never the keyboard, which the window is already padded by (scaffold.sh)\n                    int bottomInset = insets.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout()).bottom;\n                    if (insets.isVisible(android.view.WindowInsets.Type.ime())) bottomInset = 0;"],
  ]
  let done = 0
  for (const [mark, was, now] of edits) {
    if (s.includes(mark)) continue
    if (s.split(was).length !== 2) { console.log("!! the plugin no longer looks like 8.1.0 - check where the banner reads its insets: " + was); process.exit(1) }
    s = s.replace(was, now)
    done++
  }
  if (!done) { console.log("    already patched"); process.exit(0) }
  fs.writeFileSync(f, s)
  console.log("    banner reads the bar insets after Capacitor SystemBars")
'

# ---- THE ADVERTS SDK, PINNED (1.8.18) ----
# The AdMob plugin asks for play-services-ads '25.4.+' unless the project says
# otherwise, so two builds a week apart could carry different SDKs - a policy,
# consent or 16 KB page-size change arriving unannounced (checklist S14). 25.4.0
# is what the 1.8.17 release build resolved. Raising it is a deliberate edit
# here, followed by Play's pre-launch report, never a side effect of a rebuild.
ADS_SDK=25.4.0
VARS=android/variables.gradle
if [ -f "$VARS" ]; then
  # one line, appended or rewritten in place: no newline inside a sed
  # replacement, which macOS sed does not understand
  if grep -q "playServicesAdsVersion" "$VARS"; then
    sed -i.bak "s|playServicesAdsVersion *= *'[^']*'|playServicesAdsVersion = '${ADS_SDK}'|" "$VARS"
    rm -f "$VARS.bak"
  else
    printf "\next.playServicesAdsVersion = '%s'\n" "$ADS_SDK" >> "$VARS"
  fi
  grep -q "playServicesAdsVersion = '${ADS_SDK}'" "$VARS" \
    && echo "    adverts SDK pinned at play-services-ads ${ADS_SDK}" \
    || { echo "    could not pin the adverts SDK in $VARS" >&2; exit 1; }
else
  # no file, no pin: the build would quietly take whatever '25.4.+' resolves to
  echo "    $VARS is missing: run cap add android first, then this script again" >&2
  exit 1
fi

# ---- ICONS AND SPLASH, ours rather than Capacitor's ----
# res/ is drawn by icons-android.mjs on a machine with a browser and COMMITTED,
# so this step is a copy and needs nothing installed. (The first owner build
# tried to draw here, found no browser, and shipped Capacitor's placeholder.)
echo "==> installing the launcher icon and the splash"
if [ ! -d res ]; then echo "    no res/ folder: run node icons-android.mjs on a machine with a browser and commit it" >&2; exit 1; fi
cp -R res/. "$APP/src/main/res/"
echo "    $(find res -name '*.png' | wc -l | tr -d ' ') pictures from res/"

echo
echo "the shell is built. package: com.phaserugbymanager.app, versionCode ${VCODE} (${VNAME})"
echo
echo "ON A MACHINE WITH ANDROID STUDIO, from this folder:"
echo "  npx cap open android"
echo
echo "then Build > Generate Signed App Bundle, with the SAME keystore that signed"
echo "every Play upload so far (android.keystore, alias phase). PLAY-WALKTHROUGH.md"
echo "has every click. Never upload a bundle signed with any other key: Play"
echo "would refuse it, and if it did not, nobody on the old version could update."
