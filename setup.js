// Sign-up: one question per screen. Your birthday stays on this device.
const ELSEWHERE = "Somewhere else";
const $ = id => document.getElementById(id);
const plain = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); // so "merib" finds "Méribel"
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
    return $("country").value && (inCountry().find(n => plain(n) === plain(typed)) || typed);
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
const inCountry = () => PLACES[$("country").value] || [];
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
  $("error").textContent = "";
  close();
}
function match(all) {
  const typed = all ? "" : plain($("mountain").value.trim());
  // Names with a word starting with what was typed come first, then any other match.
  const starts = n => plain(n).split(/[\s'-]+/).some(w => w.startsWith(typed)) || plain(n).startsWith(typed);
  const found = inCountry().filter(n => plain(n).includes(typed)).sort((a, b) => starts(b) - starts(a));
  close();
  $("matches").replaceChildren(...found.map((name, i) => {
    const li = document.createElement("li");
    li.id = `match-${i}`;
    li.role = "option";
    li.setAttribute("aria-selected", "false");
    li.textContent = name;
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
$("mountain").onfocus = () => { match(inCountry().includes($("mountain").value)); finder.scrollIntoView({ block: "start" }); };
$("mountain").onblur = close;
$("mountain").onkeydown = e => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); move(e.key === "ArrowDown" ? 1 : -1); }
  else if (e.key === "Escape") close();
  else if (e.key === "Enter" && active >= 0) { e.preventDefault(); choose($("matches").children[active].textContent); }
};
$("country").onchange = () => {
  $("mountain").value = "";
  $("error").textContent = "";
  finder.hidden = !$("country").value;
  if (!finder.hidden) $("mountain").focus();
};

$("birthday").max = today;
for (const id of ["name", "username", "birthday"]) $(id).value = profile[id] || "";
if (profile.mountain) {
  $("mountain").value = profile.mountain;
  $("country").value = profile.country || Object.keys(PLACES).find(c => PLACES[c].includes(profile.mountain)) || ELSEWHERE;
  finder.hidden = false;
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
