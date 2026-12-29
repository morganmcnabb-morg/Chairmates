# Ski App Plan: Chairmates

Updated 2026-12-28.

## The idea
A social ski app that answers one question: **where should I ski next?** It tracks vertical, shows where friends are, and shows which runs are good right now. Not a full Slopes replacement.

## Why not just use Slopes
- Slopes feels hard to use to me.
- It already has vertical, friends on a map and skier condition reports, so those alone aren't a reason to switch.
- The best angle is quick, live run ratings that expire after a couple of hours.

## Screens
- [x] **Welcome**: first visit only. Lift logo and white name on muted blue (#2c5871), nothing else. Sign-up uses the same blue. Tap anywhere to go in
- [x] **Sign-up**: name, birthday (private), home mountain (country, then type to search), level. One per screen, saved on this device only
- [x] **Level**: "Ski this next" only suggests runs that suit it (beginner blue, intermediate blue and red, advanced any)
- [x] **Profile**: name, home mountain, level, totals, ski days. Birthday only shows in my own edit list. Friends have one too (sample data)
- [x] **Create or join a group**: first thing after sign-up. Create a group, or join my mountain crew by pasting its link. Can be skipped
- [x] **Homepage**: a chairlift with me and my group on the chairs, and a free seat to invite someone. Start day seats me. Then group and conditions; the feed stays on its own page. Mates' locations on the chairlift are still sample data
- [x] **1. Feed**: first version built with made-up data, awaiting my verdict
- [ ] **2. Record**: starts by itself when I start my day. I tap my faded seat or Start day, take my seat, and recording begins; Stop ends it and shows the day summary. Shows live vertical, run count, lift or run. Today Start only runs a timer: recording with the phone in a pocket needs the iPhone app
- [x] **Conditions**: real open lifts and runs, snow, avalanche level and weather for my home mountain, on a real map. Vote runs or the mountain up or down, and comment. Votes last 8 hours, comments 48
- [ ] **3. Rate this run**: one tap on the lift (good, icy, crowded)
- [x] **4. Live map**: on the group page. Mates' positions (and the lift they're on), tap a run for photos, conditions and votes. Tested with pretend GPS, not on a real mountain
- [x] **Group feed**: post my day with a photo, likes and comments, seen by the group. Not built: following people outside a group
- [x] **Group chat**: inside the group, members only, delete your own messages. Messages written without signal wait on the phone and send themselves once Chairmates is open with signal
- [x] **Delete my data**: in the profile. Wipes the account, everything tied to it and this device's copy
- [ ] **Buzz when a mate is close**: my phone buzzes the first time each mate gets close that day, then stays quiet about them. Only mates in my group who are sharing, never strangers. Not while I'm skiing fast. GPS first, Bluetooth later for no signal. Skiing past at speed can be missed
- [ ] **5. Day summary**: shown on stop, can be posted to the feed
- [x] **6. Location privacy**: off by default, one group only, stops with my ski day. Works only while Chairmates is open; in-pocket tracking needs the iPhone app

## Friends and groups (must-have; group link connected to a database, not online yet; contacts not started)
The problem: finding friends and adding people to groups is hard in Slopes.
- **One link for the whole group.** Drop it in a chat. No QR code for now. Joining connects you to everyone in the group.
- **Connect your contacts.** See which contacts are already on Chairmates and tap to add them. Optional, never required.
- Contacts need the iPhone app and accounts with verified phone numbers. The link can work on the web first.
- Everyone picks a unique username at sign-up. Finding people by username is not built yet.
- Joining a group never shares location by itself.

## What people dislike about Slopes (checked 2026-12-27)
Reddit blocks Claude, so this is 100 public App Store reviews from 10 countries, plus one SkiTalk thread. Small sample: 76 of the 100 were 5 stars, and only 15 were 3 stars or lower. Slopes averages 4.86 from about 89,000 US ratings.
- **Missed runs or recording stops**: 6 of the 15. The top complaint, and three are from December 2026.
- **Paywall or unclear pricing**: 5 of the 15.
- **Finding friends**: barely mentioned (one review). My own biggest problem is not yet shown to be common. Ask skiing friends.
- Meaning for Chairmates: recording has to be reliable before vertical can be the headline number.

## Decisions
- Vertical skied down is the headline number. Lift vertical is off the feed cards because it nearly matches.
- Leaderboard counts skiing only: no lifts, no way home. Routes are private until I share that day. Posting to the Feed is always my choice.
- The prototype records while it's open on screen, to settle the rules and the look. Real recording is still the iPhone app's job.
- **Phone app only** (decided 28 Dec). The web prototype is the design to follow, not a product. No web-only versions of recording, live track or the nearby buzz: they go straight into the iPhone app once Xcode is installed.
- Look: sleek and clean, lots of white space, few controls. It should not look like Slopes.
- Conditions data: LiftRadar for lifts and snow (about three times a day, Europe only), Open-Meteo for weather. Liftie was ruled out because it blocks apps. Ask LiftRadar, the resorts and Open-Meteo about terms before charging money.
- 4,145 resorts have a drawn map, from open map data. Verbier and St. Anton are hand-drawn; nine of Verbier's 28 runs are listed but not drawn. Elsewhere about 57% of reported runs match a line on the map; the rest are listed. Bormio and The Lecht match badly, and small hills have few named runs.
- A run with no live report says "Status unknown", never open or closed.
- Home shows the chairlift until I start my day, then the group's live map with the meeting plan on top.
- Locations are rough (about 100 metres), only while a day runs, only at the mountain, and only if that person chose to share. The choice is remembered for the next day until they press Stop.
- Tabs: Home (chairlift and group), Mountain (run cards, map, snow, weather) and Feed.
- One link for a whole group isn't unique: Slopes Trips does it too. The difference to aim for is quick run votes from everyone at the resort, plus the group and its meeting point.
- Votes are a thumbs up or down with no counts, from everyone at the resort. Run lists show a thumb for which way skiers lean.
- Verbier's own interactive map runs on infosnow.ch, the same source LiftRadar reads. Téléverbier's site is copyrighted, so we draw our own map instead of copying theirs. Truly live status would need an agreement with Téléverbier or infosnow.
- Comments on runs are public to all signed-in skiers. Reporting and blocking are needed before launch.
- Logo: minimal red outline gondola with two windows, grip and slanted cable, not coloured in. Chosen and locked. Feel: clean, a bit Slim Aarons. Lettering: CHAIRMATES in Libre Caslon capitals (free, open licence), spaced out, all bold, inspired by the Kulm Hotel St. Moritz sign. Red #d9331f is the brand colour.
- Working name: **Chairmates**. No App Store matches found in the US, UK or Switzerland. chairmates.com and .app are registered; .ski had no record (checked 2026-12-27).
- Ruled out: Chairlift (existing social ski app), Onpiste (Rossignol's On Piste app), Last Chair (existing ski app), Groomers (ugly second meaning).

- The local preview shows the app in a phone frame and keeps my sign-up on this Mac. Real users still lose their account if they clear the browser: sign-in by email or phone is needed before inviting friends.

## Security check (2026-12-28)
Payments left out on purpose.
- [x] One user reading or changing another's data: tried as two strangers and signed out, all refused
- [x] No secrets or `service_role` key in the code or git history
- [x] Limits enforced in the database, not only in the forms. Posts, run comments and photos have hourly limits
- [x] No paid AI calls, no environment settings to get wrong
- [x] GitHub repository stays public (decided 28 Dec). Never commit secrets or personal data. Commits show my email
- [ ] Backups: the free Supabase plan has none. Turn on (paid plan) or export regularly, and test a restore, before real users
- [ ] Error logging: the database keeps logs, but errors inside the app aren't reported anywhere
- [ ] Before going online: bot check on sign-up, email or phone sign-in, reporting and blocking

## How recording could work (researched from memory 2026-12-28, check against Apple's current documentation before building)
- **GPS**: route, speed and position on the map. Weakest in trees, gondolas and narrow valleys.
- **Barometer in the phone**: the best source for vertical. GPS height alone is too jumpy.
- **Motion sensors**: tell sitting on a lift from skiing or standing still.
- **Our lift and run shapes**: match my track to a named lift or run.
- **Background location (iPhone app)**: keeps recording with the phone in a pocket. Battery in the cold is the main risk.
- **Bluetooth or ultra-wideband**: could point to a mate close by without signal. Short range, so later, if at all.
- First iPhone build: Start day, record in my pocket, tell lifts from runs, and a real notification (locked phone too) when a mate tells the group where to meet. Notifications need Apple's paid developer membership. Test it on a real day before adding more.

## Not tested yet
- Opening the app with no signal at all (needs Safari or a real phone)
- Chat on a real phone: keyboard, and real loss of signal on a mountain
- How many people can be connected at once on the free Supabase plan (it has a cap; check before inviting lots of people)

## Open questions
- Votes follow your home mountain. How does someone visiting another resort see and add votes there?
- What does the homepage show when I'm not on a mountain?

## Biggest risks
- **Empty map:** live ratings need enough people at one resort on the same day. Start with one resort and a few friend groups.
- **Recording:** lift detection, GPS accuracy and battery life need testing on real snow.

## Still to do
- [ ] Update to macOS 27.3.1 (Xcode 27.3 needs 26.6 or later), then install Xcode
- [ ] Before launch: fetch restaurants through our own server, because the free lookup service isn't meant for lots of users
- Maps look like a European piste map, drawn from real terrain. Never copy a resort's own artwork.
- [ ] Before launch: a paid map background (OpenStreetMap's free one forbids offline use and can be blocked) and a commercial weather plan
- [ ] Show the feed to a few skiing friends and ask which number they look at
- [ ] Pick the test resort
- [ ] Check Chairmates on Google Play and trademark registers before buying a domain
- [ ] Try run ratings in a WhatsApp group for one ski day
- [ ] Before testing with friends, write down what success looks like
- [ ] Try a Slopes Trip with two friends and note what's annoying

## Sources
- [Slopes App Store reviews](https://apps.apple.com/us/app/slopes-ski-snowboard/id643351983?see-all=reviews)
- [SkiTalk: tracker discrepancy](https://www.skitalk.com/threads/ski-tracker-app-discrepancy.26491/)
- [Slopes pricing](https://getslopes.com/premium)
- [Slopes release notes](https://getslopes.com/whatsnew_ios)
- [Strava's winter update](https://www.t3.com/active/strava-winter-sport-updates-nov-2025)

## Look (27 Dec 2026)

- White pages, no cards, thin lines. Light blue only for the logo box, selected items and dividers.
- Matte finish: flat muted colours, no gradients or shine. Blue #2c5871, red #bd3b2b, ice #cfe3ec, snow #f8fbfc.
- Logo: fine red lift over white peaks and an ice-blue sky, in a rounded square. The app icon is the same.
- Feed: runs and comments stay folded until tapped.
