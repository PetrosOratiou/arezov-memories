// Password gate: the photos are published only as AES-GCM encrypted files
// (photos.enc/, made by tools/encrypt-photos.mjs). This derives the key from
// the password, checks it, then decrypts each photo in memory and shows it.
(() => {
  const DIR = "photos.enc/";
  const STORE = "arezov-memories-key";
  const CHECK_TEXT = "arezov-memories-ok";

  const gate = document.getElementById("gate");
  const form = gate.querySelector("form");
  const input = gate.querySelector("#pw");
  const remember = gate.querySelector("#remember");
  const msg = gate.querySelector(".gate-msg");
  const button = gate.querySelector("button");

  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const say = (text) => { msg.textContent = text; };
  // the form starts hidden when a key is remembered (see the script in <head>)
  const showForm = () => document.documentElement.classList.remove("remembered");

  if (!window.crypto || !crypto.subtle) {
    showForm();
    say("This page needs a secure (https) connection to open.");
    button.disabled = true;
    return;
  }

  let manifest;
  const manifestReady = fetch(DIR + "manifest.json", { cache: "no-cache" })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((m) => { manifest = m; })
    .catch(() => {
      showForm();
      say(location.protocol === "file:"
        ? "Open this page through a web server, not as a file."
        : "Couldn't load the photos. Try refreshing.");
      button.disabled = true;
    });

  async function decrypt(key, bytes) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  }

  async function keyIsRight(key) {
    try {
      const out = await decrypt(key, b64(manifest.check));
      return new TextDecoder().decode(out) === CHECK_TEXT;
    } catch {
      return false;
    }
  }

  async function keyFromPassword(password, extractable) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: b64(manifest.salt), iterations: manifest.iterations, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, extractable, ["decrypt"]);
  }

  const importRaw = (raw) => crypto.subtle.importKey("raw", b64(raw), "AES-GCM", false, ["decrypt"]);

  async function showPhotos(key) {
    const imgs = [...document.querySelectorAll("img[data-enc]")];
    let next = 0;
    async function worker() {
      while (next < imgs.length) {
        const img = imgs[next++];
        try {
          const res = await fetch(DIR + img.dataset.enc + ".enc");
          const plain = await decrypt(key, new Uint8Array(await res.arrayBuffer()));
          // already in memory, so no lazy loading (it would stall off-screen photos)
          img.loading = "eager";
          img.src = URL.createObjectURL(new Blob([plain], { type: "image/jpeg" }));
        } catch {
          img.alt = "(this photo couldn't be opened)";
        }
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker));
    // layout (e.g. the sideways summer track) is measured again with photos in place
    dispatchEvent(new Event("resize"));
  }

  function open(key) {
    gate.classList.add("open");
    document.body.classList.remove("locked");
    setTimeout(() => gate.remove(), 900);
    showPhotos(key);
  }

  // remembered on this device?
  manifestReady.then(async () => {
    const saved = manifest && localStorage.getItem(STORE);
    if (!saved) { showForm(); return input.focus(); }
    try {
      const key = await importRaw(saved);
      if (await keyIsRight(key)) return open(key);
    } catch { /* fall through */ }
    localStorage.removeItem(STORE);
    showForm();
    input.focus();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    await manifestReady;
    if (!manifest) return;
    button.disabled = true;
    say("Opening…");
    const key = await keyFromPassword(input.value, remember.checked);
    if (!(await keyIsRight(key))) {
      button.disabled = false;
      say("That's not it. Try again ♥");
      form.classList.remove("shake"); void form.offsetWidth; form.classList.add("shake");
      input.select();
      return;
    }
    if (remember.checked) localStorage.setItem(STORE, toB64(await crypto.subtle.exportKey("raw", key)));
    say("");
    open(key);
  });
})();
