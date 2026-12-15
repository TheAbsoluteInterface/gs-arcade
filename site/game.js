const $ = (s) => document.querySelector(s);
document.documentElement.classList.toggle(
  "night",
  localStorage.theme === "night",
);
const id = Number(new URLSearchParams(location.search).get("id"));
let review,
  editable,
  focusBlock,
  dirty = false,
  busy = false;
const blocks = $("#blocks");
const statusText = (text) => {
  $("#status").textContent = text;
};
async function get(name, fallback) {
  const res = await fetch(`${name}.json`);
  return res.ok ? res.json() : fallback;
}
function node(tag, props = {}) {
  return Object.assign(document.createElement(tag), props);
}
function fit(el) {
  el.style.height = "auto";
  el.style.height = el.scrollHeight + "px";
}
blocks.onclick = (e) => {
  if (e.target === blocks) blocks.lastChild.focus();
};
function resize() {
  blocks.querySelectorAll("textarea").forEach(fit);
}
function count() {
  const n = [...blocks.querySelectorAll("textarea")].reduce(
    (n, t) => n + (t.value.match(/\S+/g) || []).length,
    0,
  );
  $("#words").textContent = `${n.toLocaleString()} word${n === 1 ? "" : "s"}`;
}
function change() {
  dirty = true;
  count();
  statusText("Unsaved changes · Ctrl+S to save");
}
function textBlock(value = "") {
  const t = node("textarea", { value, rows: 1, placeholder: "Keep writing…" });
  t.setAttribute("aria-label", "Review text");
  t.oninput = () => {
    fit(t);
    change();
  };
  t.onfocus = () => {
    focusBlock = t;
  };
  return t;
}
function figure(part, edit) {
  const f = node("figure");
  const img = node("img", {
    className: "shot",
    src: part.image,
    alt: part.caption || "Game screenshot",
  });
  f.append(img);
  if (edit) {
    const caption = node("input", {
      placeholder: "Add a caption…",
      maxLength: 500,
      value: part.caption || "",
    });
    caption.setAttribute("aria-label", "Image caption");
    caption.oninput = change;
    const remove = node("button", { textContent: "×", title: "Remove image" });
    remove.setAttribute("aria-label", "Remove image");
    remove.onclick = () => {
      const prev = f.previousElementSibling,
        next = f.nextElementSibling,
        at = prev.value.length;
      prev.value += next.value;
      f.remove();
      next.remove();
      fit(prev);
      prev.focus();
      prev.setSelectionRange(at, at);
      change();
    };
    f.append(caption, remove);
  } else {
    const link = node("a", {
      href: part.image,
      target: "_blank",
      rel: "noopener",
    });
    link.append(img);
    f.append(link);
    if (part.caption)
      f.append(node("figcaption", { textContent: part.caption }));
  }
  return f;
}
function display(edit = false) {
  const parts = review?.blocks || [{ text: review?.text || "" }];
  dirty = false;
  $("#entry").hidden = edit;
  $("#writer").hidden = !edit;
  $("#edit").hidden = !editable;
  statusText("");
  if (!edit) {
    const article = $("#story");
    article.replaceChildren();
    blocks.replaceChildren();
    $("#ratingView").textContent = "★".repeat(review?.stars || 0);
    for (const p of parts) {
      if (p.image) article.append(figure(p, false));
      else if (p.text) article.append(node("p", { textContent: p.text }));
    }
    if (!review) article.textContent = "No review yet.";
    return;
  }
  $("#delete").hidden = $("#cancel").hidden = !review;
  $("#rating").value = String(review?.stars || 0);
  blocks.replaceChildren(textBlock());
  for (const p of parts) {
    if (p.image) blocks.append(figure(p, true), textBlock());
    else blocks.lastChild.value += p.text;
  }
  blocks.firstChild.placeholder =
    "What did you love? What would you change? Tell the story of your playthrough…";
  focusBlock = blocks.lastChild;
  focusBlock.setSelectionRange(
    focusBlock.value.length,
    focusBlock.value.length,
  );
  resize();
  count();
  statusText("Local draft · Use Publish site to share saved changes.");
}
function lock(value) {
  busy = value;
  $("#writer").inert = value;
}
async function encode(file) {
  if (file.size > 30000000 || !/^image\/(png|jpe?g|webp)$/.test(file.type))
    throw Error("Choose a PNG, JPEG or WebP under 30 MB.");
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
  const canvas = node("canvas", {
    width: Math.max(1, Math.round(bmp.width * scale)),
    height: Math.max(1, Math.round(bmp.height * scale)),
  });
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/webp", 0.9);
}
async function insert(files) {
  if (busy || !files.length || $("#writer").hidden) return;
  const target = focusBlock,
    start = target.selectionStart,
    end = target.selectionEnd;
  lock(true);
  statusText("Preparing images…");
  try {
    const images = [];
    for (const file of files) images.push(await encode(file));
    const tail = target.value.slice(end);
    target.value = target.value.slice(0, start);
    let current = target;
    for (const image of images) {
      const next = textBlock();
      current.after(figure({ image }, true), next);
      current = next;
    }
    current.value = tail;
    resize();
    lock(false);
    current.focus();
    current.setSelectionRange(0, 0);
    change();
  } catch (err) {
    statusText("Could not add image. " + err.message);
  } finally {
    lock(false);
  }
}
$("#attach").onclick = () => $("#file").click();
$("#file").onchange = (e) => {
  insert([...e.target.files]);
  e.target.value = "";
};
addEventListener("paste", (e) => {
  if (e.clipboardData.files.length && !$("#writer").hidden) {
    e.preventDefault();
    insert([...e.clipboardData.files]);
  }
});
addEventListener("dragover", (e) => {
  if (e.dataTransfer.types.includes("Files")) e.preventDefault();
});
addEventListener("drop", (e) => {
  if (e.dataTransfer.files.length) {
    e.preventDefault();
    if (e.target.tagName === "TEXTAREA") focusBlock = e.target;
    insert([...e.dataTransfer.files]);
  }
});
async function save(remove = false) {
  if (!editable || busy || $("#writer").hidden) return;
  const parts = [...blocks.children].map((el) =>
    el.tagName === "TEXTAREA"
      ? { text: el.value }
      : {
          image: el.querySelector("img").getAttribute("src"),
          caption: el.querySelector("input").value,
        },
  );
  if (!remove && !parts.some((p) => p.image || p.text.trim()))
    return statusText("Add some text or a screenshot first.");
  const body = JSON.stringify({
    id,
    stars: Number($("#rating").value),
    blocks: remove ? [] : parts,
    remove,
  });
  if (
    new Blob([body]).size >= 40000000 ||
    parts.length > 201 ||
    parts.reduce((n, b) => n + (b.text?.length || 0), 0) > 250000
  )
    return statusText(
      "Save fewer images at once. Limit: 250,000 characters and 100 images.",
    );
  lock(true);
  statusText("Saving…");
  try {
    const r = await fetch("reviews.json", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (!r.ok) throw Error();
    review = (await r.json())[id];
    display(remove);
    statusText(remove ? "Review removed." : "Saved locally. Click Publish site to share changes.");
    scrollTo({ top: 0, behavior: "instant" });
  } catch {
    statusText(
      "Could not save. Keep this tab open and check the local editor.",
    );
  } finally {
    lock(false);
  }
}
$("#save").onclick = () => save();
$("#edit").onclick = () => display(true);
$("#rating").oninput = change;
$("#delete").onclick = () => {
  if (confirm("Delete this review and its images?")) save(true);
};
$("#cancel").onclick = () => {
  if (!dirty || confirm("Discard unsaved changes?")) display();
};
addEventListener("beforeunload", (e) => {
  if (dirty || busy) {
    e.preventDefault();
    e.returnValue = "";
  }
});
addEventListener("keydown", (e) => {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "s" &&
    !$("#writer").hidden
  ) {
    e.preventDefault();
    save();
  }
});
addEventListener("resize", resize);
document.fonts.ready.then(resize);
(async () => {
  try {
    const [games, all, canEdit] = await Promise.all([
      get("library", []),
      get("reviews", {}),
      get("editor", false),
    ]);
    const g = games.find((g) => g.id === id);
    if (!g) {
      $("#name").textContent = "Game not found";
      $("#store").hidden = true;
      return;
    }
    document.title = g.name + " · G’s Arcade";
    $("#name").textContent = g.name;
    $("#store").href = `https://store.steampowered.com/app/${id}/`;
    $("#played").textContent =
      `${Math.floor(g.minutes / 60).toLocaleString("en-US")} h ${g.minutes % 60} min played`;
    if (g.art)
      $("#banner").append(
        node("img", { className: "cover", src: `covers/${id}.webp`, alt: "" }),
      );
    else $("#banner").hidden = true;
    review = all[id];
    editable = canEdit;
    display(editable && !review);
  } catch {
    statusText(
      "Could not load this review. Check the local preview and reload.",
    );
  }
})();
