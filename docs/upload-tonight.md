# 2.0.3 upload, 27 December

Wait for the go from Claude before starting. Build from `release/2.0.3-rc`, not `main`.

## 1. Get the code (Mac, Terminal)

    cd ~/Game
    git stash
    git fetch
    git checkout release/2.0.3-rc
    git pull
    npm ci
    npm run build

## 2. iPhone

    cd ~/Game/packaging/ios
    npm install
    ./scaffold.sh
    npx cap open ios

In Xcode: App, General. Version must say 2.0.3. Build must be one higher than your last upload.
Pick "Any iOS Device". Product, Archive. Distribute App, App Store Connect, Upload.

## 3. Android

    cd ~/Game/packaging/android
    npm install
    ./scaffold.sh
    npx cap open android

Terminal must say versionCode 88. If Play already has an 88 from you, stop and tell Claude: it needs 89.
In Android Studio: Build, Generate Signed App Bundle, Android App Bundle, release.
Play Console: Testing, Internal testing, Create new release, upload `app-release.aab`, start rollout.

## 4. Test both phones (15 minutes)

Update over your installed 2.0.2. Do not delete the app first.

1. Your old save loads and the title says 2.0.3.
2. Advert never covers a button: live match, full time, and with the keyboard up.
3. Ask for a sub in open play. The bench opens, the change waits, then happens.
4. Renew several contracts at once.
5. Social feed and a player's confidence read sensibly.
6. Largest text size: match controls all visible.
7. Send a feedback report to yourself.
8. 3D match runs smoothly.

Anything wrong: screenshot it and stop.

## 5. Release to everyone

Google Play: on the internal release, Promote release, Production. Paste "What's new" from `docs/store-listing.md`.

Apple: App Store Connect, your app, + next to iOS App, 2.0.3. Paste "What's new" in each language,
choose the build, Add for Review, Submit. Apple reviews it first, so it will not be live at once.

**Apple age rating:** answer the new age rating questions (App Information, Age Rating) before you submit.
Apple asks for them with app updates, and every app needs them by 12 January 2027:
https://developer.apple.com/news/

## Privacy labels

My reading is that no change is needed for the new play time counts. They stay on the phone and only
leave if the player chooses to email the report. This is a judgement, not confirmed by Apple or Google:
https://developer.apple.com/support/app-privacy-on-the-app-store
https://support.google.com/googleplay/android-developer/answer/10787469
