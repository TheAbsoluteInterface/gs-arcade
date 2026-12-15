# G’s Arcade

[Visit the portfolio](https://theabsoluteinterface.github.io/gs-arcade/) · A pixel-art portfolio, open-source project shelf and Steam journal. Built with plain HTML, CSS, JavaScript, Monocraft and a dithered version of my lamp avatar.

The public site is **read-only**. `main` contains the development source. GitHub Pages serves a static snapshot from `gh-pages`, not the editing server. The live game pages use `reader.js`, with no editor or submission endpoint.

## Editing on the owner’s computer

Use the **G’s Arcade** desktop shortcut or run `./launch.sh` (Linux, Python 3, Pillow, curl, Git and a configured GitHub credential helper). The shortcut refreshes the local Steam snapshot before opening the editor. `python3 serve.py --open` skips the refresh. The editor is only for a trusted computer: it binds to IPv4 loopback and trusts local processes. Never expose it through a proxy or tunnel.

- **Manage projects:** add, edit or remove a card. Pick artwork or upload a 2:1 cover. Removing a card does not delete the linked site or repository.
- **Open to work → Set contact email:** save or remove the email displayed on the public portfolio.
- **Game journal:** open a Steam card, write or edit a review, paste or drop images, and click Save review or press Ctrl+S. Images are resized to 2,200 px maximum and stored locally as WebP. These are portfolio entries, not Steam submissions.
- **Publish site:** confirm to publish all saved content, including the contact email, library, playtimes, project cards, reviews and attached images. Saving alone does not publish changes. GitHub Pages may take a few minutes. **Old published versions can remain in public Git history.** Do not publish private details or screenshots.

`python3 publish.py --preview NEW_DIRECTORY --contact` builds an offline snapshot. `python3 publish.py --contact` publishes it using Git with a separate index. Only a maintainer with push permission to the configured repository can deploy. For a fork, change the repository and live URLs before using publishing. The publisher does not commit the local working tree to `main`.

## Data and assets

`sync.py` expects one Steam user, appinfo v29 and a standard Linux Steam installation. It matches playtime records and package metadata, not a verified owned-games list. Steam may refresh playtimes only on exit. Cached packages can be outdated; absent playtimes show as zero. Optional `titles.local.json` maps missing app IDs to titles.

Keep backups of `site/reviews.json`, `site/media/`, `site/contact.json`, `site/projects.json`, `site/banners/`, `site/library.json`, `site/covers/` and `titles.local.json`. The initial project list is `projects.default.json`. Monocraft is self-hosted with its OFL license in `site/fonts/`. Game artwork belongs to its respective owners.
