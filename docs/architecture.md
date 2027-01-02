# Architecture

gamemechanics.pro is a static Astro site written in TypeScript. Node.js 24 and npm are development and build tools; the deployed site does not require a Node server, database, account system, or secret.

## One content source

Lessons are Markdown files in `src/content/lessons/{ru,en}/{id}.md`. The Astro content collection validates their frontmatter. A stable lesson `id` joins the Russian and English versions, while `lang` selects the language. See [the content guide](content-guide.md) for the field contract.

The same collection supplies lesson HTML, the catalog and its search data, and machine-readable lesson exports. This prevents a separate agent corpus from drifting away from the content people read. Lesson sources remain attached to each lesson. A separate curated collection in `src/data/resources.json` supplies the resource page and resource JSON export. External resources are linked and attributed; their full contents are not ingested or republished.

Do not edit build output in `dist/`. Change the Markdown source or the generator and rebuild.

## Public routes

Authored mechanics use a compact illustrated view at their existing focused
URLs, with the reviewed minimal layout for small windows. Optional
`attributes.preview` supplies the same bilingual content to HTML, JSON and
Markdown; full taxonomy sections and catalog anchors remain intact. The card
library follows an exhaustive editorial production order, with incomplete
records retaining their reference view. See [illustrated mechanic cards](mechanic-previews.md).

Selected cards outside the boss catalog also render an articulated SVG demonstration.
An explicit registry supplies the same localized rule, phases and attribution to
HTML and additive `attributes.demonstration` in common v1 JSON/Markdown. Pure
models own positions and active geometry; one browser clock drives seeking,
poses and effects. Unregistered cards retain the screenshot presentation.
See [mechanic demonstrations](mechanic-demonstrations.md).

Focused active mechanics, exercises and lenses also render at
`{lang}/knowledge/{type}/{id}/`. Their common record URLs and typed relationships
point to these pages; original catalog fragments remain in `placements` and all
legacy type-specific exports remain compatible. The shared record supplies HTML,
individual JSON/Markdown and structured metadata. The sitemap lists unique active
HTML pages with authored dates and language pairs. See [search discovery](search-discovery.md).

All paths below are relative to the configured site root. In production that root is `https://gamemechanics.pro/`.

The root `/` redirects to the English catalog at `/en/`, including without JavaScript. Its canonical URL points to `/en/`; manual English and Russian links remain available.

| Route                                             | Purpose                                                  |
| ------------------------------------------------- | -------------------------------------------------------- |
| `ru/`, `en/`                                      | Language-specific lesson catalogs and search             |
| `{lang}/lessons/{id}/`                            | A rendered lesson                                        |
| `{lang}/resources/`                               | Referenced external resources                            |
| `{lang}/mechanics/`                               | Mechanic reference index                                 |
| `{lang}/mechanics/{id}/`                          | A complete mechanic taxonomy                             |
| `{lang}/practice/`                                | Original design exercises with stable exercise anchors   |
| `{lang}/lenses/`                                  | Searchable attributed design lenses                      |
| `{lang}/jams/`                                    | Current and upcoming game jams and discovery calendars   |
| `{lang}/animation-lab/`                           | Local browser 3D animation viewer and portrait export    |
| `{lang}/for-agents/`                              | Guidance for machine consumers                           |
| `llms.txt`                                        | Compact entry point for agents                           |
| `llms-full.txt`                                   | Combined lesson text                                     |
| `api/v1/manifest.json`                            | Export entry point and dataset metadata                  |
| `api/v1/lessons.json`                             | Structured lesson collection                             |
| `api/v1/resources.json`                           | Resource collection                                      |
| `api/v1/mechanics.json`                           | Complete localized mechanic taxonomies                   |
| `api/v1/practice.json`                            | Complete localized practice collections                  |
| `api/v1/lenses.json`                              | Complete localized design-lens records                   |
| `api/v1/jams.json`                                | Bilingual current event snapshot and discovery calendars |
| `content/lenses/{lang}/game-design.md`            | Complete design-lens reference as Markdown               |
| `content/{lang}/{id}.md`                          | One lesson as Markdown                                   |
| `content/mechanics/{lang}/{id}.md`                | One mechanic taxonomy as Markdown                        |
| `content/practice/{lang}/game-design-practice.md` | The full practice collection as Markdown                 |

The `api` paths are static files, not a live server API. Clients should fetch a snapshot and process it locally. There is no authentication, mutation endpoint, or guaranteed refresh interval.

Individual Markdown exports retain the original lesson body and frontmatter data, then add `url` (the canonical HTML lesson URL), `markdownUrl`, `attribution` (`gamemechanics.pro contributors`), `license` (`CC-BY-4.0`), and `codeLicense` (`MIT`). The export serializer may change YAML formatting, so it is not a byte-for-byte copy of the source file. The authored source schema remains unchanged; these fields belong to the export layer.

## Boundaries

Animation Lab is an isolated browser tool at `{lang}/animation-lab/`, adapted from
the owner's local Godot viewer. Its pinned Three.js loaders process selected
files locally without a server, uploads or CDN resources. The page shares the
portal layout, localization and theme; its client bundle is loaded only on the
tool route. Original procedural demo content avoids redistribution of downloaded
source models. The tool adds navigation and sitemap entries without changing the
knowledge record types or v1 exports. See [usage, exports and browser limits](animation-lab.md).

The common knowledge layer adapts every authored content type to a uniform record
without copying lesson bodies or forcing identical domain-specific fields. It
builds typed direct/reverse relationships, source usage, global search indexes and
individual JSON/Markdown records. See [the common content contract](knowledge-content.md).

Learning paths use `src/data/learning-paths.json` and a shared localization/reference
validator in `src/lib/learning-paths.mjs`. Homepage cards, static
`{lang}/learn/{id}/` pages, lesson sequence navigation and additive
`api/v1/learning-paths.json` share these ordered identities. The lesson collection
remains the sole source of lesson text and metadata. See [the path contract](learning-paths.md).

Practice uses one bilingual JSON catalogue in `src/data/practice.json`.
`src/lib/practice.mjs` derives localized HTML records and full Markdown; source
validation and built-output comparisons check the same contract. See
[practice content](practice-content.md). Its estimated durations describe the
exercise, not lesson reading time. Exports extend `/api/v1/` additively.

Mechanic taxonomies use bilingual JSON under `src/data/mechanics/` as their single source, following the resource catalog's localized-data model. `src/lib/mechanics.mjs` derives the language-specific tree, counts and complete Markdown for HTML and exports. Its validator is also used by the canonical content check. See [mechanic content](mechanics-content.md). Catalog exports extend `/api/v1/` additively; the lesson collection and its identifiers are unchanged.

Design lenses use `src/data/lenses.json` as a single bilingual source. `src/lib/lenses.mjs` localizes records, derives counts and Markdown, and validates coverage and attribution. New exports extend v1 additively. See [the lens content contract](lenses-content.md).

Game jams combine the bilingual editorial records in `src/data/jams.json` with a dated itch.io selection in `src/data/jam-listings.json`. The Pages job refreshes the latter once before verification. `src/lib/jams.mjs` filters expired and duplicate entries for HTML and the v1 snapshot. Only editorial records enter the shared knowledge collection. The browser searches the combined selection, tracks deadlines and periodically checks the same-origin snapshot for newer listings. See [the jam contract](jams-content.md).

- **Content:** lesson Markdown and validated frontmatter, plus the bilingual resource catalog in `src/data/resources.json`. Keep editorial content out of page components where it can be shared through the collection.
- **Presentation:** Astro layouts, components, styles, and language-specific interface labels. Use semantic HTML and preserve keyboard access.
- **Fonts:** Golos Text and IBM Plex Mono are bundled from the pinned Fontsource packages and served by the site. Preserve their separate OFL-1.1 notices when publishing the font assets.
- **Interaction:** client-side catalog search and filters. Core lesson reading must work without JavaScript.
- **Reading position:** lesson and mechanic TOCs share `src/scripts/table-of-contents.ts`. Explicit `data-toc` links track visible `data-toc-content` targets with `aria-current="location"`, including after scrolling, anchor navigation, filtering and disclosure resizing. Native fragment links remain available without JavaScript.
- **Appearance:** `src/styles/theme.css` owns semantic light/dark colors, including the system-aware CSS fallback and light print palette. `ThemeHead.astro` resolves the namespaced `game-dev-db:theme` local preference before body rendering and handles system/storage changes defensively. `ThemeSwitch.astro` exposes localized system/light/dark buttons after initialization. Shared and standalone pages load the same palette; keep presentation and SVG colors on its tokens.
- **Exports:** build-time transformations of the collection. Preserve identifiers, language, sources, canonical URLs, and license context.
- **Deployment:** GitHub Actions builds and publishes the generated artifact to GitHub Pages. GitHub Pages supplies HTTPS and static hosting.
- **Analytics:** `CloudflareAnalytics.astro` adds the official deferred beacon to production RU/EN pages and the standalone 404, using the owner's `gamemechanics.pro` property. Development and the immediate root redirect omit it. Reading, discovery and machine exports remain independent of the beacon. See [Web Analytics operations](web-analytics.md).

## Compatibility and deployment

GitHub Pages serves the project at the custom-domain root, `https://gamemechanics.pro/`. `src/lib/site-config.mjs` supplies the production origin and empty path prefix to Astro, URL helpers and verification. Use shared helpers for navigation, assets, search, canonical links and exports. Lesson URLs use trailing slashes; Markdown and JSON exports use their explicit file extensions. See [domain deployment](custom-domain.md) for Pages settings, redirects and operational checks.

The `v1` export route is a public compatibility boundary. Prefer additive metadata changes. Removing a field, changing its meaning, replacing a lesson identifier, or moving an endpoint needs a deliberate migration documented in OpenSpec. Review both consumers and generated output when changing the schema.

## Validation layers

Run `npm run verify` before delivery. It covers Astro type checks, content validation, a production build, built-output checks, OpenSpec validation, and the retained commercial records. `npm test` is an alias for this suite. Run the Playwright browser suite separately with `npm run test:e2e`; install its Chromium dependency once with `npx playwright install chromium`.

For a release, also inspect the real browser experience in both languages and check the live GitHub Pages routes and exports. A passing build cannot prove GitHub Pages permissions, deployment settings, or deployed URL behavior.

Browser tests start their own foreground development server, rather than reusing an existing server from another checkout. If the default port is occupied, use `PLAYWRIGHT_PORT=4324 npm run test:e2e`. All browser contexts, including non-JavaScript checks, use the configured base URL.
