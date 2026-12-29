// Your group's chat. Works without signal: you can read recent messages, and new ones wait until you're back online.
(async () => {
  const group = myGroup(), page = document.getElementById("chat");
  if (!group.id) return location.replace("crew.html");
  document.title = `${group.name} chat · Chairmates`;
  const kept = keptChat(group.id);
  let messages = kept.messages, more = messages.length >= 50, ready = false, closed = false, upTo = 0; // upTo: everything up to this number has been fetched

  const list = el("ol", { className: "talks", role: "log", "aria-label": "Messages" }), note = el("p", { className: "chat-note", role: "status" });
  const older = el("button", { type: "button", className: "quiet", hidden: true }, "Show older messages");
  const scroll = el("div", { className: "chat-scroll", tabIndex: 0 }, older, list, note);
  const input = el("input", { type: "text", maxLength: 1000, placeholder: `Message ${group.name}`, "aria-label": `Message ${group.name}`, enterkeyhint: "send", autocomplete: "off" });
  const form = el("form", { className: "chat-form" }, input, el("button", {}, "Send"));
  const oops = el("p", { className: "oops", role: "alert" });
  page.append(el("div", { className: "chat-top" }, el("a", { href: "group.html", className: "chat-back", "aria-label": `Back to ${group.name}` }, "‹"), el("h1", {}, group.name), meLink()), scroll, oops, form);

  const low = () => scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 80;
  const down = () => { scroll.scrollTop = scroll.scrollHeight; };
  const clock = t => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const dayOf = t => { const d = new Date(t), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return days < 1 ? "Today" : days < 2 ? "Yesterday" : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); };
  const problem = p => { oops.textContent = /slow down/.test(p?.message) ? "That's a lot at once. Try again in a minute." : "That didn't work. Check your connection and try again."; };
  const remove = async m => {
    if (!confirm("Delete this message for everyone?")) return;
    oops.textContent = "";
    try { check(await cloud.rpc("delete_message", { i: m.id })); messages = messages.filter(x => x.id !== m.id); keep(); draw(); } catch (p) { problem(p); }
  };
  const draw = () => {
    const stay = low(), waiting = outbox().filter(m => m.g === group.id && !messages.some(x => x.id === m.id));
    let day, who;
    const rows = [];
    for (const m of [...messages, ...waiting.map(m => ({ ...m, mine: true, waiting: true }))]) {
      const d = dayOf(m.at);
      if (d !== day) { rows.push(el("li", { className: "chat-day" }, d)); day = d; who = null; }
      const name = m.mine ? "You" : m.who, li = el("li", { className: `bubble-row${m.mine ? " mine" : ""}${m.waiting ? " waiting" : ""}` });
      if (!m.mine && name !== who) li.append(el("b", {}, name));
      who = name;
      li.append(el("p", { className: "bubble" }, m.body));
      const under = el("small", {}, m.failed ? "Didn't send" : m.waiting ? (navigator.onLine ? "Sending…" : "Waiting for signal") : clock(m.at));
      if (m.waiting && !m.failed) under.className = "wait";
      if (m.waiting && (m.failed || !navigator.onLine)) under.append(el("button", { type: "button", onclick: () => changeOutbox(all => all.filter(x => x.id !== m.id)) }, "Remove"));
      else if (m.mine && !m.waiting) under.append(el("button", { type: "button", "aria-label": "Delete your message", onclick: () => remove(m) }, "Delete"));
      li.append(under);
      rows.push(li);
    }
    list.replaceChildren(...rows);
    older.hidden = !more || !navigator.onLine;
    note.textContent = closed ? "You're not in this group any more." : rows.length ? (navigator.onLine ? "" : "No signal. Showing saved messages.") : ready ? "No messages yet. Say hi." : navigator.onLine ? "Loading messages…" : "No signal. Your messages will send when you're back online.";
    if (stay) down();
  };
  const keep = () => keepChat(group.id, { messages: messages.slice(-50), ...(document.hidden ? {} : { seen: Math.max(keptChat(group.id).seen, messages.at(-1)?.n || 0) }) });
  const merge = found => { const by = new Map([...messages, ...found].map(m => [m.id, m])); messages = [...by.values()].sort((a, b) => a.n - b.n); };
  const shut = p => {
    if (!/not in this group/.test(p?.message)) return;
    closed = true; messages = []; more = false; form.hidden = true;
    const all = stored(CHATS, {}); delete all[group.id]; store(CHATS, all);
    changeOutbox(o => o.filter(m => m.g !== group.id));
    draw();
  };
  const ask = async args => { try { return check(await cloud.rpc("group_chat", { g: group.id, ...args })); } catch (p) { shut(p); throw p; } };
  // The latest page is the truth from its first message on, so deleted ones disappear.
  const latest = async () => {
    const found = await ask({});
    const from = found.length < 50 ? 0 : found[0].n, before = messages.filter(m => m.n < from);
    const joined = before.length && messages.some(m => m.id === found[0]?.id); // no gap between what's kept and this page
    messages = joined ? before : [];
    if (!joined) more = found.length === 50;
    upTo = found.at(-1)?.n || 0;
    merge(found); ready = true; keep(); draw();
  };
  const fresh = async () => {
    if (!ready) return latest();
    for (;;) {
      const found = await ask({ since: upTo });
      upTo = found.at(-1)?.n || upTo;
      merge(found); keep(); draw();
      if (found.length < 50) return;
    }
  };
  older.onclick = async () => {
    older.disabled = true;
    try {
      const found = await ask({ before: messages[0].n }), high = scroll.scrollHeight - scroll.scrollTop;
      more = found.length === 50; merge(found); draw(); scroll.scrollTop = scroll.scrollHeight - high;
    } catch (p) { problem(p); }
    older.disabled = false;
  };
  form.onsubmit = e => {
    e.preventDefault();
    const body = input.value.trim();
    if (!body) return;
    if (!changeOutbox(all => [...all, { id: crypto.randomUUID(), g: group.id, body, at: new Date().toISOString() }])) { oops.textContent = "There's no room to save that on this device."; return; }
    input.value = oops.textContent = "";
    down();
    sendWaiting();
  };
  addEventListener("sent", ({ detail: m }) => { if (m.g === group.id) { merge([{ id: m.id, n: m.n, body: m.body, at: new Date().toISOString(), mine: true }]); keep(); } });
  addEventListener("outbox", draw);
  for (const change of ["online", "offline"]) addEventListener(change, draw);
  addEventListener("storage", e => e.key === OUTBOX && draw());
  addEventListener("resize", () => down());
  draw(); down();
  if (navigator.onLine) {
    try { if (!(await session())) return location.replace("crew.html"); } catch {}
  }
  listen(group.id, { meet: meetUp(group).look, chat: fresh, unsaid: latest, members: async () => { if (closed) return; await latest(); } });
  latest().catch(() => draw());
})();
