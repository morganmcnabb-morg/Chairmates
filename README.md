# Chairmates

A social ski app. Chairmates is a working name.

Prototype. Open `index.html` (homepage) or `feed.html` in a browser. No install needed.

- `data.js`: made-up resorts, people and ski days. Edit this to change the feed.
- `welcome.html`: shown on the first visit only. Open it directly to see it again.
- `setup.html`, `setup.js`, `places.js` (mountains by country): sign-up. Name, username, birthday, home mountain and level, one per screen. The birthday stays on this device.
- `lift.js`: draws the homepage chairlift, with your group on the chairs (sample friends until you have one).
- `home.js`: the homepage. Ratings older than 2 hours are ignored.
- `profile.html`, `profile.js`: your profile (with a photo, shrunk to 256 px and seen only by your groups), or a friend's with `?who=Noor`. Your own shows no ski days until recording exists.
- `group-new.html`, `group.html`, `join.html`: real groups, stored in the database. Name one, share its link, friends join with their name.
- `cloud.js`: the Supabase database (guest sign-in, people, groups, invite links). Its key is public by design; the database rules protect the data.
- `shared.js`: the bottom bar and helpers used by every page.
- `app.js`: the feed. Turns that data into cards. Vertical is calculated from the runs, not typed in.
- `style.css`: the look.
- `icon/`: the app icon. `icon.svg` is the app icon (PNGs are exported from it); `logo.svg` is the logo in its square border, used on the pages; `mark.svg` is the logo without a background.

Likes and comments are saved only in your own browser. Accounts are guest-only (no password), and there is no GPS recording yet.

See `Ski App Plan.md` for the plan and next screens.
