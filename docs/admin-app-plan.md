# Portfolio admin app: agreed plan

Status: built and launched on 27 Dec 2026. The admin app's web address, the Android phone test and the account connections are left: see `docs/admin-app-launch.md`.

## Goal
Manage every portfolio section except the games from one app, on the web, on an Android phone and on an iPhone, without touching the code. The portfolio keeps its current look unless a change is listed here.

## Foundation
| Topic | Decision |
|---|---|
| Database, files, login | A new Supabase project used only for the portfolio |
| App | One shared codebase: a web app and an installable Android APK (Capacitor). No Play Store |
| Code | Same repo as the portfolio, in its own folder, with its own deployment |
| Sign-in | "Continue with Google" only. One allowed account, enforced by the database. No email or password form |
| Cost | Free. No part of this may cost Rey money: free plans only, no card, and a feature that cannot be free is left out |
| Speed | "Lighter" means fast and lag-free: no 3D, heavy textures or music in the app itself. Target: usable in about 2 seconds on a normal mobile connection |
| Look | The portfolio's palette, fonts, outlines and shadows, in light and dark |
| Offline | The phone app can read, write notes, answer reminders and add photos offline, then sync. Conflicts show both versions |

## Editing and publishing
- Work saves automatically as a private draft. It goes live only on **Publish**, one item at a time, within seconds.
- Status is Draft, Live, or Live with unpublished changes.
- Items can be hidden, reordered and restored to an earlier version. Deleted items stay in Trash for 30 days.
- Previews use the portfolio's real components, on phone and desktop sizes, in light and dark.
- Pictures are resized and compressed on upload.
- AI writing help (Gemini) is an optional button on long fields everywhere. It runs only when tapped and changes nothing until accepted.

## Two places per item
Every section with a modal is edited in two parts, **On the site** (the card) and **In the modal** (what the card opens), in the same order as the live portfolio: projects, hackathons, certificates, voyage events and goals. Fields shown in both places are one value, marked "Also changes the modal" or "Also changes the site". Projects and hackathons can have a separate modal description; until Rey writes one, it is the same as on the site. The preview follows the chosen part, and opening or closing the card in the preview switches it. Nakama and the logbook have no modal.

## Sections
**Scope:** existing sections only. Section titles, intros and visibility are editable.

- **Hero, contact, footer:** headline, intro, portraits, availability, links, wording.
- **Projects:** the poster looks as it does now, and only its logo can change (uploaded logo or a current icon). No pictures on the poster. The modal gains a gallery of up to 10 captioned pictures. Problem, action and result are separate fields. Optional social links (Instagram, Facebook or any other page) show as buttons in the modal beside the code and live links. Categories are editable.
- **Logbook:** add, edit, hide, delete and reorder pages, built by mixing blocks: heading and text, timeline, tag groups, role cards, photos, progress list, facts, quote, button. Desktop and phone share the same pages. The editor warns when a page is longer than a screen.
- **Logbook "Now" page:** stays. "Currently building" is a goal Rey picks from the unclaimed ones. Location and availability are typed by Rey. Music comes from Spotify, using Rey's existing Premium plan.
- **Hackathons and events:** every attended voyage event appears by itself, after the entries Rey wrote, newest first. Several pictures and several takeaways. A project is added under Projects first, then linked from a list.
- **Certificates:** PDF or picture upload. "View certificate" still opens a new tab.
- **Nakama:** optional **Fill from link** suggests name, title, description, skills, logo, color and a site screenshot. Everything is editable, and it can all be typed by hand. 15 pirate logos: the 9 current flags plus captain's hat, compass, sniper scope, spyglass, megaphone and crown, in the same style.
- **Goals:** finished goals get a CLAIMED stamp and move under a **Claimed** filter. Rey chooses Project, Certificate, both or neither, which creates drafts. With no goals, an empty bounty board shows.

## Voyage
- **Luma:** synced from Rey's personal iCal link. Every new event needs approval. Manual events are always possible. A sync never overwrites a field Rey edited. Cancelled events are never removed without asking.
- **Location:** visitors see only the city until the event ends, unless the full venue is turned on for that event. Online meeting links are never public. The Luma link stays hidden with the venue.
- **Islands:** assigned at random and kept. All 40 are used before one repeats. No duplicates on the current voyage, and never two alike in a row on the full one. Editable.
- **Current voyage:** the latest attended event, then the upcoming ones. The ship follows the real date.
- **Full voyage:** the same sea chart design with every published event, opened by a **Current / Full voyage** switch. It opens at the ship's position, has year shortcuts and draws only nearby islands.
- **Transition:** Coup de Burst. Launch, clouds that hold until nearby islands are ready, descent, splashdown. About 2 seconds, 7 at most, skippable, with a fade for reduced motion. The return is shorter.
- **No upcoming events:** the searching Log Pose shows, even when there is a latest attended event. That finished island is not shown on the current voyage, only on Full voyage.

## When an event ends
1. The phone asks "Did you attend?" at the end time: **Yes**, **No** or **Later**.
2. **Yes** opens a form for the summary, key takeaways and photos.
3. It always joins the voyage and Hackathons and events (Rey's decision, 29 Dec 2026). Rey can also ask for a pre-filled draft: a fuller Hackathons entry, which replaces the automatic one once published, or a certificate.
4. Preview, then publish. It replaces the previous finished event on the current voyage. The older one stays on the full voyage.
- **No** takes it off the public chart but keeps it in the app. **Later** asks again at 9 AM, then waits in Today.

## Comments
- Every comment is saved in the database and public under **See all**. Only approved ones ride the main stream. The rest are labeled "Not featured".
- Rey can remove spam and abuse, and See all shows how many were removed. Nobody can edit a visitor's words.
- Spam protection: posting limits, hidden bot check, link blocking, repeated-text check, 240 characters.
- Cheers, goal tips and raised bounties are shared for everyone. Tips follow the same approval rule.
- **Empty screen, "Before the stream":** a calm sea with a slow whirlpool and a barrel of blank notes. The first post makes the stream erupt. With comments but none approved, the sign points to See all.

## Notifications
| Type | When |
|---|---|
| Did you attend? | At the end time, scheduled on the phone, works offline |
| New or changed Luma event | After a sync |
| Comments and goal tips | Grouped |

No reminders before events. Several-day events ask once, after the last day. Manila time by default. Luma, comment and goal tip alerts that arrive after 11 PM wait until 3 PM the next day. The attendance question is never held back. Each type can be switched off. A setup screen checks the phone's permissions and sends a test reminder.

## App navigation
Today, Voyage, Add, Content, Settings. Bottom tabs on the phone, a side bar on a computer.

## Current content
- **Moves over:** projects, hackathons, certificates, Nakama, bio, experience, skills. "Now" page location and availability move as drafts.
- **Deleted at launch as mock data:** 5 sea chart events, 6 goals, 4 "Now" page plans, 8 comments.

## Build order
Work happens on a branch, never directly on `main`. Claude, Codex (6.3 Astra) and agy (`gemini-4-neon-high`, several at once when tasks are independent) work in parallel, never on the same files. Claude writes the briefs, reviews every change, runs the tests and checks it in a browser and on Android.

1. **Prove the risky parts:** a real portfolio modal previewed inside the app, an offline exact-time Android reminder, and a sample Luma feed.
2. **Designs to approve:** main app screens, Coup de Burst, the empty comments sea, the empty bounty board, the 6 new flags.
3. **Database and move:** tables, access rules, storage, content import. The portfolio reads from the database and falls back to its last published content.
4. **Editor:** sign-in, drafts, previews, publishing, history, and every section's form.
5. **Voyage:** Luma sync, attendance flow, destinations, both voyages and the transition.
6. **Nakama, AI help, comments and goals.**
7. **Android:** offline sync, notifications, APK, testing on Rey's phone.
8. **Launch:** delete mock data, full check of the portfolio, deploy after Rey's go-ahead.

## Needed from Rey, each at its step
Secrets go straight into the service or server settings, never into chat or the repo.

- Supabase: Claude has permission to create the project and schema directly
- Google: create the sign-in client and choose the allowed account
- Gemini API key (free plan). Firebase is not needed: the phone checks for Luma changes and comments itself, about every 30 minutes
- Spotify: two keys from a developer app, then one approval every 6 months
- Luma: the personal iCal link, pasted into the app
- Hosting: confirm Vercel and the portfolio's address
- An Android phone and an iPhone 11 for the final test. The iPhone needs Xcode on the Mac
- Certificate files, project pictures and logos, added in the app at any time

## Waiting on
- **Reminder test on a real phone:** postponed on 27 Dec 2026 because Rey's phone is being repaired. The test APK builds. Check that the reminder arrives on time in airplane mode with the app closed, and after a restart, before step 7 is called done.

## Designs approved
- 27 Dec 2026: the empty bounty board (`EmptyBountyBoard`) and the 6 new pirate flags (`CrewFlag`).
- 27 Dec 2026: the app screens with the two-part editor, Coup de Burst, and the empty comments screen (`BeforeTheStream`).

## Known before launch
- Phones count as low detail, so they get a painted Coup de Burst (about 2.2 s out, 1.8 s back) from pictures of the same 3D fox ship.
- `tests/escape-combat.test.ts`, "mashing and healing by turns does not carry a fight", fails (5 falls in 20). No file it covers has changed on this branch.
