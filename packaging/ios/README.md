# Packaging for the App Store

Apple has no PWA route: the App Store takes a binary, so the game needs a
wrapper - a native shell whose whole job is to display the same web build
full-screen and to own the two things a web page cannot do on iOS, which are
StoreKit and the file system.

Nothing in this folder builds on its own. It is the shape of the project, the
bridge that has to be written on the native side, and the two review problems
worth knowing about before starting.

**If you are actually doing a submission rather than reading about one, start
with `APP-STORE-WALKTHROUGH.md` beside this file.** It is the same ground in the
order you have to do it in, from an empty Apple account to a submitted build.
This file is the reference it points back to.

---

## The two review problems

**1. Guideline 4.2, minimum functionality.** "A repackaged website" is a
standard rejection, and a WKWebView pointing at a URL is exactly what it looks
like. The case here is winnable and worth making in the review notes:

* the app is a complete offline game - no connection needed after install, no
  server, nothing loaded remotely at runtime;
* it holds twenty-plus seasons of state on the device;
* it is not a wrapper around a website that exists to be a website: the same
  code happens to also run in a browser.

**Ship the web assets in the bundle rather than loading a URL.** A wrapper that
loads `https://…` is a browser; a wrapper that loads `dist/index.html` off disk
is an app that happens to be built with web technology, works on a plane, and
does not need App Transport Security exceptions. This also removes any question
about the app changing after review.

**2. Guideline 5.2, intellectual property.** The player names are real and
unlicensed (see `docs/release-readiness.md`). Apple's review is the stricter of
the two stores on this. The mitigations in the game - the unofficial statement
on the title screen, in About & legal and in the privacy policy, no official
imagery, a contact address for removal requests - should be repeated in the
review notes, and `docs/store-listing.md` has that text ready.

---

## Building it

The toolchain is **pinned in this folder's own `package.json`** - Capacitor
8.5.3, deliberately a separate npm project from the game. The web app must
never gain a Capacitor dependency: `scripts/netprobe.ts` fails the suite on
anything in the bundle that could make a network call, and the shipped game
stays a pure offline PWA. `src/game/storekit.ts` reads `globalThis.Capacitor`
and imports nothing, which is what lets the two live apart.

```sh
cd packaging/ios
npm install        # the pinned toolchain
./scaffold.sh      # build the game, add the platform, install the plugin
```

**CocoaPods is NOT required.** Capacitor 8 resolves iOS dependencies through
Swift Package Manager whenever every plugin ships a `Package.swift`, which is
true of this project - a real run on a Mac prints "All Capacitor plugins have a
Package.swift file" and writes `Package.swift`, and no `pod install` happens at
any point. Verified on a clean Mac with neither Homebrew nor CocoaPods
installed.

A previous revision of this file claimed the opposite, and `scaffold.sh` briefly
refused to run without `pod`. That guard would have blocked a perfectly good
setup on every re-run, which matters because this script is meant to be re-run
after every change to the game. The check that remains fires only if a Podfile
actually exists - the one circumstance where `pod` is genuinely needed.

`scaffold.sh` was verified end to end on Linux: it builds `dist/`, generates
the Xcode project, bundles the game inside it, and copies the four plugin
files into the App target. Re-running it syncs instead of regenerating, so it
is safe to run after every change to the game. The generated `ios/` tree is
gitignored - it is build output, and it carries a copy of `dist/` inside it.

**The bundle identity is `com.fwdsbcks.phaserugbymanager`** (since 1.9.5),
set in the generated project's `PRODUCT_BUNDLE_IDENTIFIER` by `scaffold.sh`.
It is not the Android package, `com.phaserugbymanager.app`: that id belongs
to the owner's personal developer account, which uploaded a build under it,
and Apple never moves a bundle id with an upload behind it to another team
(App Store Connect Help, "Remove an app"). The FWDS & BCKS account ships under
its own. Once the first build is uploaded under this one, it never changes
either.

> A note on `capacitor.config.json`: it lives HERE, not at the repository
> root, and its `webDir` is `../../dist` - relative to this folder. An earlier
> version of this file told you to copy it to the repo root, which would have
> pointed `webDir` outside the repository entirely. Run the CLI from this
> folder, as `scaffold.sh` does, and the paths resolve.

## Then the Mac

Everything above runs anywhere. Everything below is Xcode, and Xcode is a Mac.

```sh
npx cap open ios
```

**Two of the four steps this section used to list are now done for you.**
`install-billing.mjs`, which `scaffold.sh` runs after every scaffold, adds
`PhaseBilling.swift`, `PhaseBilling.m` and `Products.storekit` to the App
target in `project.pbxproj` and sets the bridging-header build setting. Both
were manual, both were silent when forgotten, and forgetting either is exactly
what a shop-less build on a correct-looking shell means. Check Compile Sources
if you like - the files should already be listed.

Two things are left in Xcode before the first run, and both need a Mac:

1. **Signing & Capabilities → Team.** Pick the account the app ships under.
   An unset Team is also why a short capability list shows
   "N Capabilities Unavailable" at the bottom: Xcode cannot tell what the team
   is entitled to until it knows who the team is.
2. **Product → Scheme → Edit Scheme → Run → Options → StoreKit Configuration
   → `Products.storekit`.** This is how you test all ten purchases on the
   simulator without App Store Connect, real money or a review.

**THERE IS NO IN-APP PURCHASE CAPABILITY TO ADD, AND THIS FILE USED TO SAY
THERE WAS.** It told you to add it and warned that StoreKit returns nothing
without it. Modern Xcode does not offer it in the capability picker, because
there is nothing to pick: In-App Purchase is enabled by default on an
**explicit** App ID, which `com.fwdsbcks.phaserugbymanager` is, and there is no
`com.apple.developer.in-app-purchase` entitlement (an entitlements file that
carries one should have it removed). Wildcard App IDs are the ones it is off
for, and this app has never used one. If you go looking for that capability and
cannot find it, nothing is wrong: skip it.

And before the first archive:

* **Info.plist**: `ITSAppUsesNonExemptEncryption` = NO is now written by
  `scaffold.sh` (the app has no encryption of its own; its only network
  traffic is AdMob over the system's HTTPS). The scaffold also installs the
  app icon and the dark launch screen and sets the version from package.json.
* **Orientation**: iPhone is portrait only from 1.9.21; iPad keeps all four.
  `scaffold.sh` rewrites the iPhone `UISupportedInterfaceOrientations` key on
  every run. A player found the phone menus "very zoomed in" sideways, and the
  owner has ruled the game stays portrait on phones (Android always was). The web manifest says `"orientation": "portrait"`.
* **Icon**: `storeart/ios/icon-1024.png`, produced by `scripts/storeart.mjs`,
  opaque as Apple requires.
* **Screenshots**: `storeart/appstore/iphone63` (1206x2622, the required 6.3" slot), `storeart/appstore/iphone69` (1290x2796) and `storeart/appstore/ipad13` (2048x2732). The older `storeart/ios` set at 1290x2796 is rejected for the 6.3" slot.
* **Capabilities beyond IAP**: none. No push, no background modes, no iCloud,
  no sign-in.

---

## The purchase bridge: three files, and what each is for

`src/game/monetise.ts` defines one four-method contract - `details`, `buy`,
`owned`, `consume` - and knows nothing about any store. Android builds that
contract out of browser APIs (`src/game/playbilling.ts`); iOS gets it from a
native plugin. Nothing in the game between those two ends knows which platform
it is running on.

| File | Where it goes | What it does |
|---|---|---|
| `PhaseBilling.swift` | App target, by `install-billing.mjs` | StoreKit 2: products, purchase sheet, entitlements, finishing |
| `PhaseBilling.m` | beside it, same target | the ObjC macro that makes those four methods visible to the web view |
| `App-Bridging-Header.h` | beside it, referenced by the build setting | lets the ObjC file above see Capacitor's headers - the template does not ship one |
| `Products.storekit` | Copy Bundle Resources | the twelve products, for testing purchases with no App Store Connect |
| `src/game/storekit.ts` | already in the web build | dresses the plugin in the contract, and attaches at boot |

Capacitor 8's template uses classic project references, not Xcode 16
synchronised folders, so a file `scaffold.sh` copies onto disk is NOT a file in
the target - verified on a real Mac, where the App group listed AppDelegate,
SceneDelegate and nothing of ours. That is what `install-billing.mjs` fixes: it
writes the `PBXBuildFile`, `PBXFileReference`, group and build-phase entries
into `project.pbxproj` itself, checks the file still balances afterwards, and
is safe to run again. Doing it by hand still works; you should not have to.

**When Xcode offers to create a bridging header, DECLINE it.** This folder ships
one, and it is the reason `PhaseBilling.m` compiles: it carries the
`#import <Capacitor/Capacitor.h>` that the CAP_PLUGIN macro needs. Xcode's
offer creates an EMPTY header at a different path and points the build setting
at that instead, so you get the empty one, no import, and the build fails with
"'Capacitor/Capacitor.h' file not found" - which is precisely the failure the
shipped header exists to prevent, arriving by the route that looks most like
help. Decline, then set the build setting by hand (§5, item 2).

Nothing else in the generated project needs editing.

### How Capacitor 8 actually finds this plugin

**It does not scan the Objective-C runtime.** `CapacitorBridge.registerPlugins()`
takes five built-in plugins and then reads exactly one thing: `packageClassList`
in the bundled `capacitor.config.json`. Every class named there is resolved with
`NSClassFromString` and registered. Nothing else is ever considered.

The CLI builds that list from installed npm plugin PACKAGES. `PhaseBilling` is
four files copied into the app target rather than a package, so `cap sync`
writes `"packageClassList": []` and the plugin does not exist as far as the web
view is concerned.

Everything else can be perfect - the Swift compiles, the `CAP_PLUGIN` macro is
right, all four files are in Compile Sources - and the game still has no shop,
because the Store row is gated on a live bridge. There is no error, no log line
and nothing in Xcode to look at. `Object.keys(Capacitor.Plugins)` in Safari's
Web Inspector returns the five built-ins and nothing else.

`scaffold.sh` patches the list after every sync, because the CLI rewrites that
file each time and anything put in the SOURCE `capacitor.config.json` is
discarded. `scripts/moneyprobe.ts` asserts it still does.

### The one design decision worth reading

**A consumable is bought and deliberately left UNFINISHED** until the game
calls `consume(sku)`, which it does only after the career has actually kept
what was bought.

That is the recovery path, not a flourish. An unfinished transaction survives
a crash, a force-quit, a flat battery and a reinstall; StoreKit hands it back
through `Transaction.unfinished` on the next launch, `owned()` reports it, and
the game's existing "paid, and held" rows offer it to the career again. Finish
it at purchase and a customer interrupted between paying and receiving has
simply lost the money - the one outcome `monetise.ts` exists to prevent.

Non-consumables are finished immediately: the entitlement itself is the
permanent record.

**The seven consumables are listed in two places** - `CONSUMABLE_SKUS` in
`monetise.ts` and `consumables` in `PhaseBilling.swift` - and
`scripts/moneyprobe.ts` §14 fails if they ever disagree. It also asserts that
`PhaseBilling.m` exposes all four methods, because a method missing from that
macro is invisible to the web view however well the Swift is written. That is
the same class of bug that shipped on Android in v1.1.6 and made five products
unbuyable, so it is pinned rather than trusted.

---

## Products in App Store Connect

The same ten product ids as Play, so one catalogue serves both stores:

**A PRODUCT'S TYPE CANNOT BE CHANGED AFTER IT IS CREATED**, on either store.
Get one wrong and the only remedy is a second product id and a migration, which
is exactly the corner v1.1.14 had to build its way out of on Play. So read the
Type column before creating anything.

| Product ID | Type | Name | Price |
|---|---|---|---|
| `phase.uncapped` | Non-consumable | Remove the Wage Cap | £9.99 |
| `phase.estate` | Non-consumable | Max your team facilities | £9.99 |
| `phase.pinnacle` | Non-consumable | Become an International Coach | £4.99 |
| `phase.license` | **Consumable** | Support the game | £0.99 |
| `phase.inject.s` | Consumable | Small Cash Injection | £0.99 |
| `phase.inject.m` | Consumable | Medium Cash Injection | £1.99 |
| `phase.inject.l` | Consumable | Large Cash Injection | £3.99 |
| `phase.inject.xl` | Consumable | The Sugar Daddy | £7.99 |
| `phase.heal` | Consumable | Full Squad Recovery | £0.99 |
| `phase.ground` | Consumable | The Estate, at the next ground | £9.99 |

Two of those rows have moved since this table was first written, and both are
the kind of mistake that cannot be undone:

* **`phase.license` is a CONSUMABLE**, and this file said non-consumable until
  v1.1.14. It became repeatable in v1.1.12 (owner: "Support the game should be
  available more than once") - a tip jar that takes one coin and then greys out
  is not a tip jar. Created as a non-consumable it would sell exactly once per
  Apple ID, for ever.
* **`phase.ground` is new in v1.1.14.** The Estate became one build per CLUB
  rather than one per save, and a non-consumable is sold once, so the repeat at
  a second ground had to be its own consumable product. `phase.estate` still
  covers the first ground and is still non-consumable; the two work as a pair.

**2.0: `phase.estate` and `phase.ground` are off the shelf** (owner, 6 Dec 2026).
The Estate's ground styles are part of Pro Manager now and the game no longer
offers either product (`SELLABLE_SKUS`). Do not delete them: old buyers restore
`phase.estate`, and a stray `phase.ground` receipt is still banked and builds.
Whether to remove them from sale in App Store Connect is the owner's call.

`scripts/moneyprobe.ts` holds the same split against `PhaseBilling.swift` and
`Products.storekit`, so the code cannot drift from this table - but nothing can
check what you typed into App Store Connect.

Do **not** create `phase.supporter` (Remove all ads) until a build actually
ships ads - the store row only renders where an ad provider exists, so the
product would be sellable nowhere. `phase.editor` was removed in v1.1.3 and
must never be created.

Apple also requires, before review: a **paid applications agreement** signed
(products stay "Waiting for review"/unavailable without it), and **Restore
purchases** reachable in-app - it is the button at the foot of the Store, which
is why that page stays reachable after every purchase.

### Testing before any of that exists

`Products.storekit` in this folder is a StoreKit configuration file with all
twelve products already defined. In Xcode: **Product → Scheme → Edit Scheme →
Run → Options → StoreKit Configuration → Products.storekit**. The simulator
then sells them locally - no App Store Connect, no sandbox account, no
waiting on review - and Debug → StoreKit lets you force interrupted purchases
and Ask-to-Buy, which is exactly how to prove the held-consumable path above
actually works.

## The edition question, already answered

The paid-up-front alternative that used to be described here was decided
against on 27 Aug: `VITE_EDITION=paid` removes the whole catalogue rather than
just one purchase, and it is the one configuration no probe has ever executed.
The free edition with the twelve products is what ships on both stores.

## Adverts

The advert provider, its ids and the installer that puts them into this shell
after every `cap sync` are shared with Android and live in `packaging/shell/`
(`README.md` there). `scaffold.sh` runs `node ../shell/install-ads.mjs ios`,
which also writes `GADApplicationIdentifier`, the tracking-prompt wording and
Google's SKAdNetwork id into `Info.plist`.
