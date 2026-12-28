// Sign-up: one question per screen. Your birthday stays on this device.
const ELSEWHERE = "Somewhere else";
const $ = id => document.getElementById(id);
const flat = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[øłæœß]/g, c => ({ ø: "o", ł: "l", æ: "ae", œ: "oe", ß: "ss" })[c]).replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim(); // so "merib" finds "Méribel"
const plain = s => flat(s).replace(/\b(saint|sankt)\b/g, "st").replace(/\bmount\b/g, "mt").replace(/([aou])e/g, "$1"); // so "sankt anton" finds "St. Anton" and "kitzbuehel" finds "Kitzbühel"
const now = new Date();
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, "0")).join("-");

let profile = {};
try { profile = JSON.parse(localStorage.getItem("chairmates-profile")) || {}; } catch {}
const keep = () => { try { localStorage.setItem("chairmates-profile", JSON.stringify(profile)); } catch {} };

const level = () => document.querySelector("[name=level]:checked");
const STEPS = [
  { id: "name", read: () => $("name").value.trim(), error: "Add your name to continue." },
  { id: "username", read: () => {
    const typed = $("username").value.trim().replace(/^@/, "").toLowerCase();
    return /^[a-z0-9]{3,20}$/.test(typed) && typed;
  }, error: "Use 3 to 20 letters and numbers." },
  { id: "birthday", read: () => $("birthday").validity.valid ? $("birthday").value : "", error: "Add a real date in the past to continue." },
  { id: "mountain", read: () => {
    const typed = $("mountain").value.trim();
    return $("country").value && (inCountry.find(([n]) => plain(n) === plain(typed))?.[0] || typed);
  }, error: "Choose a country and a mountain to continue." },
  { id: "level", read: () => level()?.value, error: "Choose a level to continue." },
];
let at = 0;
// Opened from the profile to change one answer: save it and go straight back.
const editing = new URLSearchParams(location.search).has("edit") && STEPS.every(s => profile[s.id] || ["username", "birthday"].includes(s.id)); // some sign-ups lack these

function show() {
  const asked = STEPS.findIndex(s => s.id === location.hash.slice(1));
  const missing = STEPS.findIndex(s => !profile[s.id]);
  at = Math.max(0, asked);
  if (missing !== -1 && !editing) at = Math.min(at, missing); // no skipping ahead
  document.querySelectorAll("section").forEach(s => { s.hidden = s.dataset.step !== STEPS[at].id; });
  $("count").textContent = editing ? "" : `${at + 1} of ${STEPS.length}`;
  $("error").textContent = "";
  document.querySelector(".back").href = editing ? "profile.html" : at ? `#${STEPS[at - 1].id}` : "welcome.html";
  document.querySelector("[type=submit]").textContent = editing ? "Save" : at === STEPS.length - 1 ? "Done" : "Continue";
  scrollTo(0, 0);
}

// Home mountain: choose a country, then type to narrow its mountains.
// inCountry holds [name, other names] for the chosen country, read when you choose it.
let inCountry = [], listed = "";
async function readCountry() {
  const country = $("country").value;
  inCountry = [];
  listed = "";
  if (!Object.hasOwn(PLACES, country)) return;
  try {
    const answer = await fetch(`maps/places/${PLACES[country]}.json`), places = await answer.json();
    if ($("country").value !== country) return; // changed while it was loading
    inCountry = Object.entries(places).map(([name, [, , other]]) => [name, other || ""]);
    listed = country;
  } catch {} // offline: you can still type any name
  if (document.activeElement === $("mountain")) match();
}
const finder = document.querySelector(".finder");
let active = -1;
$("country").append(...[...Object.keys(PLACES), ELSEWHERE].map(n => new Option(n, n)));

function close() {
  active = -1;
  $("matches").hidden = true;
  $("mountain").setAttribute("aria-expanded", "false");
  $("mountain").removeAttribute("aria-activedescendant");
}
function choose(name) {
  $("mountain").value = name;
  $("unlisted").textContent = "";
  $("error").textContent = "";
  close();
}
function match(all) {
  const typed = all ? "" : plain($("mountain").value), begun = all ? "" : flat($("mountain").value); // begun: "sain" already finds "Saint-Lary"
  const has = s => plain(s).includes(typed) || flat(s).includes(begun);
  // Names with a word starting with what was typed come first, then any other match.
  const starts = ([n]) => ` ${plain(n)}`.includes(` ${typed}`) || ` ${flat(n)}`.includes(` ${begun}`);
  const hits = inCountry.filter(([n, other]) => has(n) || has(other)).sort((a, b) => starts(b) - starts(a)), found = hits.slice(0, 40);
  close();
  // Honest about names we don't know: they work, but there's nothing to show for them.
  $("unlisted").textContent = begun.length > 2 && listed && !hits.length ? "Not in our list. You can still use it, but there's no map, snow or weather for it yet." : "";
  $("matches").replaceChildren(...found.map(([name, other], i) => {
    const li = document.createElement("li");
    li.id = `match-${i}`;
    li.role = "option";
    li.setAttribute("aria-selected", "false");
    li.textContent = name;
    if (typed && other && !has(name)) { const also = document.createElement("small"); also.textContent = other; li.append(also); }
    li.onmousedown = e => e.preventDefault(); // keep the field focused until the tap lands
    li.onclick = () => choose(name);
    return li;
  }));
  $("matches").hidden = !found.length;
  $("mountain").setAttribute("aria-expanded", String(!!found.length));
}
function move(step) {
  const items = [...$("matches").children];
  if ($("matches").hidden || !items.length) return match();
  active = (active + step + items.length + (active < 0 && step < 0 ? 1 : 0)) % items.length;
  items.forEach((li, i) => li.setAttribute("aria-selected", String(i === active)));
  items[active].scrollIntoView({ block: "nearest" });
  $("mountain").setAttribute("aria-activedescendant", items[active].id);
}
$("mountain").oninput = () => { $("error").textContent = ""; match(); };
$("mountain").onfocus = () => { match(inCountry.some(([n]) => n === $("mountain").value)); finder.scrollIntoView({ block: "start" }); };
$("mountain").onblur = close;
$("mountain").onkeydown = e => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); move(e.key === "ArrowDown" ? 1 : -1); }
  else if (e.key === "Escape") close();
  else if (e.key === "Enter" && active >= 0) { e.preventDefault(); choose($("matches").children[active].firstChild.textContent); }
};
$("country").onchange = () => {
  readCountry();
  $("mountain").value = $("unlisted").textContent = "";
  $("error").textContent = "";
  finder.hidden = !$("country").value;
  if (!finder.hidden) $("mountain").focus();
};

$("birthday").max = today;
for (const id of ["name", "username", "birthday"]) $(id).value = profile[id] || "";
if (profile.mountain) {
  $("mountain").value = profile.mountain;
  $("country").value = profile.country || "";
  finder.hidden = !$("country").value;
  readCountry();
}
const chosen = document.querySelector(`[name=level][value="${["beginner", "intermediate", "advanced"].includes(profile.level) ? profile.level : ""}"]`);
if (chosen) chosen.checked = true;

document.querySelector("form").onsubmit = async e => {
  e.preventDefault();
  const step = STEPS[at], answer = step.read(), button = document.querySelector("[type=submit]");
  if (button.disabled) return;
  if (!answer) { $("error").textContent = step.error; return; }
  if (step.id === "username" && answer !== profile.username) {
    $("error").textContent = "";
    button.disabled = true;
    try { await claimUsername({ ...profile, username: answer }); }
    catch (problem) { $("error").textContent = explain(problem); return; }
    finally { button.disabled = false; }
  }
  profile[step.id] = answer;
  if (step.id === "mountain") profile.country = $("country").value;
  keep();
  if (editing) return location.replace("profile.html");
  if (at < STEPS.length - 1) {
    location.hash = STEPS[at + 1].id;
    return;
  }
  try { localStorage.setItem("chairmates-welcomed", "1"); } catch {}
  location.href = "index.html";
};
addEventListener("hashchange", () => {
  show();
  $({ level: "level-title", mountain: "country" }[STEPS[at].id] || STEPS[at].id).focus();
});
show();
