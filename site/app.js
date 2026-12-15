const $ = (s) => document.querySelector(s);
const esc = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icon = (name) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const external = 'target="_blank" rel="noopener noreferrer"';
const dialog = $("dialog");
const show = (html) => {
  $("#inside").innerHTML = html;
  dialog.showModal();
  dialog.scrollTop = 0;
};
$("#close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  const r = dialog.getBoundingClientRect();
  if (
    e.target === dialog &&
    (e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom)
  )
    dialog.close();
};
function theme(night) {
  document.documentElement.classList.toggle("night", night);
  $("#theme").setAttribute(
    "aria-label",
    night ? "Switch to day mode" : "Switch to night mode",
  );
  $("#theme").innerHTML =
    `<svg viewBox="0 0 24 24">${night ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>' : '<path d="M20 14a9 9 0 0 1-10-10A9 9 0 1 0 20 14Z"/>'}</svg>`;
}
theme(localStorage.theme === "night");
$("#theme").onclick = () => {
  const night = !document.documentElement.classList.contains("night");
  theme(night);
  localStorage.theme = night ? "night" : "day";
};
let timer,
  pets = 0;
$("#cat").onclick = () => {
  clearTimeout(timer);
  $("#meow").textContent = [
    "+1 pet ♡",
    "Purrr…",
    "≧ ω ≦",
    'git commit -m "meow"',
  ][pets++ % 4];
  timer = setTimeout(() => ($("#meow").textContent = ""), 1800);
};
function active() {
  const current =
    $("#steam").getBoundingClientRect().top <= 145
      ? "steam"
      : $("#projects").getBoundingClientRect().top <= 145
        ? "projects"
        : "home";
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("current", a.hash === "#" + current));
}
addEventListener("scroll", active, { passive: true });
active();
const projects = [
  [
    "Mouse Friends",
    "mouse",
    "mouse-friends",
    ["Rust", "KDE Plasma"],
    "Tiny pets that orbit your cursor or curl up when you stop moving.",
    "I wanted a desktop companion that felt alive without getting in the way. On KDE Wayland, I gave the cursor a little orbit of friends, places to rest, and a set of surprisingly convincing spider legs.",
  ],
  [
    "Ruby Notes",
    "ruby",
    "rubyai-performance-notes",
    ["Rust", "Linux"],
    "A native Markdown notebook with linked notes, a graph, and a canvas.",
    "I wanted the speed of a plain-text editor and room to lay ideas out visually. Ruby Notes keeps Markdown files local and adds a graph, a freeform canvas, nine themes, and a CLI.",
  ],
  [
    "Wordwheel",
    "wheel",
    "wordwheel",
    ["JavaScript", "Web"],
    "An EPUB reader that spins a book past you one word at a time.",
    "What if the page moved instead of your eyes? I built a rotating wheel that keeps neighboring words in sight. Drop in an EPUB, set a pace, and pick up where you left off with a local profile.",
  ],
  [
    "Freehand Hyperneuralese",
    "globe",
    "freehand-hyperneuralese",
    ["Python", "Bash"],
    "A terminal launcher with an animated dot-art globe.",
    "I built a separate command for launching Freehand with compact instructions and local verification tools. The spinning dot-art globe makes starting a session feel like booting up an old console.",
  ],
  [
    "RubyAI Synchrony",
    "sync",
    "rubyai-synchrony",
    ["Rust", "Markdown"],
    "A local writing workspace with an inbox for human review.",
    "I wanted a space where an AI could propose edits without taking over the notebook. A review inbox gives the person writing a chance to check changes before accepting them.",
  ],
];
function renderProjects(expanded) {
  $(".projects").innerHTML = projects
    .slice(0, expanded ? 5 : 3)
    .map(
      ([name, img, slug, tags, summary], i) =>
        `<button class="card" data-project="${i}"><img src="art/${img}.png" alt=""><div class="info">${icon("out")}<h3>${name}</h3><p>${summary}</p>${tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div></button>`,
    )
    .join("");
  $("#more").innerHTML = expanded
    ? "Show less <span>↑</span>"
    : "View all 5 <span>→</span>";
  $("#more").setAttribute("aria-expanded", String(expanded));
}
renderProjects(false);
$("#more").onclick = () =>
  renderProjects($("#more").getAttribute("aria-expanded") !== "true");
$(".projects").onclick = (e) => {
  const card = e.target.closest("button");
  if (!card) return;
  const [name, img, slug, , , detail] = projects[card.dataset.project];
  show(
    `<img src="art/${img}.png" alt=""><div class="detail"><h2 id="title">${name}</h2><p>${detail}</p><div class="links"><a class="btn blue" ${external} href="https://theabsoluteinterface.github.io/${slug}/">Visit website ${icon("out")}</a><a class="btn" ${external} href="https://github.com/TheAbsoluteInterface/${slug}">${icon("gh")} Source</a></div></div>`,
  );
};
let games = [],
  reviews = {},
  editable = false,
  limit = 12;
const num = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const hours = (g) =>
  !g.minutes
    ? "0 h"
    : g.minutes < 60
      ? `${g.minutes} min`
      : `${num(g.minutes / 60)} h`;
const cover = (g) =>
  g.art
    ? `<img class="cover" src="covers/${g.id}.webp" loading="lazy" alt="">`
    : `<div class="missing">${icon("pad")}</div>`;
const stars = (g) => reviews[g.id]?.stars || 0;
const alphabet = (a, b) => a.name.localeCompare(b.name);
function render() {
  const query = $("#search").value.trim().toLowerCase(),
    filter = $("#filter").value;
  const found = games.filter(
    (g) =>
      g.name.toLowerCase().includes(query) &&
      (filter === "all" ||
        filter === g.kind ||
        (filter === "review" && reviews[g.id]) ||
        (filter === "unplayed" && !g.minutes)),
  );
  const order = $("#sort").value;
  found.sort(
    order === "az"
      ? alphabet
      : (a, b) =>
          (order === "stars" && stars(b) - stars(a)) ||
          b.minutes - a.minutes ||
          alphabet(a, b),
  );
  $(".games").innerHTML = found
    .slice(0, limit)
    .map(
      (g) =>
        `<button class="card" data-game="${g.id}">${cover(g)}<span class="info"><b>${esc(g.name)}</b>${hours(g)}${g.kind === "game" ? "" : ` · ${esc(g.kind)}`}</span><small>${reviews[g.id] ? "★".repeat(stars(g)) + " Read review" : editable ? "Write review +" : "Details →"}</small></button>`,
    )
    .join("");
  $("#count").textContent = found.length
    ? `${Math.min(limit, found.length)} of ${found.length} titles`
    : games.length
      ? "No matches. Try another title or filter."
      : "No Steam data imported yet.";
  $("#next").hidden = limit >= found.length;
}
for (const s of ["#search", "#sort", "#filter"])
  $(s).oninput = () => {
    limit = 12;
    render();
  };
$("#next").onclick = () => {
  limit += 24;
  render();
};
function openGame(g, writing = false) {
  const review = reviews[g.id];
  const editor = editable && (!review || writing);
  const runtime = `${Math.floor(g.minutes / 60)} h ${g.minutes % 60} min`;
  show(`${cover(g)}<div class="detail"><h2 id="title">${esc(g.name)}</h2><p>${runtime} played · <a href="https://store.steampowered.com/app/${g.id}/" ${external}>Steam ↗</a></p>
  ${
    editor
      ? `<form><label>Rating <select id="rating">${Array.from({ length: 6 }, (_, n) => `<option value="${n}" ${stars(g) === n ? "selected" : ""}>${"★".repeat(n) || "Not rated"}</option>`).join("")}</select></label>
  <label for="review">My review</label><textarea id="review" maxlength="6000" required placeholder="What kept me playing? What’s the one moment I still remember?">${esc(review?.text || "")}</textarea>
  <div class="links"><button class="btn blue" type="submit">Save review</button>${review ? '<button class="text" type="button" id="delete">Delete</button>' : ""}</div><small role="status" id="message">Saved on this computer only.</small></form>`
      : `<div class="note">${review ? `${"★".repeat(stars(g))}${stars(g) ? "\n" : ""}${esc(review.text)}` : "No review yet."}</div>${editable ? '<button class="btn" id="edit">Edit review</button>' : ""}`
  }</div>`);
  if ($("#edit")) $("#edit").onclick = () => openGame(g, true);
  if (!editor) return;
  async function save(remove) {
    const text = $("#review").value.trim();
    if (!remove && !text) {
      $("#message").textContent = "Write something before saving.";
      return;
    }
    try {
      const resp = await fetch("reviews.json", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: g.id,
          text,
          stars: Number($("#rating").value),
          remove,
        }),
      });
      if (!resp.ok) throw Error();
      reviews = await resp.json();
      render();
      if (remove) dialog.close();
      else openGame(g);
    } catch {
      $("#message").textContent =
        "Could not save. Check that the local editor is running.";
    }
  }
  $("form").onsubmit = (e) => {
    e.preventDefault();
    save(false);
  };
  if ($("#delete"))
    $("#delete").onclick = () => {
      if (confirm("Delete this review?")) save(true);
    };
}
$(".games").onclick = (e) => {
  const card = e.target.closest("button");
  if (card) openGame(games.find((g) => g.id === Number(card.dataset.game)));
};
async function get(name, fallback) {
  const response = await fetch(`${name}.json`);
  return response.ok ? response.json() : fallback;
}
(async () => {
  try {
    [games, reviews, editable] = await Promise.all([
      get("library", []),
      get("reviews", {}),
      get("editor", false),
    ]);
    $("#stats").textContent =
      `${games.length} titles · ${num(Math.round(games.reduce((s, g) => s + g.minutes, 0) / 60))} hours`;
    render();
  } catch {
    $("#count").textContent =
      "Could not load the library. Start the local server and reload.";
  }
})();
$(".badge").onclick = async () => {
  const email = await get("contact", "");
  show(`<div class="detail"><h2 id="title">Work with me</h2>
  <p>I’m G, the person behind TheAbsoluteInterface. I’m interested in building web interfaces, native Linux apps, and tools for developers. I like the details that make an app feel alive without slowing it down.</p>
  <div>${["Rust", "JavaScript", "Python", "Linux"].map((t) => `<span class="tag">${t}</span>`).join("")}</div>
  <a class="btn blue" id="emailLink" ${email ? "" : "hidden"} href="mailto:${encodeURIComponent(email).replace("%40", "@")}">${esc(email)}</a>
  <div class="links"><a href="https://github.com/TheAbsoluteInterface" class="btn" ${external}>${icon("gh")} GitHub ${icon("out")}</a><button id="work" class="text">View projects ↓</button></div>
  ${editable ? `<details><summary>Set contact email</summary><form id="contactForm"><label for="email">Email to show on this profile</label><input type="email" id="email" maxlength="254" value="${esc(email)}"><button class="btn blue">Save contact</button><small role="status" id="message">Local only. Leave blank to remove.</small></form></details>` : ""}</div>`);
  $("#work").onclick = () => {
    dialog.close();
    location.hash = "projects";
  };
  if (editable)
    $("#contactForm").onsubmit = async (e) => {
      e.preventDefault();
      const value = $("#email").value.trim();
      try {
        const res = await fetch("contact.json", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(value),
        });
        if (!res.ok) throw Error();
        $("#emailLink").hidden = !value;
        $("#emailLink").textContent = value;
        $("#emailLink").href =
          "mailto:" + encodeURIComponent(value).replace("%40", "@");
        $("#message").textContent = value
          ? "Contact saved locally."
          : "Email removed.";
      } catch {
        $("#message").textContent =
          "Could not save. Check the address and the local server.";
      }
    };
};
