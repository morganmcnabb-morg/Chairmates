# Chairmates

A social ski app. Chairmates is a working name.

Prototype. Open `index.html` (homepage) or `feed.html` in a browser. No install needed.

- `data.js`: made-up resorts, people and ski days. Edit this to change the feed.
- `welcome.html`: shown on the first visit only. Open it directly to see it again.
- `setup.html`, `setup.js`, `places.js` (mountains by country): sign-up. Name, username, birthday, home mountain and level, one per screen. The birthday stays on this device.
- `lift.js`: draws the homepage chairlift, with your group on the chairs (sample friends until you have one).
- `home.js`: the Home tab: the chairlift and your group. While your ski day runs, the chairlift is replaced by the group's live map.
- `day.js`: records your ski day while the app is open, adds up the metres down when you stop, and saves it. The full track never leaves the device: only the totals, plus a route trimmed to the lifts and runs.
- `days.js`: ski days and routes on profiles, and the group leaderboard.
- `terrain.js`: paints the mountain like a European piste map: snow, shadows, trees, lakes, village and summit names. Heights come from Terrain Tiles (Tilezen, open data), woods and lakes from OpenStreetMap colours.
- `tilt.js`: the 3D view: the same mountain from the side, with runs, trees, names, mates and the meeting flag. Draws only when something moves, to save battery.
- `mates.js`: that map, also used on the group page.
- `mountain.html`: the Mountain tab, built by `conditions.js` and `runs.js` (the run cards you swipe).
- `meet.js`: your group's meeting point: a lift, run, restaurant (from OpenStreetMap's Overpass service) or a spot on the map. Mates with the app open get an alert. One at a time, seen only by the group, gone 30 minutes after the time.
- `conditions.js`: lifts, runs, snow, weather, map, votes and comments for your home mountain (the Mountain tab), built from `resort.js` (live data and the map), `talk.js` (votes, comments and photos on a run) and `photo.js` (shrinks a photo and strips its location).
- `where.js`: live location. Off until you share, one group only, only while your ski day runs and Chairmates is open. Keeps your latest position only, rounded to about 100 metres, gone after 15 minutes. Nothing is sent until you're at the mountain. Also tells your groups that you're riding today.
- `feed.js`: your group's shared posts, photos, likes and comments.
- `chat.html`, `chat.js`, `chat.css`: your group's chat, seen only by its members.
- `live.js`: tells an open page when something in your group changes, so it doesn't keep asking. Also keeps unsent messages on the device and sends them once there's signal. The database's announcements never contain messages, places or names.
- `sw.js`: keeps a copy of the app's own files so it can open without signal. Not yet tried on a phone.
- Data sources: Lifts and snow come from LiftRadar (free with credit, CC BY 4.0, updated about three times a day), weather from Open-Meteo (free for non-commercial use only). Our server reads each resort at most once an hour and shares the answer with everyone. If it can't answer, the phone asks the sources itself.
- `sources.js`: finds a mountain's map and live report from its name and country. 1,035 names have a live report, all in Europe.
- `maps/`: 4,145 resort maps in 70 countries, from OpenSkiData / OpenSkiMap.org and OpenStreetMap (ODbL, credit required, see `maps/README.md`). Verbier and St. Anton were drawn by hand.
- `tools/`: `maps.py` rebuilds the maps. `names.py` checks that two scripts on one page don't use the same name, which leaves the page blank: run it before every push.
- `server/`: the shared copy of each resort's lifts and weather, as set up in Supabase. After rebuilding the maps, push, then run `load-resorts.sql`.
- `profile.html`, `profile.js`: your profile (with a photo, shrunk to 256 px and seen only by your groups), or a friend's with `?who=Noor`. A mate's is `?id=`, and only opens if you share a group.
- `crew.html`: the first screen after sign-up. Create a group, or join one by pasting its link.
- `group-new.html`, `group.html`, `join.html`: real groups, stored in the database. Name one, share its link, friends join with their name.
- `cloud.js`: the Supabase database (guest sign-in, people, groups, invite links). Its key is public by design; the database rules protect the data.
- `lib/`: Leaflet 1.9.4 (map) and Supabase 2.121.0 (database), kept here so the app does not depend on another site.
- `shared.js`: the bottom bar and helpers used by every page.
- `app.js`: the sample feed, shown until you're in a real group. Turns that data into cards. Vertical is calculated from the runs, not typed in.
- `style.css`: the look.
- `preview/`: the local preview. `python3 preview/serve.py` shows the app in a phone at http://localhost:4173, and keeps your sign-up in a private file on this Mac (`~/Library/Application Support/Chairmates Preview/`) so clearing the browser doesn't lose it. For this computer only; never put it online.
- `icon/`: the app icon. `icon.svg` is the app icon (PNGs are exported from it); `logo.svg` is the logo in its square border, used on the pages; `mark.svg` is the logo without a background.

Sample feed likes stay in your own browser; group posts are in the database, seen only by the group. Votes and comments and photos on runs are in the database and seen by every signed-in skier. Accounts are guest-only (no password), and no vertical is recorded yet.

See `Ski App Plan.md` for the plan and next screens.
