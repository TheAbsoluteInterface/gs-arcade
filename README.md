# G’s Arcade

Private portfolio with dithered lamp artwork and Monocraft, five live project links and a Steam journal. No analytics, API keys or remote font requests.

## Run locally

On Linux with Python 3, Pillow and curl, run `./launch.sh`. The shortcut refreshes the local Steam snapshot, then opens http://127.0.0.1:8173/. To skip the refresh, use `python3 serve.py --open`. The server binds only to IPv4 loopback. If running in a terminal, stop it with Ctrl+C.

- **Open to work → Set contact email** saves or removes your preferred address.
- Click a Steam card to open a dedicated review page. Paste, drop or select PNG, JPEG or WebP images at the cursor, add captions and an optional rating, then click Save review or press Ctrl+S. Images are resized to 2,200 px maximum and stored as local WebP files. Save in batches if attaching many large images. Open it again to edit or delete it. These are personal notes, not Steam submissions.
- **Refresh:** run the launcher again or `python3 sync.py` and reload the page. Steam writes playtimes periodically, sometimes on exit. The importer expects one Steam user, appinfo v29 and the standard Linux install. It matches local playtime records and package metadata, not a verified owned-games list. Cached packages can be outdated; absent playtimes show as zero. Missing title overrides go in `titles.local.json` as a JSON object mapping app IDs to names.
- Project content is in `site/app.js`, the intro in `site/index.html`. Fonts are self-hosted with OFL licenses in `site/fonts`.

## Privacy

Back up `site/reviews.json`, `site/media/`, `site/contact.json`, `site/library.json`, `site/covers/` and `titles.local.json` separately. These files are not on GitHub. Steam data stays on your machine during refresh. Do not expose `serve.py` through a proxy or tunnel. The local editor trusts other programs on this computer.

GitHub Pages is off. A private repository alone does not make a Pages site private. If publishing later, assemble a separate static copy of `site/` including **only** data, contact details, artwork and reviews you intend to share. Do not copy the editor or add an `editor.json` file. Check the intro and playtime references before publishing.
