# Going live

Nothing here costs extra. Spotify uses the Premium plan you already have. Do the steps in order. Keys go into the named service or the app, never into chat or the repo.

## 1. Google sign-in
1. In [Google Cloud](https://console.cloud.google.com/), make a project, fill in the consent screen as **External**, and add your own Google account as a test user.
2. Under **Credentials**, create an **OAuth client ID** of type **Web application**. Add this redirect address:
   `https://ssboxlznybwhxtpkhdfl.supabase.co/auth/v1/callback`
3. In Supabase, open **Authentication > Sign In / Providers > Google**. Switch it on and paste the client ID and secret.
4. In **Authentication > URL Configuration**, add these redirect addresses:
   - the admin app's web address, once step 3 below gives you one
   - `dev.portfolio.admin://signed-in`
5. Your Google account is already the only one on the list that may sign in.

## 2. The portfolio
Merge `feat/admin-app` into `main`. Vercel builds it as before, with no new settings.

## 3. The admin app on the web
In Vercel, add a second project from the same repo with the **Root Directory** set to `apps/admin`. Vercel's free plan is enough. If the portfolio moves away from `https://reynard-dev.vercel.app`, set `NEXT_PUBLIC_SITE_URL` to the new address in this project.

## 4. The Android app
Build it with `npm run android -w portfolio-admin`. It needs `JAVA_HOME` (Java 21) and `ANDROID_HOME`. The file is `apps/admin/android/app/build/outputs/apk/debug/app-debug.apk`. Copy it to the phone and open it to install. Then check, in this order:
- Google sign-in returns to the app
- **Settings > Notifications** sends a test reminder
- a "Did you attend?" reminder arrives on time in airplane mode with the app closed, and after a restart
- a new comment brings an alert within an hour (Android decides the exact moment)

## 5. The iPhone app
1. Install **Xcode** from the Mac App Store. It needs roughly 25 GB free with its iOS files. Open it once and let it finish installing.
2. Update the iPhone to iOS 17 or later. Connect it by cable, tap **Trust**, and switch on **Settings > Privacy & Security > Developer Mode**.
3. In Xcode, open **Settings > Accounts** and add your Apple ID. A free one works.
4. Run `npm run iphone -w portfolio-admin`. It builds the app and opens Xcode.
5. Select the **App** target, open **Signing & Capabilities**, and choose your personal team. If Xcode says the bundle identifier is taken, tell Claude, because the sign-in address must change with it.
6. Pick your iPhone at the top and press **Run**. The first time, allow the app on the phone under **Settings > General > VPN & Device Management**.

With a free Apple ID the app stops opening after 7 days. Press **Run** again to renew it; drafts already saved online are safe. Apple's paid membership ($99 a year) makes it last a year, but you don't need it: the web app also works on the iPhone and never expires. Open it in Safari and choose **Share > Add to Home Screen**. Only the notifications need the installed app.

iPhones decide themselves how often an app may check in the background, so alerts for Luma and comments can take hours. "Did you attend?" is scheduled on the phone and arrives on time.

## 6. In the app
- **Settings > Connections:** paste the personal Luma calendar link, and a free Gemini key from [Google AI Studio](https://aistudio.google.com/apikey) for the writing help
- **Settings > Connections > Spotify:** at [developer.spotify.com](https://developer.spotify.com/dashboard), create an app with your Premium account and choose **Web API**. The app shows the redirect address to add. Paste the client ID and secret, then allow access. Spotify asks for this again every 6 months, and the app warns you 2 weeks before
- **Content > Logbook:** publish the Now page draft
- Add goals, events, project pictures, logos and certificate files

## Good to know
- Supabase pauses a free project after a week without use. The portfolio then shows its last saved copy, and comments stop until the project is resumed from the Supabase dashboard.
- On the free Gemini plan, Google may use what is sent to improve its products. Only the text you ask it to tidy is sent.
