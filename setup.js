// Sign-up: one question per screen. Answers stay on this device until there are real accounts.
const PLACES = ["Verbier", "Zermatt", "St. Moritz", "Davos", "Laax", "Andermatt", "Engelberg", "Chamonix", "Val d'Isère", "Courchevel",
  "Méribel", "Val Thorens", "St. Anton", "Lech", "Kitzbühel", "Ischgl", "Cortina d'Ampezzo", "Cervinia", "Whistler", "Banff",
  "Vail", "Aspen", "Park City", "Jackson Hole", "Mammoth", "Niseko", "Hakuba", "Nozawa Onsen"];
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
  { id: "birthday", read: () => $("birthday").validity.valid ? $("birthday").value : "", error: "Add a real date in the past to continue." },
  { id: "mountain", read: () => $("mountain").value.trim(), error: "Choose a mountain to continue." },
  { id: "level", read: () => level()?.value, error: "Choose a level to continue." },
];
let at = 0;

function show() {
  const asked = STEPS.findIndex(s => s.id === location.hash.slice(1));
  const missing = STEPS.findIndex(s => !profile[s.id]);
  at = Math.max(0, asked);
  if (missing !== -1) at = Math.min(at, missing); // no skipping ahead
  document.querySelectorAll("section").forEach(s => { s.hidden = s.dataset.step !== STEPS[at].id; });
  $("count").textContent = `${at + 1} of ${STEPS.length}`;
  $("error").textContent = "";
  document.querySelector(".back").href = at ? `#${STEPS[at - 1].id}` : "welcome.html";
  document.querySelector("[type=submit]").textContent = at === STEPS.length - 1 ? "Done" : "Continue";
  scrollTo(0, 0);
}

function suggest() {
  const typed = plain($("mountain").value.trim());
  $("places").replaceChildren(...PLACES.filter(p => plain(p).includes(typed)).slice(0, 5).map(place => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = place;
    b.setAttribute("aria-pressed", String(plain(place) === typed));
    b.onclick = () => { $("mountain").value = place; suggest(); $("error").textContent = ""; };
    return b;
  }));
}

$("birthday").max = today;
for (const id of ["name", "birthday", "mountain"]) $(id).value = profile[id] || "";
const chosen = document.querySelector(`[name=level][value="${["beginner", "intermediate", "advanced"].includes(profile.level) ? profile.level : ""}"]`);
if (chosen) chosen.checked = true;
$("mountain").oninput = suggest;
suggest();

document.querySelector("form").onsubmit = e => {
  e.preventDefault();
  const step = STEPS[at], answer = step.read();
  if (!answer) { $("error").textContent = step.error; return; }
  profile[step.id] = answer;
  keep();
  if (at < STEPS.length - 1) {
    location.hash = STEPS[at + 1].id;
    return;
  }
  try { localStorage.setItem("chairmates-welcomed", "1"); } catch {}
  location.href = "index.html";
};
addEventListener("hashchange", () => {
  show();
  $(STEPS[at].id === "level" ? "level-title" : STEPS[at].id).focus();
});
show();
