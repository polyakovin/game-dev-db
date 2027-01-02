# game-jams Specification

## Purpose
Help readers find game jams they can still enter through verified bilingual event summaries and official participation links. Keep opportunities current through submission-deadline filtering, and provide discovery calendars and attributable static data for readers and agents.

## Requirements

### Requirement: Bilingual jam discovery

The portal SHALL provide RU/EN jam pages under `/{lang}/jams/`, linked from shared navigation and the home page, with matching language switching. Pages SHALL provide official discovery calendars separately from dated events and preserve keyboard access and narrow layouts in both themes.

#### Scenario: Find and enter a jam
- **WHEN** a reader opens either language's jam page
- **THEN** they can read event dates and entry conditions and follow the official participation link

#### Scenario: Switch language
- **WHEN** the reader switches language on the jam page
- **THEN** the matching jam page opens with the same event identities

### Requirement: Deadline-driven visibility

An event SHALL be current exactly while its submission deadline is later than the comparison time. Before its start it SHALL be upcoming; from its start until its deadline it SHALL be open. Current events SHALL sort open first, by earliest deadline, then upcoming by earliest start. Builds SHALL omit expired events from HTML and event exports.

#### Scenario: Build after submissions close
- **WHEN** a build runs at or after a recorded event's submission deadline
- **THEN** the event is absent from generated jam cards and the event JSON

### Requirement: Browser expiry updates

Browsers with JavaScript SHALL recheck upon opening, at deadlines and starts while open, and when returning to the tab, independently of rebuilding, without briefly presenting expired cards as current. Counts and the empty state SHALL match visible events.

#### Scenario: Exact deadline
- **WHEN** the clock reaches an event's submission deadline, including during an already open session
- **THEN** its card is hidden and no longer counted, even if voting is still running

#### Scenario: Stale deployment
- **WHEN** a reader opens a previously built page after its events have expired
- **THEN** JavaScript hides expired events and displays the empty state and discovery calendars

### Requirement: Static access

Without JavaScript, the portal SHALL provide readable build-time current events and calendars, a snapshot timestamp and a visible freshness limitation. Scheduled daily verified rebuilds SHALL refresh static snapshots.

#### Scenario: Read with JavaScript disabled
- **WHEN** JavaScript is disabled
- **THEN** the build-time current events and calendars are readable, the snapshot timestamp and limitation are visible, and scheduled daily verified rebuilds refresh the static snapshot

### Requirement: Attributable static export

The portal SHALL publish `/api/v1/jams.json` additively, discoverable from the manifest and agent index. It SHALL contain bilingual source-aligned current events, calendars, schema version, attribution, license, generation time and expiry-filter guidance. Machine consumers SHALL be told to reapply deadline filtering at read time.

#### Scenario: Agent reads an old snapshot
- **WHEN** an agent fetches the event JSON
- **THEN** it receives exact timestamps, generation time and the rule to discard events whose deadline is not later than its current time

### Requirement: Verified event metadata

Each event SHALL have a stable ID, localized original description and participation requirements, organizer, official HTTPS URL, verified date, and timezone-qualified start and submission deadline. Content checks SHALL reject duplicate IDs or URLs, missing translations, unsafe URLs, invalid or timezone-less timestamps, and deadlines not later than starts.

#### Scenario: Reject invalid event metadata
- **WHEN** an event lacks a translation, explicit timezone, valid verification date or consistent time interval
- **THEN** canonical content validation fails before publication

### Requirement: Automatic calendar listings

The scheduled Pages build SHALL supplement verified events with current listings from itch.io. Both language pages SHALL include the listings without JavaScript. The v1 jam snapshot SHALL expose their source, fetch time and records under `discovery`, separate from editorial `events`. Each listing SHALL have a unique identity, title, official itch.io jam link and exact UTC submission window.

#### Scenario: Refresh the selection
- **WHEN** the calendar publishes a new eligible listing
- **THEN** the next successful refresh includes it in both languages and the export, with editorial entries taking precedence for matching links

#### Scenario: Invalid or unavailable data
- **WHEN** the source is unavailable or unusable
- **THEN** the site retains a validated snapshot with its original fetch time, excludes expired listings and keeps editorial records available

#### Scenario: Refresh an open page
- **WHEN** a newer valid discovery snapshot becomes available at the configured site base path
- **THEN** the active page periodically picks it up without losing search and filter settings or depending on third-party browser requests

### Requirement: Search and filter current jams

Readers with JavaScript SHALL be able to search current events and calendar listings, combine status and duration filters, see the matching count and clear their choices in either language. The controls SHALL be keyboard accessible and fit narrow screens in both themes.

#### Scenario: Find a jam
- **WHEN** the reader combines a partial title with a status and duration
- **THEN** the page shows only current matches in deadline order for open jams and start order for upcoming jams

#### Scenario: Clear an empty search
- **WHEN** filters exclude all current jams
- **THEN** a localized message and reset action let the reader restore the list without reloading

### Requirement: Time to the next transition

Both pages SHALL keep exact UTC dates visible and show localized countdowns with JavaScript, updating on time changes and tab restoration.

#### Scenario: Start and deadline
- **WHEN** a listing reaches its start
- **THEN** the countdown switches from time until start to time until submissions close, the active filters apply to the new status and the listing disappears at the deadline
