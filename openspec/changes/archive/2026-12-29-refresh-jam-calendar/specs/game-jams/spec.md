## ADDED Requirements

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
