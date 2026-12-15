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
    night ? "Switch to dark mode" : "Switch to light mode",
  );
  $("#theme").innerHTML =
    `<svg viewBox="0 0 24 24">${!night ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>' : '<path d="M20 14a9 9 0 0 1-10-10A9 9 0 1 0 20 14Z"/>'}</svg>`;
}
theme(localStorage.theme === "night");
$("#theme").onclick = () => {
  const night = !document.documentElement.classList.contains("night");
  theme(night);
  localStorage.theme = night ? "night" : "day";
};
$("#lamp").onclick = () => {
  const scene = $(".stage");
  scene.classList.remove("lit");
  void scene.offsetWidth;
  scene.classList.add("lit");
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
function showProjects(projects) {
  $(".projects").innerHTML = projects
    .map(({ name, image, url, tags, summary }) => {
      if (!/^https?:\/\//i.test(url)) return "";
      return `<a class="card" ${external} href="${esc(url)}"><img src="${esc(image)}" alt=""><div class="info"><h3>${esc(name)}${icon("out")}</h3><p>${esc(summary)}</p><div>${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div></div></a>`;
    })
    .join("");
}
get("projects", []).then(showProjects);
function displayEmail(email) {
  const link = $("#footerEmail");
  link.hidden = !email;
  link.textContent = email;
  link.href = "mailto:" + encodeURIComponent(email).replace("%40", "@");
}
get("contact", "").then(displayEmail);
let games = [],
  reviews = {},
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
        `<a class="card" href="game.html?id=${g.id}" data-game="${g.id}">${cover(g)}<span class="info"><b>${esc(g.name)}</b><strong class="hours">${hours(g)}</strong><span class="sub">PLAYTIME${g.kind === "game" ? "" : ` · ${esc(g.kind)}`}</span></span><small>${reviews[g.id] ? "★ ".repeat(stars(g)) + " Read review" : "Game details →"}</small></a>`,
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
$(".games").addEventListener("click", (e) => {
  if (e.target.closest("a"))
    history.replaceState(
      {
        search: $("#search").value,
        filter: $("#filter").value,
        sort: $("#sort").value,
        limit,
        top: scrollY,
      },
      "",
    );
});
if (history.state?.limit) {
  const st = history.state;
  for (const key of ["search", "filter", "sort"]) $("#" + key).value = st[key];
  limit = st.limit;
}
async function get(name, fallback) {
  const response = await fetch(`${name}.json`);
  return response.ok ? response.json() : fallback;
}
(async () => {
  try {
    [games, reviews] = await Promise.all([
      get("library", []),
      get("reviews", {}),
    ]);
    $("#stats").textContent =
      `${games.length} titles · ${num(Math.round(games.reduce((s, g) => s + g.minutes, 0) / 60))} hours`;
    render();
    if (history.state?.limit)
      requestAnimationFrame(() =>
        scrollTo({ top: history.state.top, behavior: "instant" }),
      );
  } catch {
    $("#count").textContent =
      "Could not load the library. Try refreshing the page.";
  }
})();
$(".badge").onclick = async () => {
  const email = await get("contact", "");
  show(`<div class="detail"><h2 id="title">Work with me</h2>
  <p>I’m G, the person behind TheAbsoluteInterface. I’m interested in building web interfaces, native Linux apps, and tools for developers. I like the details that make an app feel alive without slowing it down.</p>
  <div>${["Rust", "JavaScript", "Python", "Linux"].map((t) => `<span class="tag">${t}</span>`).join("")}</div>
  <a class="btn hot" id="emailLink" ${email ? "" : "hidden"} href="mailto:${encodeURIComponent(email).replace("%40", "@")}">${esc(email)}</a>
  <div class="links"><a href="https://github.com/TheAbsoluteInterface" class="btn" ${external}>${icon("gh")} GitHub ${icon("out")}</a><button id="work" class="text">View projects ↓</button></div>
  <div id="localContact"></div></div>`);
  $("#work").onclick = () => {
    dialog.close();
    location.hash = "projects";
  };
  document.dispatchEvent(new CustomEvent("contact-open", { detail: email }));
};
