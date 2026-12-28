# Chairmates

A social ski app. Chairmates is a working name.

Prototype. Open `index.html` (homepage) or `feed.html` in a browser. No install needed.

- `data.js`: made-up resorts, people and ski days. Edit this to change the feed.
- `welcome.html`: shown on the first visit only. Open it directly to see it again.
- `setup.html`, `setup.js`, `places.js` (mountains by country): sign-up. Name, username, birthday, home mountain and level, one per screen. The birthday stays on this device.
- `lift.js`: draws the homepage chairlift, with your group on the chairs (sample friends until you have one).
- `home.js`: the homepage.
- `conditions.js`: lifts, runs, snow, weather, map, votes and comments for your home mountain. Lifts and snow come from LiftRadar (free with credit, CC BY 4.0, updated about three times a day), weather from Open-Meteo (free for non-commercial use only). Both are read at most once an hour.
- `sources.js`: which LiftRadar report covers each mountain (76 in Europe), and which mountains have a drawn map (St. Anton).
- `maps/`: run and lift shapes from OpenStreetMap (ODbL, credit required).
- `profile.html`, `profile.js`: your profile (with a photo, shrunk to 256 px and seen only by your groups), or a friend's with `?who=Noor`. Your own shows no ski days until recording exists.
- `crew.html`: the first screen after sign-up. Create a group, or join one by pasting its link.
- `group-new.html`, `group.html`, `join.html`: real groups, stored in the database. Name one, share its link, friends join with their name.
- `cloud.js`: the Supabase database (guest sign-in, people, groups, invite links). Its key is public by design; the database rules protect the data.
- `lib/`: Leaflet 1.9.4 (map) and Supabase 2.121.0 (database), kept here so the app does not depend on another site.
- `shared.js`: the bottom bar and helpers used by every page.
- `app.js`: the feed. Turns that data into cards. Vertical is calculated from the runs, not typed in.
- `style.css`: the look.
- `preview/`: the local preview. `python3 preview/serve.py` shows the app in a phone at http://localhost:4173, and keeps your sign-up in a private file on this Mac (`~/Library/Application Support/Chairmates Preview/`) so clearing the browser doesn't lose it. For this computer only; never put it online.
- `icon/`: the app icon. `icon.svg` is the app icon (PNGs are exported from it); `logo.svg` is the logo in its square border, used on the pages; `mark.svg` is the logo without a background.

Feed likes and comments are saved only in your own browser. Votes and comments on runs are in the database and seen by every signed-in skier. Accounts are guest-only (no password), and there is no GPS recording yet.

See `Ski App Plan.md` for the plan and next screens.
