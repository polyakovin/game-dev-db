## Context

GitHub Pages serves static files. The public itch.io calendar embeds submission windows in its HTML and does not offer cross-origin browser access. The existing v1 events also produce verified bilingual knowledge records.

## Goals / Non-Goals

Use the existing publication schedule and a single snapshot for HTML and JSON. Do not copy third-party descriptions, infer rules, require credentials or turn calendar listings into editorial knowledge records.

## Decisions

- Parse the public calendar as data once before verification in the Pages job. Select a bounded mix of open and upcoming jams, favoring featured and well-attended entries. Use only validated jam links, stable IDs, names, participation counts and UTC timestamps.
- Keep a small checked-in snapshot for deterministic offline builds. On source failure prefer a newer validated snapshot from the last deployment. Filter both sources for expiry and remove duplicates before rendering.
- Render the combined list in Astro. Reuse the deadline clock for filters and countdowns. Fetch newer discovery data from the same-origin v1 endpoint for long-lived pages. Keep controls and current results usable during network failures.

## Risks / Trade-offs

Embedded data can change shape. An invalid response must leave the previous snapshot intact and produce a warning. Crowd-sourced titles require plain text rendering. The published calendar is a selection, and rules can change after publication, so link each listing to its participation page and date the snapshot.
