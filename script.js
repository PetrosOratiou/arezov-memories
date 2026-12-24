(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- floating hearts (hero) & snow (cozy) ---------- */
  const hearts = document.querySelector(".hero-hearts");
  if (hearts && !reduced) {
    for (let i = 0; i < 18; i++) {
      const s = document.createElement("span");
      s.textContent = "♥";
      s.style.left = Math.random() * 100 + "%";
      s.style.fontSize = 10 + Math.random() * 22 + "px";
      s.style.animationDuration = 9 + Math.random() * 10 + "s";
      s.style.animationDelay = -Math.random() * 18 + "s";
      hearts.appendChild(s);
    }
  }
  const snow = document.querySelector(".snow");
  if (snow && !reduced) {
    // flakes fall the full height of the section at a steady speed, however tall it is
    const flakes = [];
    function layoutSnow() {
      const h = snow.clientHeight;
      const screens = Math.max(1, h / innerHeight);
      snow.style.setProperty("--fall", h + 20 + "px");
      while (flakes.length < Math.round(50 * screens)) {
        const s = document.createElement("span");
        const size = 2 + Math.random() * 4;
        s.style.width = s.style.height = size + "px";
        s.style.left = Math.random() * 100 + "%";
        s.style.setProperty("--dx", (Math.random() * 80 - 40) + "px");
        s.dataset.speed = 8 + Math.random() * 10; // seconds per screen height
        s.dataset.phase = Math.random();
        snow.appendChild(s);
        flakes.push(s);
      }
      for (const s of flakes) {
        const dur = s.dataset.speed * screens;
        s.style.animationDuration = dur + "s";
        s.style.animationDelay = -s.dataset.phase * dur + "s";
      }
    }
    layoutSnow();
    addEventListener("load", layoutSnow);
    addEventListener("resize", layoutSnow);
  }

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      el.classList.add("in");
      if (el.classList.contains("polaroid")) {
        setTimeout(() => el.classList.add("settled"), 1100);
      }
      if (el.classList.contains("stats")) countUp(el);
      io.unobserve(el);
    }
  }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".reveal, .polaroid").forEach((el) => io.observe(el));

  // hero items are already on screen
  requestAnimationFrame(() => document.querySelectorAll(".hero .reveal").forEach((el, i) => {
    setTimeout(() => el.classList.add("in"), 900 + i * 250);
  }));

  // intro lines: lit only while near the middle of the screen
  const lineIO = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.classList.toggle("in", e.isIntersecting);
  }, { rootMargin: "-35% 0px -35% 0px" });
  document.querySelectorAll(".intro .line").forEach((el) => lineIO.observe(el));

  function countUp(root) {
    root.querySelectorAll("[data-count]").forEach((b) => {
      const target = +b.dataset.count;
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / 1400);
        b.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* ---------- scroll-driven effects ---------- */
  const bar = document.querySelector(".progress span");
  const barHeart = document.querySelector(".progress i");
  const summer = document.querySelector(".summer");
  const track = document.querySelector(".h-track");
  const parallax = [...document.querySelectorAll("[data-speed]")];
  const dateImgs = [...document.querySelectorAll(".date-img img")];

  function sizeSummer() {
    // tall enough that vertical scroll distance == horizontal travel
    const travel = track.scrollWidth - innerWidth;
    summer.style.height = travel + innerHeight + "px";
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }

  function update() {
    ticking = false;
    const y = scrollY;
    const vh = innerHeight;
    const max = document.documentElement.scrollHeight - vh;
    const p = max > 0 ? y / max : 0;
    bar.style.width = p * 100 + "%";
    barHeart.style.left = p * 100 + "%";

    // horizontal summer track
    const top = summer.offsetTop;
    const travel = track.scrollWidth - innerWidth;
    const hp = Math.min(1, Math.max(0, (y - top) / travel));
    track.style.transform = `translate3d(${-hp * travel}px,0,0)`;

    if (reduced) return;

    for (const el of parallax) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      const offset = r.top + r.height / 2 - vh / 2;
      el.style.setProperty("--py", (offset * +el.dataset.speed).toFixed(1) + "px");
    }
    for (const img of dateImgs) {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      const prog = (r.top + r.height / 2 - vh / 2) / vh; // -1..1
      img.style.setProperty("--py", (prog * 6).toFixed(2) + "%");
    }
  }

  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { sizeSummer(); update(); });
  addEventListener("load", () => { sizeSummer(); update(); });
  sizeSummer();
  update();

  /* ---------- lightbox ---------- */
  const lb = document.querySelector(".lightbox");
  const lbImg = lb.querySelector("img");
  const lbCap = lb.querySelector(".lb-cap");
  let lastFocus = null;

  const tidy = (t) => t.replace(/\s+/g, " ").trim();

  function captionFor(fig) {
    // a figure can carry a longer story for the zoomed view
    if (fig.dataset.zoom) return tidy(fig.dataset.zoom);
    const cap = fig.querySelector("figcaption");
    if (cap) {
      // captions with a label (e.g. "pool night", "Road trip rule #1"):
      // join label and text as "label. Text"
      const label = cap.querySelector(".tag, b");
      if (!label) return tidy(cap.textContent);
      const rest = cap.cloneNode(true);
      rest.querySelector(".tag, b").remove();
      const head = tidy(label.textContent);
      const body = tidy(rest.textContent).replace(/^([^A-Za-z]*)([a-z])/, (_, pre, c) => pre + c.toUpperCase());
      return (/[.!?]$/.test(head) ? head : head + ".") + " " + body;
    }
    const row = fig.closest(".date-row");
    if (row) return tidy(row.querySelector("h3").textContent) + " — " + tidy(row.querySelector(".date-copy p").textContent);
    return "";
  }
  function openLb(fig) {
    const img = fig.querySelector("img");
    lastFocus = document.activeElement;
    lbImg.src = img.currentSrc || img.src;
    lbImg.alt = img.alt;
    lbCap.textContent = captionFor(fig);
    lb.hidden = false;
    requestAnimationFrame(() => lb.classList.add("open"));
    lb.querySelector(".lb-close").focus();
  }
  function closeLb() {
    lb.classList.remove("open");
    setTimeout(() => { lb.hidden = true; }, 300);
    if (lastFocus) lastFocus.focus();
  }
  document.querySelectorAll(".photo, .polaroid, .h-card, .tile, .date-img, .finale-photo").forEach((fig) => {
    fig.tabIndex = 0;
    fig.addEventListener("click", () => openLb(fig));
    fig.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLb(fig); } });
  });
  lb.addEventListener("click", (e) => { if (e.target !== lbImg) closeLb(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !lb.hidden) closeLb(); });

  /* ---------- battleship hits ---------- */
  const fleet = document.querySelector(".date-feature");
  const booms = fleet && fleet.querySelector(".booms");
  if (booms && !reduced) {
    const CELL = 44; // matches the grid in the section's background
    let timer = null;
    const dim = fleet.querySelector(".dim");

    function boom() {
      const cols = Math.floor(fleet.clientWidth / CELL);
      const rows = Math.floor(fleet.clientHeight / CELL);
      // any square in the card; bursts sit behind the text and photos
      const x = (Math.floor(Math.random() * cols) + 0.5) * CELL;
      const y = (Math.floor(Math.random() * rows) + 0.5) * CELL;
      const b = document.createElement("span");
      b.className = "boom";
      b.style.left = x + "px";
      b.style.top = y + "px";
      b.style.setProperty("--s", (0.6 + Math.random() * 0.4).toFixed(2));
      const rnd = (a, b) => a + Math.random() * (b - a);
      b.style.setProperty("--r", rnd(0, 360).toFixed(0) + "deg");
      // star outline: alternating long and short points, slightly uneven like a cartoon burst
      const star = (pts, inner) => {
        const out = [];
        for (let i = 0; i < pts * 2; i++) {
          const ang = (Math.PI / pts) * i;
          const rad = i % 2 ? inner : rnd(44, 50);
          out.push(`${(50 + rad * Math.sin(ang)).toFixed(1)}% ${(50 - rad * Math.cos(ang)).toFixed(1)}%`);
        }
        return `polygon(${out.join(",")})`;
      };
      const pts = 8 + Math.floor(Math.random() * 3);
      b.style.setProperty("--shape", star(pts, 24));
      b.style.setProperty("--shape-in", star(pts, 22));
      let html = "";
      for (let i = 0; i < 3; i++) // smoke, behind the burst
        html += `<span class="smoke" style="--x:${rnd(-14, 14).toFixed(0)}px;--y:${rnd(-10, 6).toFixed(0)}px;--delay:${(0.15 + i * 0.06).toFixed(2)}s"></span>`;
      html += '<span class="glow"></span><span class="fire"><span class="star"></span><span class="star inner"></span></span>';
      b.innerHTML = html;
      booms.appendChild(b);
      // darken the background at once; it eases back over a second or two
      dim.style.setProperty("--bx", x + "px");
      dim.style.setProperty("--by", y + "px");
      dim.classList.remove("hit");
      void dim.offsetWidth; // restart the animation
      dim.classList.add("hit");
      setTimeout(() => b.remove(), 1300);
    }

    function loop() {
      boom();
      if (Math.random() < 0.3) setTimeout(boom, 160); // the odd double hit
      timer = setTimeout(loop, 500 + Math.random() * 700);
    }

    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !timer) loop();
      else if (!e.isIntersecting) { clearTimeout(timer); timer = null; }
    }).observe(fleet);
  }

  /* ---------- love button ---------- */
  const btn = document.querySelector(".love-btn");
  const reply = document.querySelector(".love-reply");
  const replies = [
    "Yay! I knew it ♥",
    "Okay but I love you more.",
    "Still more. Sorry, those are the rules.",
    "You can keep tapping, I'm not losing this one.",
    "Infinity + 1. I win. ♥",
  ];
  let taps = 0;
  btn.addEventListener("click", (e) => {
    reply.textContent = replies[Math.min(taps, replies.length - 1)];
    taps++;
    const r = btn.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const n = reduced ? 6 : 28;
    const glyphs = ["♥", "♥", "♡", "❤", "✿"];
    for (let i = 0; i < n; i++) {
      const h = document.createElement("span");
      h.className = "burst";
      h.textContent = glyphs[i % glyphs.length];
      const a = Math.random() * Math.PI * 2;
      const d = 80 + Math.random() * 220;
      h.style.left = cx + "px";
      h.style.top = cy + "px";
      h.style.fontSize = 14 + Math.random() * 22 + "px";
      h.style.setProperty("--x", Math.cos(a) * d + "px");
      h.style.setProperty("--y", Math.sin(a) * d - 60 + "px");
      h.style.setProperty("--rot", (Math.random() * 120 - 60) + "deg");
      document.body.appendChild(h);
      h.addEventListener("animationend", () => h.remove());
    }
  });
})();
