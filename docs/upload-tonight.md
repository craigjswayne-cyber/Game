# 2.0.3 upload, 27 December

Wait for the go from Claude before you start. Build from `release/2.0.3-rc`, **not** `main`.
A build from `main` is missing tonight's last fixes and shows 2.0.2 on the title screen.

## If you already uploaded a build made from `main`

Do not release it. Follow the steps below with these two changes.

* **Google Play:** code 88 is used up, even if you never released it. After step 1, run:

      cd ~/Game/packaging/android
      sed -i '' 's/"versionCode": 88,/"versionCode": 89,/' version.json

  Then step 2 must say **89**. If 88 is waiting for review or already live, carry on: 89 replaces it.
* **Apple:** keep version 2.0.3 and give the new build a higher **Build** number. On the 2.0.3
  page, pick the new build. If you already pressed Submit, first remove the version from review.

## 1. Get the code (Terminal on your Mac)

Run one line at a time. If a line shows an error, stop and send it to Claude.

    cd ~/Game
    git stash
    git fetch
    git checkout release/2.0.3-rc
    git pull
    npm ci
    grep displayVersion package.json

The last line must show **2.0.3**.

## 2. Android: build and upload

    cd ~/Game/packaging/android
    npm install
    ./scaffold.sh
    npx cap open android

Near the end, Terminal must say **versionCode 88** (or 89, see above).

1. In Android Studio, wait until the bar at the bottom stops moving.
2. Build, Generate Signed App Bundle / APK, Android App Bundle, Next.
3. Choose the same key file as last time (alias `phase`). Type the password yourself. Next.
4. Choose **release**, Create.
5. Play Console, your app, Testing, Internal testing, Create new release.
6. Upload `packaging/android/android/app/release/app-release.aab`.
7. Paste "What's new" from `docs/store-listing.md`. Save, review, start rollout.

## 3. iPhone: build and upload

    cd ~/Game/packaging/ios
    npm install
    ./scaffold.sh
    npx cap open ios

1. In Xcode, click the blue **App** at the top left, then App under Targets, General.
2. Version must say **2.0.3**. Set Build one higher than the last one in App Store Connect, TestFlight.
3. Change the device at the top to **Any iOS Device (arm64)**.
4. Product, Archive.
5. Distribute App, App Store Connect, Upload. If asked about encryption, answer No.
6. Wait 5 to 30 minutes. The build then appears in TestFlight.

Always use `./scaffold.sh`. Never run `npx cap sync` on its own: the adverts disappear.

## 4. Test on your phones (15 minutes)

Install from Play internal testing (Android) and TestFlight (iPhone), over the game you already
have. **Do not delete the app first.** Export your career first (Save / Load screen) as a backup.
Adverts are real ones: do not tap them.

1. (1 min) The title screen says 2.0.3 and your old career loads.
2. (3 min) Watch a match. No advert covers a button, during play or at full time.
3. (2 min) Ask for a substitute in open play. The bench opens, the change waits, then happens.
4. (2 min) Press room, Social tab, after a competitive match. The posts make sense.
5. (2 min) Squad: renew several contracts (the button shows only if some are expiring). Open the
   keyboard and check you can still reach the buttons.
6. (1 min) Transfers: search by potential. Open a young player and look for his development target.
7. (2 min) Settings: largest text size. Check the match buttons and team names.
8. (1 min) More, Report a bug: send the feedback report to yourself. It should show play time.
9. (1 min) Close the game fully and reopen. Your career is still there.

Anything wrong: take a screenshot, stop and send it to Claude. Do not release.

## 5. Fix the Play privacy form (10 minutes, before you release)

The form lists only "Device or other IDs". Google says its advert kit also collects the IP
address, taps and app launches, and crash and performance data
(https://developers.google.com/admob/android/privacy/play-data-disclosure).
This was already true before 2.0.3.

Play Console, App content, Data safety, Manage. Tick these five:

* Location: Approximate location
* App activity: App interactions
* App info and performance: Crash logs, and Diagnostics
* Device or other IDs

For each one: collected **and** shared; not processed ephemerally; **required**; purposes
Advertising or marketing, Analytics, and Fraud prevention, security and compliance. Submit.

**Apple privacy labels: no change.** The seven types already listed in `docs/store-listing.md`
cover it. Just check App Store Connect, App Privacy matches that table.

## 6. Release to everyone

**Google Play:** Internal testing, the release, Promote release, Production. Check the notes, roll out.

**Apple:**

1. App Store Connect, your app, the **+** next to iOS App, type 2.0.3.
2. Paste "What's new" in each language from `docs/store-listing.md`.
3. Choose your build.
4. App Information, Age Rating, Edit. Apple added two questions: **Shared Location** (sharing your
   real location with others) and **Dating and Relationships**. The game has neither, so answer
   no to both. Leave your other answers. Apple asks for these with an app update, and all apps
   need them by 12 January 2027 (https://developer.apple.com/news/?id=yxkh08us).
5. Add for Review, Submit. Apple reviews it first, so it will not be live straight away.

## Afterwards

Tell Claude what each store accepted. The website's privacy page only updates once this branch
is merged into `main`.

## Why the new play time counts need no form change

The counts stay on the phone. They leave only if a player chooses to email the report. This is
our reading, not a ruling: neither page below mentions this exact case.

* Google: https://support.google.com/googleplay/android-developer/answer/10787469
* Apple: https://developer.apple.com/app-store/app-privacy-details/
