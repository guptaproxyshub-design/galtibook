# GaltiBook — Mistake Notebook for Mock Tests

[![CI](https://github.com/guptaproxyshub-design/galtibook/actions/workflows/ci.yml/badge.svg)](https://github.com/guptaproxyshub-design/galtibook/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

GaltiBook is a privacy-first Chrome extension that helps students turn mock-test mistakes into a revision system. Capture a wrong question in one click, tag why it went wrong, and re-attempt it after **1, 3, 7, and 14 days** — until the same galti stops repeating.

Built for JEE, NEET, SSC, UPSC, and other exam aspirants who review tests on the web.

> **Galti likho mat — capture karo, dobara attempt karo, repeat karna bhool jao.**

## Why GaltiBook?

Most students check the answer key, feel bad for five minutes, and repeat the same mistake in the next mock. GaltiBook fixes the loop:

1. **Capture fast** — drag a box around the wrong question on the test-analysis page. No copying by hand.
2. **Tag the real reason** — concept gap, silly/calculation, misread, time pressure, guessed, or formula forgotten.
3. **Write one rule** — “Pehle diagram, phir formula” beats a page of notes.
4. **Re-attempt on schedule** — due cards return after 1, 3, 7, and 14 days. Still wrong? It comes back tomorrow.
5. **See your pattern** — monthly breakdown by mistake type, subject, and chapter shows exactly where marks are leaking.

## Features

- 📸 Region capture from any test-analysis page (`Ctrl+Shift+G`), plus photo/screenshot upload fallback
- 🏷️ 10-second tagging: exam, subject, chapter, mistake type, one-line rule
- 🔁 Spaced re-attempt deck with reveal-before-answer flow and keyboard shortcuts (`R`, `1`, `2`, `S`)
- 📊 Dashboard stats: due today, active, mastered, weekly additions, re-attempt accuracy, next due date
- 🔎 Library search, status filters, and sorting by due date or most-repeated mistake
- ✏️ Rule editing, delete confirmation, and a clearly-labelled sample card to try the flow
- 💾 Full JSON backup export **and import** (duplicate-safe), plus CSV export for spreadsheet analysis
- 🔔 Toolbar badge showing how many mistakes are due today
- 🔒 **100% local:** IndexedDB storage, no account, no server, no analytics, no AI solving

## Install (developer mode)

Until the Chrome Web Store release, install from source in two minutes:

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select this project folder (the one containing `manifest.json`).
5. Pin the GaltiBook icon from the toolbar.

Step-by-step Hinglish guide: [INSTALL-GUIDE.md](INSTALL-GUIDE.md)

## How to use

1. Finish and **submit** a mock test. GaltiBook is for post-test analysis — never use it during a live or proctored exam.
2. Open a wrong question on the analysis page.
3. Click the GaltiBook icon → **Capture this question**, or press `Ctrl+Shift+G` (`Command+Shift+G` on Mac).
4. Drag a box around the question, tag it, write your one-line rule, and save.
5. From tomorrow, re-attempt due cards in the dashboard before revealing your rule.

If capture is blocked on a page (for example `chrome://` pages or the Chrome Web Store), upload a screenshot from the dashboard instead.

## Privacy

All captured questions and revision data stay in the browser's local IndexedDB storage. GaltiBook has no backend and does not send your data anywhere. Export creates a backup file on your device, for you only. See [privacy.html](privacy.html).

## Development

No build step and no dependencies — plain Manifest V3, HTML, CSS, and JavaScript modules.

```bash
npm run check   # syntax-check every JS file + validate manifest.json
npm test        # unit tests for scheduling, filtering, insights, backup parsing
```

Project layout:

```text
manifest.json          Extension manifest (MV3)
src/background.js      Capture, cropping, badge, daily alarm
src/overlay.js         Drag-to-select region overlay
src/capture.*          Tagging page after capture/upload
src/dashboard.*        Due deck, patterns, library, import/export
src/db.js              IndexedDB layer + pure, unit-tested logic
src/popup.*            Toolbar popup
tests/logic.test.js    Node test suite (no dependencies)
```

## Contributing

Issues and pull requests are welcome — especially capture reliability on real test portals, accessibility, and test coverage. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first. The local-first, no-AI-solving model is non-negotiable.

Roadmap: [ROADMAP.md](ROADMAP.md) · Changelog: [CHANGELOG.md](CHANGELOG.md) · Security: [SECURITY.md](SECURITY.md)

## License

MIT — see [LICENSE](LICENSE). Made by [Shubham Gupta](https://github.com/guptaproxyshub-design) for students who are tired of repeating the same galti.
