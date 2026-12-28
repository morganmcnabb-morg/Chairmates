// Photos people post. Redrawn smaller on this device first, which also strips the location phones hide in photos.
async function smaller(file) {
  const image = await createImageBitmap(file), canvas = el("canvas"), draw = canvas.getContext("2d");
  for (const [size, quality] of [[1000, .75], [800, .7], [640, .6], [480, .5], [360, .4]]) {
    const k = Math.min(1, size / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * k));
    canvas.height = Math.max(1, Math.round(image.height * k));
    draw.fillStyle = "#fff";
    draw.fillRect(0, 0, canvas.width, canvas.height);
    draw.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL("image/jpeg", quality);
    if (photo.length < 195000) return photo;
  }
  throw new Error("too big");
}
// One line to write in, one button for a photo, one to post. send({ body, photo }) returns true when it worked.
function composer({ label, placeholder, max, send, photos = true }) {
  const input = el("input", { type: "text", maxLength: max, placeholder, "aria-label": label, enterkeyhint: "send" });
  const post = el("button", {}, "Post"), said = el("p", { className: "oops", role: "alert" });
  const file = el("input", { type: "file", accept: "image/*", hidden: true }), shot = el("div", { className: "shot", hidden: true });
  const camera = el("button", { type: "button", className: "camera", "aria-label": "Add a photo" });
  camera.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5A1.5 1.5 0 0 1 4.500 7H7.500L9 4.500h6L16.500 7H19.500A1.500 1.500 0 0 1 21 8.500V18a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18Z"/><circle cx="12" cy="13" r="3.600"/></svg>';
  let photo = null;
  const hold = next => {
    photo = next;
    shot.hidden = !photo;
    const off = el("button", { type: "button", onclick: () => hold(null) }, "Remove photo");
    shot.replaceChildren(...(photo ? [el("img", { src: photo, alt: "Your photo" }), off] : []));
  };
  camera.onclick = () => file.click();
  file.onchange = async () => {
    const chosen = file.files[0];
    file.value = said.textContent = "";
    if (!chosen) return;
    try { hold(await smaller(chosen)); } catch { said.textContent = "That photo couldn't be opened. Try a JPEG or PNG."; }
  };
  const form = el("form", { className: "composer" }, input, ...(photos ? [camera, file] : []), post);
  form.onsubmit = async e => {
    e.preventDefault();
    const body = input.value.trim();
    if (post.disabled || !(body || photo)) return;
    post.disabled = true;
    if (await send({ body, photo })) { input.value = ""; hold(null); }
    post.disabled = false;
  };
  return el("div", {}, shot, form, said);
}
