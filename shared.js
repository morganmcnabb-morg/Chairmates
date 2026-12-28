// Text is always set with textContent, so a comment can never run as code.
function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in node ? (node[k] = v) : node.setAttribute(k, v);
  node.append(...kids);
  return node;
}
// Your sign-up answers, saved on this device.
const me = () => { try { return JSON.parse(localStorage.getItem("chairmates-profile")) || {}; } catch { return {}; } };
const LEVELS = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };
const myGroup = () => { try { return JSON.parse(localStorage.getItem("chairmates-group")) || {}; } catch { return {}; } };
// What goes in a round circle: the photo if there is one, otherwise the initial.
const inCircle = (name, photo) => photo ? el("img", { src: photo, alt: "" }) : [...name][0].toUpperCase();
// The colour comes from the position in the list.
const face = (name, i = 0, photo) => {
  const f = el("div", { className: "face" }, inCircle(name, photo));
  f.style.background = ["#7a4b2a", "#0b6e69", "#8a3b12", "#5a3d8a", "#334455"][i % 5];
  f.setAttribute("aria-hidden", "true");
  return f;
};
const keepGroup = group => { try { group ? localStorage.setItem("chairmates-group", JSON.stringify(group)) : localStorage.removeItem("chairmates-group"); } catch {} };
const skiing = () => { try { return !!Number(sessionStorage.getItem("ski-began")); } catch { return false; } };
// Links to a friend's profile, and the round button that opens your own.
const friendLink = name => el("a", { className: "friend", href: `profile.html?who=${encodeURIComponent(name)}` }, name);
const meLink = () => {
  const a = el("a", { className: "me", href: "profile.html" }, me().name ? inCircle(me().name, me().photo) : "+");
  a.setAttribute("aria-label", me().name ? "Your profile" : "Set up your profile");
  return a;
};
// A row that opens to show more.
const fold = (title, hint, list) => el("details", {}, el("summary", {}, el("span", {}, title), el("span", { className: "hint" }, hint)), list);
const metres = n => n.toLocaleString("en-GB");

// Bottom bar used by every screen. Start only runs a timer for now: there is no GPS yet.
(() => {
  const page = document.body.dataset.page;
  if (page === "ask") return; // one-question screens have no bar
  const tab = (id, href, label) => {
    const a = el("a", { href }, label);
    if (page === id) a.setAttribute("aria-current", "page");
    return a;
  };
  const go = el("button", { type: "button", className: "go" }, "Start day");
  let began = 0;
  try { began = Number(sessionStorage.getItem("ski-began")) || 0; } catch {}
  const show = () => {
    const s = Math.floor((Date.now() - began) / 1000);
    go.textContent = began ? `Stop · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "Start day";
    go.classList.toggle("on", !!began);
  };
  go.onclick = () => {
    began = began ? 0 : Date.now();
    try { sessionStorage.setItem("ski-began", began); } catch {}
    show();
    dispatchEvent(new Event("ski-day")); // the homepage chairlift seats you
  };
  show();
  setInterval(() => began && show(), 1000);
  document.body.append(el("nav", {}, tab("home", "index.html", "Home"), tab("mountain", "mountain.html", "Mountain"), tab("feed", "feed.html", "Feed"), go));
})();

// Keeps the app's own files on the device, so it still opens without signal.
navigator.serviceWorker?.register("sw.js").catch(() => {});
