// Static game page. A visitor can read the journal, not change it.
const $ = (selector) => document.querySelector(selector);
document.documentElement.classList.toggle(
  "night",
  localStorage.theme === "night",
);
function node(tag, props) {
  return Object.assign(document.createElement(tag), props);
}
async function load(name) {
  const res = await fetch(`${name}.json`);
  if (!res.ok) throw Error();
  return res.json();
}
(async () => {
  try {
    const id = Number(new URLSearchParams(location.search).get("id"));
    const [games, all] = await Promise.all([load("library"), load("reviews")]);
    const game = games.find((g) => g.id === id);
    if (!game) {
      $("#name").textContent = "Game not found";
      $("#store").hidden = true;
      return;
    }
    document.title = game.name + " · G’s Arcade";
    $("#name").textContent = game.name;
    $("#store").href = `https://store.steampowered.com/app/${id}/`;
    $("#played").textContent =
      `${Math.floor(game.minutes / 60).toLocaleString("en-US")} h ${game.minutes % 60} min played`;
    if (game.art)
      $("#banner").append(
        node("img", { className: "cover", src: `covers/${id}.webp`, alt: "" }),
      );
    else $("#banner").hidden = true;
    const entry = all[id];
    if (!entry) {
      $("#status").textContent = "No review yet.";
      return;
    }
    $("#entry").hidden = false;
    $("#ratingView").textContent = "★".repeat(entry.stars || 0);
    for (const part of entry.blocks || [{ text: entry.text }]) {
      if (part.text) $("#story").append(node("p", { textContent: part.text }));
      if (part.image && /^media\/[a-f0-9]{64}\.webp$/.test(part.image)) {
        const f = node("figure", {});
        const a = node("a", {
          href: part.image,
          target: "_blank",
          rel: "noopener",
        });
        a.append(
          node("img", {
            className: "shot",
            src: part.image,
            alt: part.caption || "Game screenshot",
          }),
        );
        f.append(a);
        if (part.caption)
          f.append(node("figcaption", { textContent: part.caption }));
        $("#story").append(f);
      }
    }
  } catch {
    $("#status").textContent =
      "Could not load this entry. Try refreshing the page.";
  }
})();
