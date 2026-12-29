# Game-jam content

Both language pages and `/api/v1/jams.json` draw on the bilingual editorial
selection in `src/data/jams.json` and the itch.io snapshot in
`src/data/jam-listings.json`. The editorial record takes precedence when a
current listing shares its ID or official link.

## Editorial updates

Add a specific edition only after checking its official participation page.
Use a stable slug `id`, original `title`, `description` and `requirements` in
both `ru` and `en`, organizer, credential-free HTTPS `url`, `verifiedAt`
and exact `startsAt` / `endsAt` ISO timestamps with an explicit timezone.
`endsAt` is the **submission deadline**, not the voting or awards date.
Do not infer UTC times from dates without a published timezone.
The initial itch.io timestamps use the UTC submission window published in its
event metadata. Keep each event's official page as its source.

Keep important entry conditions in the short requirements text (engine,
platform, team size, public source requirements or explicit AI restrictions).
The linked full rules remain authoritative. Set `updatedAt` and `verifiedAt`
when verifying additions or changed information. Finished editions may stay
in the source for provenance; they do not appear as current opportunities.
Never advance dates automatically to invent another edition.

`calendars` contains permanent discovery resources separately from dated
events, with stable IDs, official URLs and translated titles/descriptions.
It remains useful when no curated event is current.

## Calendar import

Run `npm run refresh:jams` to replace the local snapshot. Pages runs this
command on main before verification, including the daily build at 04:23 UTC.
CI changes only the build workspace. Local development, pull requests and
`npm run verify` use the snapshot on disk without fetching it.

`scripts/refresh-jams.mjs` reads the JSON embedded in the public
[itch.io calendar](https://itch.io/jams). It selects up to 30 open and 30
upcoming listings, giving priority to featured jams and then to those with
more participants. The importer skips jams that start more than 366 days
ahead or accept submissions for longer than 366 days. It also filters out
newsletters and obvious adult labels. Calendar listings are automatic.
Readers should check the organizer's rules.

The importer keeps the itch.io ID, original title, official link, participant
count and UTC submission window (`start_date` and `end_date`). It ignores
`voting_end_date`. The calendar markup can change. If a request times out or
the parser finds no eligible listings, the importer warns and tries the last
published snapshot. It uses that snapshot only if valid and newer than the
local file. Otherwise it keeps the local file and its original fetch time.

## Time and static publishing

`endsAt > now` is the only current-event rule. Start is inclusive; deadline
is exclusive. Open events sort by earliest deadline before upcoming events,
which sort by earliest start. All displayed dates explicitly use UTC.

Builds exclude expired events. The browser checks its clock before revealing
cards, at starts and deadlines, at least once a minute and on returning to
the tab. Each countdown switches from start to deadline. Within 48 hours of
either transition, the visible countdown shows hours, minutes and seconds.
Search checks the title and available organizer, description and rules.
Status, duration and source filters apply together.
The page shows 12 matches at a time and
expands the list for a direct link to a later card.

On opening and about every 15 minutes while visible, the page checks the
site's jam JSON for a newer `discovery.fetchedAt`. It keeps the current
selection on network or validation failure. Editorial changes appear on
page reload. If the script fails to load or JavaScript is disabled, readers
see all cards as of the dated build and a reminder to confirm deadlines.
GitHub can delay scheduled runs.

The JSON export is a build snapshot, with `generatedAt`, `updatedAt`,
`readTimeRule`, bilingual `events`, permanent `calendars`, attribution and
license. The additive `discovery` object contains `source`, `fetchedAt` and
`listings`. Each listing has `id`, `title` (a single original name), `url`,
`joined`, `startsAt` and `endsAt`. Consumers must reapply `endsAt > now` to
both arrays at read time. Manifest `counts.jams` and individual knowledge
records cover editorial events only.

## Verification

`npm run check:content` validates source metadata. `npm run test:jams` checks
calendar parsing, selection, validation and recovery. `npm run verify` also
checks JSON/HTML parity at the exported snapshot time. `npm run test:e2e`
covers time boundaries, stale pages, open-tab expiry and transitions,
empty state, translations, mobile themes, keyboard links and static reading.
