# Changelog

## 1.1.0 — 2026-12-30

### Added
- Full JSON backup import with duplicate protection.
- CSV export for spreadsheet pattern analysis.
- Library search across chapter, rule, subject, mistake type and source.
- Status filters (due, active, mastered) and sorting (newest, due soonest, most repeated).
- Weekly mistake count, re-attempt accuracy and next due date on the dashboard.
- Keyboard shortcuts in the re-attempt deck: `R`, `1`, `2`, `S`.
- Rule editing and delete confirmation in the library.
- Unit tests and GitHub Actions CI.

### Fixed
- User-entered chapter/rule text is escaped before dashboard rendering.
- Reviewed cards now refresh the deck cleanly instead of leaving stale queue positions.
- Temporary image URLs are revoked on refresh.

## 1.0.0 — 2026-11-14

- First release: region capture, photo upload, mistake tagging, 1/3/7/14-day re-attempt deck, monthly pattern view, local IndexedDB storage and JSON export.
