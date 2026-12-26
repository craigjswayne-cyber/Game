#!/usr/bin/env bash
#
# Generate the iOS shell and install the purchase plugin into it.
#
# Everything this script does was verified end to end on Linux against
# Capacitor 8.5.3: the platform scaffold, the bundle identity, the asset copy
# and the plugin install all happen here. What it CANNOT do is compile, sign
# or archive - that is Xcode, and Xcode is a Mac. The script stops at the
# point where a Mac becomes necessary and prints exactly what is left.
#
# Usage:  cd packaging/ios && npm install && ./scaffold.sh
#
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "==> installing the shell toolchain (pinned in package.json)"
  npm install
fi

echo "==> building the game"
npm --prefix ../.. run build

if [ -d ios ]; then
  echo "==> platform exists: syncing web assets and plugins"
  npx cap sync ios
else
  echo "==> adding the iOS platform"
  npx cap add ios
fi

APP=ios/App/App
echo "==> installing the purchase plugin into $APP"
for f in PhaseBilling.swift PhaseBilling.m App-Bridging-Header.h Products.storekit; do
  cp "$f" "$APP/$f"
  echo "    $f"
done

# Apple's privacy manifest (2.0.2, HSMS-07). Never over one already there: a
# file added by hand on the Mac may say more than ours.
if [ ! -f "$APP/PrivacyInfo.xcprivacy" ]; then
  cp PrivacyInfo.xcprivacy "$APP/PrivacyInfo.xcprivacy"
  echo "    PrivacyInfo.xcprivacy"
fi

# COCOAPODS: NOT NEEDED HERE, AND THE CHECK THAT SAID OTHERWISE WAS WRONG.
#
# A previous version of this script refused to run on macOS without `pod`, on
# the general belief that `cap add ios` ends in `pod install`. It does not, for
# THIS project: Capacitor 8 resolves iOS dependencies through Swift Package
# Manager when every plugin ships a Package.swift, which is the case here - the
# real run prints "All Capacitor plugins have a Package.swift file" and writes
# Package.swift instead. A clean Mac with no CocoaPods scaffolds this project
# perfectly well, and the guard would have blocked a working setup on every
# re-run.
#
# So the check is now the honest one: complain only if a Podfile actually
# exists, which is the only circumstance in which `pod` is required.
if [ -f ios/App/Podfile ] && ! command -v pod >/dev/null 2>&1; then
  echo
  echo "This project generated a Podfile, so CocoaPods IS needed after all:"
  echo "  brew install cocoapods    (or: sudo gem install cocoapods)"
  echo
  echo "Note that macOS's built-in Ruby may be too old - CocoaPods needs 3.0+."
  exit 1
fi

# ---- REGISTER THE PLUGIN, OR IT DOES NOT EXIST ----
#
# Capacitor 8 does NOT find plugins by scanning the Objective-C runtime. Its
# CapacitorBridge.registerPlugins() starts with five built-ins and then reads
# ONE thing: packageClassList in the bundled capacitor.config.json. Every class
# named there is looked up with NSClassFromString and registered; nothing else
# is ever considered.
#
# The CLI builds that list from installed npm plugin PACKAGES. PhaseBilling is
# not a package - it is four files copied into the app target - so `cap sync`
# writes `"packageClassList": []` and the plugin is invisible to the web view.
#
# That is not a subtle failure, but it is a silent one: the Swift compiles, the
# CAP_PLUGIN macro is correct, Compile Sources lists everything, and the game
# simply has no shop, because the Store row is gated on a live bridge. The
# owner's first run on a Mac lost an evening to it, with
# `Object.keys(Capacitor.Plugins)` returning the five built-ins and nothing else.
#
# So the list is patched here, after every sync, because the CLI rewrites this
# file each time and anything we put in the SOURCE config is discarded.
CONFIG="$APP/capacitor.config.json"
if [ -f "$CONFIG" ]; then
  node -e '
    const fs = require("fs")
    const f = process.argv[1]
    const c = JSON.parse(fs.readFileSync(f, "utf8"))
    const list = new Set(c.packageClassList ?? [])
    const had = list.has("PhaseBilling")
    list.add("PhaseBilling")
    c.packageClassList = [...list]
    fs.writeFileSync(f, JSON.stringify(c, null, 2) + "\n")
    console.log(had ? "    PhaseBilling already registered" : "    registered PhaseBilling in packageClassList")
  ' "$CONFIG"
else
  echo "!! $CONFIG is missing - the plugin cannot be registered and the shop will not appear"
  exit 1
fi

# ---- AND INTO THE TARGET, WHICH IS A SEPARATE THING FROM THE FOLDER ----
#
# Registering the class in packageClassList is necessary and not sufficient:
# NSClassFromString only finds a class the target actually compiled, and the
# copy above put four files in a folder, not in the target. `cap add ios`
# generates project.pbxproj from Capacitor's template, which has never heard of
# them. Until this runs, the shop is missing on a shell that looks correct in
# every other way - the failure this project has paid for more than once.
echo "==> putting the purchase bridge into the App target"
node install-billing.mjs

# ---- ADVERTS: the bridge the game speaks to, and the App ID the SDK needs ----
# The AdMob plugin is an npm package, so cap sync registered it in
# packageClassList itself (the set above keeps PhaseBilling beside it). The
# page-side provider and the Info.plist keys come from
# packaging/shell/install-ads.mjs, after every sync.
echo "==> installing the advert bridge"
node ../shell/install-ads.mjs ios

# ---- THE PLUGIN DOES NOT KNOW ITSELF UNTIL initialize() ----
#
# @capacitor-community/admob 8.1.0 wires its executors to the plugin instance
# inside initialize():
#
#     @objc func initialize(_ call: CAPPluginCall) {
#         self.bannerExecutor.plugin = self
#         ...
#         self.consentExecutor.plugin = self
#
# Every executor holds that as `weak var plugin`, and every one of them finds
# the screen to draw on through `plugin?.getRootVC()`. So before initialize()
# has run, that reference is nil and anything they are asked to do fails with
# "No ViewController" - including showConsentForm, which by Google's own
# documented order has to happen BEFORE initialize().
#
# An iPhone Simulator, 5 Sep, three times over and 900ms apart:
#   the consent form would not open (No ViewController) - trying again
# It was never going to open. The wiring is therefore done at load(), where a
# plugin normally does it, and initialize() keeps doing it too - harmless, and
# it means an upgrade that fixes this upstream just makes the patch redundant.
echo "==> teaching the AdMob plugin who it is before initialize()"
node -e '
  const fs = require("fs")
  const f = "node_modules/@capacitor-community/admob/ios/Sources/AdMobPlugin/AdMobPlugin.swift"
  if (!fs.existsSync(f)) { console.log("!! " + f + " is missing - adverts will not work"); process.exit(1) }
  let s = fs.readFileSync(f, "utf8")
  if (s.includes("PHASE: wired at load()")) { console.log("    already wired at load()"); process.exit(0) }
  const anchor = "    private let consentExecutor = ConsentExecutor()"
  if (!s.includes(anchor)) { console.log("!! the plugin no longer looks like 8.1.0 - check whether it still needs this"); process.exit(1) }
  const patch = anchor + `

    // PHASE: wired at load(). Upstream does this in initialize() only, which
    // leaves every executor with a nil plugin - and so no view controller to
    // present on - for anything called before initialize(). The consent form
    // must be shown before initialize(), so upstream it can never be shown.
    override public func load() {
        self.bannerExecutor.plugin = self
        self.adInterstitialExecutor.plugin = self
        self.adRewardExecutor.plugin = self
        self.adRewardInterstitialExecutor.plugin = self
        self.consentExecutor.plugin = self
    }`
  s = s.replace(anchor, patch)
  fs.writeFileSync(f, s)
  if (!fs.readFileSync(f, "utf8").includes("PHASE: wired at load()")) { console.log("!! the patch did not take"); process.exit(1) }
  console.log("    wired at load() - the consent form now has a screen to open on")
'

# ---- THE SCREEN STAYS ON WHILE THE GAME IS OPEN (1.8.11) ----
#
# Owner, on Android: "the screen saver energy mode is coming on when in-game ...
# Like in fmmobile it just stays on screen." The iPhone equivalent is the idle
# timer. Turned off when the app becomes active (which covers launch and every
# return from the background); iOS restores normal sleep as soon as the app
# leaves the screen. Patched into the generated AppDelegate.swift, idempotent.
echo "==> keeping the screen on while the game is open"
node -e '
  const fs = require("fs")
  const f = "ios/App/App/AppDelegate.swift"
  if (!fs.existsSync(f)) { console.log("!! " + f + " is missing"); process.exit(1) }
  let s = fs.readFileSync(f, "utf8")
  if (s.includes("PHASE: screen stays on")) { console.log("    already set"); process.exit(0) }
  const anchor = "func applicationDidBecomeActive(_ application: UIApplication) {"
  if (!s.includes(anchor)) { console.log("!! AppDelegate no longer has applicationDidBecomeActive - add the idle timer line by hand"); process.exit(1) }
  s = s.replace(anchor, anchor + "\n        // PHASE: screen stays on while the game is open (owner, 1.8.11)\n        application.isIdleTimerDisabled = true")
  fs.writeFileSync(f, s)
  console.log("    idle timer off while the game is in front")
'

# ---- iPHONE AND iPAD (1.8.0) ----
#
# Owner, mid-submission, before tablet mode existed: "this game is not for
# ipad or watch, its purely for mobile" - so this set the build iPhone-only.
# Owner, 27 Sep 2026, with tablet mode built: "Make it so its built for IPad
# tablet too." So the build is iPhone plus iPad again.
#
# Capacitor scaffolds every project as UNIVERSAL: TARGETED_DEVICE_FAMILY =
# "1,2" (1 = iPhone, 2 = iPad), which is what we want. This makes sure of it
# (an older checkout patched it to "1") and keeps the two destinations that
# ride along with iPad switched off: Mac (Designed for iPad) and Apple Vision
# (Designed for iPad). Nobody has tested the game on either.
#
# ORIENTATION: Capacitor's Info.plist lists all four orientations for iPad
# (UISupportedInterfaceOrientations~ipad), which Apple requires of an iPad app
# that takes part in multitasking. Leave it: the game has a landscape layout
# and tablet mode covers both (src/ui/tablet.ts).
#
# App Store Connect needs a set of 13-inch iPad screenshots for a binary that
# supports iPad: scripts/ipadshots.mjs makes them at 2048 x 2732.
#
# Patched here rather than in Xcode because `cap add ios` regenerates this file
# from Capacitor's own template, so a change made only in the UI is lost the
# next time anybody scaffolds - the same trap the app icon fell into.
#
# There is nothing to switch off for Apple Watch: a watchOS app is a separate
# target that has to be added deliberately, and this project has never had one.
PBX=ios/App/App.xcodeproj/project.pbxproj
if [ -f "$PBX" ]; then
  sed -i.bak 's/TARGETED_DEVICE_FAMILY = "1";/TARGETED_DEVICE_FAMILY = "1,2";/g' "$PBX"
  if ! grep -q 'SUPPORTS_MACCATALYST = NO;' "$PBX"; then
    sed -i.bak 's/TARGETED_DEVICE_FAMILY = "1,2";/TARGETED_DEVICE_FAMILY = "1,2";\n\t\t\t\tSUPPORTS_MACCATALYST = NO;\n\t\t\t\tSUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = NO;\n\t\t\t\tSUPPORTS_XR_DESIGNED_FOR_IPHONE_IPAD = NO;/g' "$PBX"
  fi
  rm -f "$PBX.bak"
  echo "    iPhone and iPad (TARGETED_DEVICE_FAMILY = 1,2), no Mac or Vision"
fi

# ---- XCODE'S WARNINGS ABOUT OTHER PEOPLE'S CODE (1.9.19) ----
#
# Owner, with a screenshot of Xcode's issue list: "App 29 issues". None of
# the 29 is in this project's code. They are warnings, not errors: the app
# builds, uploads and passes review with all of them showing.
#
#   24 are "Double-quoted include in framework header". Capacitor's and
#      Cordova's own headers include each other with quotes. The App target
#      compiles them because PhaseBilling.m imports <Capacitor/Capacitor.h>,
#      and Xcode grades them by the App target's setting. The headers are not
#      ours to rewrite and `cap sync` would put them back, so the check is
#      switched off for the App target: CLANG_WARN_QUOTED_INCLUDE_IN_FRAMEWORK_HEADER.
#   1  is an unused variable in @capacitor/filesystem 8.1.3
#      (LegacyFilesystemImplementation.swift, `responseType`). Patched below
#      the same way the AdMob plugin is patched above: one line, same call.
#   4  are deprecations inside @capacitor-community/admob 8.1.0 (two banner
#      sizes, two age-treatment properties). NOT patched: the replacements are
#      new Google Mobile Ads API, nothing here can compile Swift to prove a
#      rewrite, and a wrong guess breaks the adverts. They go when the plugin
#      is upgraded, which needs a Mac and a test of every advert.
#
# Nothing here could be compiled on Linux. The pbxproj edit and the Swift
# patch are both checked as text only; the proof is Xcode's issue list after
# the next `./scaffold.sh`.
echo "==> quieting Xcode's warnings about Capacitor's own headers"
node -e '
  const fs = require("fs")
  const pbx = "ios/App/App.xcodeproj/project.pbxproj"
  if (fs.existsSync(pbx)) {
    let s = fs.readFileSync(pbx, "utf8")
    if (s.includes("CLANG_WARN_QUOTED_INCLUDE_IN_FRAMEWORK_HEADER")) {
      s = s.replace(/CLANG_WARN_QUOTED_INCLUDE_IN_FRAMEWORK_HEADER = YES;/g, "CLANG_WARN_QUOTED_INCLUDE_IN_FRAMEWORK_HEADER = NO;")
      console.log("    quoted-include check already set: made sure it is NO")
    } else {
      const before = s
      s = s.replace(/(\n([\t ]*)TARGETED_DEVICE_FAMILY = "1,2";)/g, "$1\n$2CLANG_WARN_QUOTED_INCLUDE_IN_FRAMEWORK_HEADER = NO;")
      console.log(s === before ? "!! no TARGETED_DEVICE_FAMILY line to hang the setting on - set it by hand in Build Settings" : "    quoted-include check off for the App target")
    }
    fs.writeFileSync(pbx, s)
  }
  const f = "node_modules/@capacitor/filesystem/ios/Sources/FilesystemPlugin/LegacyFilesystemImplementation.swift"
  if (!fs.existsSync(f)) { console.log("    filesystem plugin not found - nothing to patch"); process.exit(0) }
  let t = fs.readFileSync(f, "utf8")
  const was = "        let responseType = call.getString(\"responseType\", \"text\")"
  const now = "        _ = call.getString(\"responseType\", \"text\") // PHASE: was an unused let (Xcode warning)"
  if (t.includes(now)) console.log("    filesystem: already patched")
  else if (t.includes(was)) { fs.writeFileSync(f, t.replace(was, now)); console.log("    filesystem: unused responseType no longer declared") }
  else console.log("    filesystem: the line is gone upstream - nothing to patch")
'

# ---- STORE ESSENTIALS THE TEMPLATE LEAVES BLANK (1.8.17) ----
#
# Four things every upload needs that `cap add ios` does not provide, each of
# which was a hand step in APP-STORE-WALKTHROUGH.md and so could be missed:
#   - the app icon. The template's AppIcon-512@2x.png is Capacitor's
#     placeholder; AppIcon-1024.png is ours (1024 x 1024, no alpha, as Apple
#     requires). The first 1.2.4 upload went out with the placeholder.
#   - the launch screen. The template's Splash images are white, which flashed
#     before the dark first paint. Splash-2732.png is the night ground with the
#     icon in the middle, the same look as the Android splash.
#   - ITSAppUsesNonExemptEncryption = NO. The app uses no encryption of its own
#     (the only network traffic is AdMob over the system's HTTPS), so this
#     answers the export question once instead of on every upload.
#   - the version. MARKETING_VERSION comes from the root package.json, so the
#     App Store version always matches the game's own. The BUILD number is
#     still set by hand: it has to be one higher than the last build in App
#     Store Connect, which this folder cannot know.
node -e '
  const fs = require("fs")
  const app = "ios/App/App"
  const icon = app + "/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
  if (fs.existsSync(icon)) { fs.copyFileSync("AppIcon-1024.png", icon); console.log("    app icon installed (1024, opaque)") }
  else console.log("!! no AppIcon.appiconset/AppIcon-512@2x.png - put AppIcon-1024.png in the asset catalogue by hand")
  const splash = app + "/Assets.xcassets/Splash.imageset"
  if (fs.existsSync(splash)) {
    for (const f of fs.readdirSync(splash).filter(f => f.endsWith(".png"))) fs.copyFileSync("Splash-2732.png", splash + "/" + f)
    console.log("    launch screen is the dark splash")
  }
  const pl = app + "/Info.plist"
  let p = fs.readFileSync(pl, "utf8")
  if (!p.includes("ITSAppUsesNonExemptEncryption")) {
    const i = p.lastIndexOf("</dict>")
    p = p.slice(0, i) + "\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>\n" + p.slice(i)
    fs.writeFileSync(pl, p)
  }
  console.log("    export compliance: ITSAppUsesNonExemptEncryption = NO")
  // THE SIX LANGUAGES, DECLARED. The strings live in the web bundle, so there
  // are no .lproj folders for Apple to read, and the App Store listed English
  // only. Keep in step with LANGS in src/game/i18n.ts. Rewritten on every run.
  p = fs.readFileSync(pl, "utf8")
  const locs = "<key>CFBundleLocalizations</key>\n\t<array>\n" + ["en", "fr", "es", "it", "ja", "af"].map(l => "\t\t<string>" + l + "</string>\n").join("") + "\t</array>"
  const had = /<key>CFBundleLocalizations<\/key>\s*<array>[\s\S]*?<\/array>/
  if (had.test(p)) p = p.replace(had, locs)
  else {
    const j = p.lastIndexOf("</dict>")
    p = p.slice(0, j) + "\t" + locs + "\n" + p.slice(j)
  }
  fs.writeFileSync(pl, p)
  console.log("    languages declared: en, fr, es, it, ja, af")
  // iPhone is portrait only (1.9.21). A player turned his phone sideways and
  // found every menu "very zoomed in": the phone layout is built for
  // portrait, and the owner has ruled the game stays portrait on phones.
  // Android has been portrait since its first build (MainActivity in
  // android/scaffold.sh). Only the iPhone key changes: the ~ipad key keeps all
  // four, which Apple requires for iPad multitasking, and tablet mode has a
  // landscape layout. Rewritten on every run, so a regenerated plist is
  // patched again.
  p = fs.readFileSync(pl, "utf8")
  const phoneKey = /(<key>UISupportedInterfaceOrientations<\/key>\s*<array>)[\s\S]*?(<\/array>)/
  if (phoneKey.test(p)) {
    p = p.replace(phoneKey, "$1\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t$2")
    fs.writeFileSync(pl, p)
    console.log("    iPhone portrait only (iPad keeps all four)")
  } else console.log("!! no UISupportedInterfaceOrientations in Info.plist - set iPhone to Portrait in Xcode > General > Deployment Info")
  const ver = require("../../package.json").version
  const pbx = "ios/App/App.xcodeproj/project.pbxproj"
  fs.writeFileSync(pbx, fs.readFileSync(pbx, "utf8").replace(/MARKETING_VERSION = [^;]+;/g, "MARKETING_VERSION = " + ver + ";"))
  console.log("    version " + ver + " (set the build number in Xcode: one higher than the last upload)")
  // cap add ios writes appId into the project once and cap sync never
  // revisits it, so a project made before the 1.9.5 bundle id still carries
  // the old one. Keep the project on the config.
  const id = JSON.parse(fs.readFileSync("capacitor.config.json", "utf8")).appId
  fs.writeFileSync(pbx, fs.readFileSync(pbx, "utf8").replace(/PRODUCT_BUNDLE_IDENTIFIER = [^;\n]+;/g, "PRODUCT_BUNDLE_IDENTIFIER = " + id + ";"))
  console.log("    bundle identity " + id)
'

BUNDLE=$(grep -m1 'PRODUCT_BUNDLE_IDENTIFIER' ios/App/App.xcodeproj/project.pbxproj | tr -d '\t ;' | cut -d= -f2)
echo
echo "the shell is built. bundle identity: $BUNDLE"
echo
echo "ON A MAC, from this folder:"
echo "  npx cap open ios"
echo
echo "then, in Xcode, two things (README.md section 5 has the detail):"
echo "  1. Signing & Capabilities > Team, and check the bundle id above"
echo "  2. Product > Scheme > Edit Scheme > Run > Options >"
echo "     StoreKit Configuration = Products.storekit  (to test purchases)"
echo
echo "there is NO In-App Purchase capability to add, whatever older notes say:"
echo "it is on by default for an explicit App ID and the picker does not list"
echo "it. If the capability list looks short and ends in \"N Capabilities"
echo "Unavailable\", that is an unset Team, not a missing entitlement."
echo
echo "the file drag and the bridging-header setting are NO LONGER manual steps:"
echo "install-billing.mjs put both into the project above. If the shop is still"
echo "missing on device, open About & legal in the game - it now says which"
echo "bridges the shell actually brought."
