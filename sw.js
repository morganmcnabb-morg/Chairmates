// Lets the app open without signal. Always tries the network first, so an update is never hidden by an old copy.
// Only this app's own files are kept: never the database, maps from other sites, or the local preview's private files.
const SHELL = "chairmates-shell-1";
const FIRST = ["index.html", "mountain.html", "group.html", "chat.html", "feed.html", "profile.html", "style.css", "chat.css", "data.js", "shared.js", "app.js", "cloud.js", "lift.js", "sources.js", "terrain.js", "tilt.js", "resort.js", "where.js", "day.js", "days.js", "photo.js", "talk.js",
  "runs.js", "conditions.js", "home.js", "live.js", "meet.js", "mates.js", "group.js", "chat.js", "feed.js", "profile.js", "lib/supabase.js", "lib/leaflet.js", "lib/leaflet.css", "icon/logo.svg", "icon/icon.svg"];
const root = new URL(self.registration.scope);
const plain = url => { const u = new URL(url); u.search = u.hash = ""; if (u.pathname.endsWith("/")) u.pathname += "index.html"; return u.href; };
const ours = url => url.origin === root.origin && url.pathname.startsWith(root.pathname) && !url.pathname.startsWith(`${root.pathname}preview/`);

self.addEventListener("install", e => e.waitUntil((async () => {
  const cache = await caches.open(SHELL);
  await Promise.allSettled(FIRST.map(async f => { const r = await fetch(new URL(f, root), { cache: "no-cache" }); if (r.ok) await cache.put(plain(r.url), r); }));
  await self.skipWaiting();
})()));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith("chairmates-shell-") && name !== SHELL) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const { request } = e;
  if (request.method !== "GET" || !ours(new URL(request.url))) return;
  e.respondWith((async () => {
    const kept = async () => (await caches.open(SHELL)).match(plain(request.url));
    // One bar of signal can hang for a long time, so a saved copy steps in after 4 seconds.
    const fromNetwork = fetch(request).then(async answer => {
      if (answer.status === 200 && answer.type === "basic" && !answer.redirected) { const copy = answer.clone(); e.waitUntil(caches.open(SHELL).then(c => c.put(plain(request.url), copy)).catch(() => {})); }
      return answer;
    });
    const slow = new Promise(done => setTimeout(done, 4000)).then(kept).then(copy => copy || fromNetwork);
    try { return await Promise.race([fromNetwork, slow]); }
    catch (problem) { const copy = await kept(); if (copy) return copy; throw problem; }
  })());
});
