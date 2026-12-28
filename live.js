// Live updates for one group. The database only says that something changed; the page then fetches it.
const mostEvery = (gap, run) => {
  let last = 0, timer;
  return () => { if (!timer) timer = setTimeout(() => { timer = 0; last = Date.now(); Promise.resolve(run()).catch(() => {}); }, Math.max(0, last + gap - Date.now())); };
};
// on = { chat, unsaid, members, spots, feed }: what to refetch for each kind of change.
function listen(group, on) {
  const wake = Object.fromEntries(Object.entries(on).map(([kind, run]) => [kind, mostEvery(kind === "chat" ? 1000 : 5000, run)]));
  const all = () => document.hidden || Object.values(wake).forEach(go => go());
  let channel, turn = Promise.resolve();
  const join = async () => {
    if (channel || document.hidden || !navigator.onLine) return;
    await cloud.realtime.setAuth();
    channel = cloud.channel(`group:${group}`, { config: { private: true } });
    for (const kind of Object.keys(wake)) channel.on("broadcast", { event: kind }, wake[kind]);
    channel.subscribe(state => { if (state === "SUBSCRIBED") all(); }); // catch up on anything missed
  };
  const part = async () => { const old = channel; channel = null; if (old) await cloud.removeChannel(old); };
  const next = step => { turn = turn.then(step).catch(() => {}); };
  // A hidden page hangs up, so only people looking use a connection.
  addEventListener("visibilitychange", () => { if (document.hidden) next(part); else { next(join); all(); } });
  addEventListener("online", () => { next(part); next(join); all(); });
  addEventListener("pageshow", e => { if (e.persisted) { next(part); next(join); all(); } });
  setInterval(all, 60e3); // in case a ping gets lost
  next(join);
}

// Messages kept on this device: the latest ones for reading without signal, and any that haven't been sent yet.
const CHATS = "chairmates-chats", OUTBOX = "chairmates-outbox";
const stored = (key, empty) => { try { return JSON.parse(localStorage.getItem(key)) ?? empty; } catch { return empty; } };
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
const outbox = () => stored(OUTBOX, []);
const keptChat = g => stored(CHATS, {})[g] || { seen: 0, messages: [] };
const keepChat = (g, change) => store(CHATS, { ...stored(CHATS, {}), [g]: { ...keptChat(g), ...change } });
const changeOutbox = change => { const ok = store(OUTBOX, change(outbox())); dispatchEvent(new Event("outbox")); return ok; };

// Sends waiting messages in order, one page at a time. Each has its own id, so sending twice never shows it twice.
let retry;
async function sendWaiting() {
  clearTimeout(retry);
  const work = async () => {
    const stuck = new Set(); // groups waiting for a later try
    for (;;) {
      const next = outbox().find(m => !m.failed && !stuck.has(m.g));
      if (!next || !navigator.onLine) return;
      try {
        if (!await session()) return;
        const n = check(await cloud.rpc("send_message", { g: next.g, i: next.id, b: next.body }));
        dispatchEvent(new CustomEvent("sent", { detail: { ...next, n } }));
        changeOutbox(all => all.filter(m => m.id !== next.id));
      } catch (problem) {
        if (/not in this group/.test(problem?.message) || /^2[23]/.test(problem?.code || "")) changeOutbox(all => all.map(m => m.id === next.id ? { ...m, failed: true } : m));
        else if (/slow down/.test(problem?.message)) stuck.add(next.g);
        else return; // no signal
      }
    }
  };
  try { await (navigator.locks ? navigator.locks.request("chairmates-outbox", work) : work()); } catch {}
  if (outbox().some(m => !m.failed)) retry = setTimeout(sendWaiting, 15e3);
}
addEventListener("online", sendWaiting);
addEventListener("visibilitychange", () => document.hidden || sendWaiting());
sendWaiting();
