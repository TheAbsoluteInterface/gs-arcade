// This script is only loaded from the local editor.
document.addEventListener("contact-open", ({ detail: email }) => {
  $("#localContact").innerHTML =
    `<details><summary>Set contact email</summary><form id="contactForm"><label for="email">Email to show on this profile</label><input type="email" id="email" maxlength="254" value="${esc(email)}"><button class="btn hot">Save contact</button><small role="status" id="message">Public on next publish. Leave blank to remove.</small></form></details>`;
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
      displayEmail(value);
      $("#emailLink").hidden = !value;
      $("#emailLink").textContent = value;
      $("#emailLink").href =
        "mailto:" + encodeURIComponent(value).replace("%40", "@");
      $("#message").textContent = value
        ? "Saved. Click Publish site to update the public address."
        : "Email removed.";
    } catch {
      $("#message").textContent =
        "Could not save. Check the address and the local server.";
    }
  };
});
(async () => {
  if (location.hostname !== "127.0.0.1" || !(await get("editor", false)))
    return;
  const controls = document.createElement("div");
  controls.className = "owner";
  controls.innerHTML = `<span>Local editor</span><div role="status" id="publishStatus"></div><a href="https://theabsoluteinterface.github.io/gs-arcade/" target="_blank" rel="noopener">Live site ↗</a><button id="publish" class="btn hot">Publish site</button>`;
  document.querySelector("header").after(controls);
  const announce = (msg) => ($("#publishStatus").textContent = msg);
  const post = async (path, body) => {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw Error();
    return response.json();
  };
  $("#publish").onclick = async () => {
    if ($("#writer") && (dirty || busy)) {
      announce("Save your review first.");
      return;
    }
    if (
      !confirm(
        "Publish all saved projects, your contact email, Steam playtimes, reviews and attached images? They will be public on GitHub Pages and in Git history.",
      )
    )
      return;
    $("#publish").disabled = true;
    announce("Publishing…");
    try {
      announce((await post("publish", { confirm: true })).message);
    } catch {
      announce(
        "Could not publish. Check GitHub access and your connection, then retry.",
      );
    } finally {
      $("#publish").disabled = false;
    }
  };
  if (!$("#projects")) return;
  const manage = document.createElement("button");
  manage.className = "btn";
  manage.id = "manage";
  manage.textContent = "Manage projects";
  $("#projects .row").append(manage);
  let projects;
  async function list(message = "") {
    projects = await get("projects", []);
    show(
      `<div class="detail ownerForm"><h2 id="title">My projects</h2><button class="btn hot" id="newProject">+ Add project</button><small role="status" id="projectStatus">${message}</small>${projects.map((p, i) => `<div class="projectRow"><span>${esc(p.name)}</span><button data-edit="${i}">Edit</button><button data-remove="${i}">Remove</button></div>`).join("")}</div>`,
    );
    $("#newProject").onclick = () => form(null);
    document
      .querySelectorAll("[data-edit]")
      .forEach((btn) => (btn.onclick = () => form(Number(btn.dataset.edit))));
    document.querySelectorAll("[data-remove]").forEach(
      (btn) =>
        (btn.onclick = async () => {
          const index = Number(btn.dataset.remove),
            p = projects[index];
          if (
            !confirm(
              `Remove ${p.name} from your portfolio? This will not delete its website or repository.`,
            )
          )
            return;
          try {
            showProjects(
              await post("projects.json", {
                index,
                original: p.url,
                remove: true,
              }),
            );
            await list("Removed locally. Click Publish site to make it live.");
          } catch {
            $("#projectStatus").textContent =
              "Could not remove. Reopen the project manager and try again.";
          }
        }),
    );
  }
  manage.onclick = () => list();
  function form(index) {
    const p = projects[index] || {
      name: "",
      url: "",
      summary: "",
      tags: [],
      image: "art/globe.png",
    };
    show(`<div class="detail ownerForm"><h2 id="title">${index === null ? "Add" : "Edit"} project</h2>
      <form id="projectForm"><label>Name<input name="name" maxlength="72" value="${esc(p.name)}" required></label>
      <label>Website<input name="url" type="url" required placeholder="https://…" value="${esc(p.url)}"></label>
      <label>Description<textarea name="summary" rows="3" maxlength="250">${esc(p.summary)}</textarea></label>
      <label>Tags, separated by commas<input name="tags" placeholder="Rust, Linux" value="${esc(p.tags.join(", "))}"></label>
      <label>Artwork<select name="image">${p.image.startsWith("banners/") ? `<option value="${esc(p.image)}">Current cover</option>` : ""}${["globe", "mouse", "ruby", "sync", "wheel", "lamp"].map((name) => `<option value="art/${name}.png" ${p.image === `art/${name}.png` ? "selected" : ""}>${name}</option>`).join("")}</select></label>
      <label>Or upload a cover (2:1)<input type="file" id="bannerUpload" accept="image/png,image/jpeg,image/webp"></label>
      <div class="links"><button class="btn hot" type="submit">Save project</button><button type="button" id="goBack">Cancel</button></div><small role="status" id="projectStatus"></small></form></div>`);
    $("#goBack").onclick = () => list();
    $("#projectForm").onsubmit = async (e) => {
      e.preventDefault();
      const item = Object.fromEntries(new FormData(e.target));
      const file = $("#bannerUpload").files[0];
      try {
        if (file) {
          const bmp = await createImageBitmap(file),
            c = document.createElement("canvas");
          c.width = 800;
          c.height = 400;
          const scale = Math.max(800 / bmp.width, 400 / bmp.height);
          c.getContext("2d").drawImage(
            bmp,
            (800 - bmp.width * scale) / 2,
            (400 - bmp.height * scale) / 2,
            bmp.width * scale,
            bmp.height * scale,
          );
          bmp.close();
          item.image = c.toDataURL("image/webp", 0.9);
        }
        showProjects(
          await post("projects.json", { ...item, index, original: p.url }),
        );
        await list("Saved locally. Click Publish site to make it live.");
      } catch {
        $("#projectStatus").textContent =
          "Could not save. Use an http(s) website, a valid cover and up to six short tags.";
      }
    };
  }
})();
