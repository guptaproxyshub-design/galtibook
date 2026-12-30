# Contributing to GaltiBook

Thanks for helping students learn from their mistakes.

## Before you start

- Search existing issues before opening a new one.
- For bugs, include your Chrome version, the type of page you were on, and exact steps to reproduce. Do not share personal exam data, passwords, or private screenshots.
- For features, explain the student problem first, then the proposed change.

## Development

1. Clone the repository.
2. Open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked**.
3. Select the project folder containing `manifest.json`.
4. After code changes, reload the extension from `chrome://extensions`.

## Pull requests

- Keep changes focused and explain what changed and why.
- Preserve the local-first privacy model: no analytics, tracking, accounts, or network calls without explicit maintainer approval.
- Do not add AI answer-solving features. GaltiBook is a revision tool, not an exam assistant.
- Test capture, tagging, dashboard, export, and due-card flows when your change touches them.
