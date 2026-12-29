import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCalendar, refresh } from '../refresh-jams.mjs';
import { isJamDiscovery, jamCalendar } from '../../src/lib/jam-listings.mjs';
import { BASE, SITE } from '../../src/lib/site-config.mjs';
import seed from '../../src/data/jam-listings.json' with { type: 'json' };

const now = new Date('2024-01-01T00:00:00Z');
const raw = {
  id: 123,
  url: '/jam/snow',
  title: 'Snow Jam',
  joined: 41,
  start_date: '2024-01-01 00:00:00',
  end_date: '2024-01-02 00:00:01',
  voting_end_date: '2024-01-07 23:00:00',
  short_text: 'Description omitted from listings',
};
const listing = {
  id: 'itch-123',
  title: 'Snow Jam',
  url: 'https://itch.io/jam/snow',
  startsAt: '2024-01-01T00:00:00Z',
  endsAt: '2024-01-02T00:00:01Z',
  joined: 41,
};
const local = {
  source: jamCalendar,
  fetchedAt: now.toISOString(),
  listings: [listing],
};
const html = (jams) =>
  `<script>ReactDOM.render(R.Jam.FilteredJamCalendar(${JSON.stringify({ jams })}), document.getElementById("calendar"));</script>`;

test('accepts the bundled seed and expired empty snapshots, rejects invalid discovery data', () => {
  assert.ok(isJamDiscovery(seed));
  assert.ok(isJamDiscovery({ ...local, listings: [] }));
  for (const invalid of [
    null,
    {},
    { ...local, extra: 1 },
    { ...local, source: 'https://example.org' },
    { ...local, fetchedAt: '2024-02-30T00:00:00Z' },
    { ...local, listings: [listing, { ...listing, id: 'itch-234' }] },
    {
      ...local,
      listings: [listing, { ...listing, url: 'https://itch.io/jam/other' }],
    },
  ])
    assert.equal(isJamDiscovery(invalid), false);
  for (const invalid of [
    { id: 'itch-0' },
    { id: 'snow' },
    { title: '' },
    { title: '\tJam' },
    { title: '<i>Jam</i>' },
    { title: 'Magic\u202eJam' },
    { title: 'Snow\u0000Jam' },
    { url: 'https://itch.io.example.org/jam/fake' },
    { url: 'https://itch.io/jam/../fake' },
    { url: 'https://itch.io/jam/a?ref=b' },
    { startsAt: '2024-01-01T00:00:00' },
    { endsAt: '2024-01-01T24:00:00Z' },
    { endsAt: listing.startsAt },
    { joined: -1 },
    { joined: 0.5 },
    { joined: '5' },
    { extra: 1 },
  ])
    assert.equal(
      isJamDiscovery({ ...local, listings: [{ ...listing, ...invalid }] }),
      false,
    );
});

test('extracts UTC submission times, discards invalid, unrelated and duplicate listings', () => {
  const records = [
    { start_date: '2023-12-01 00:00:00', end_date: raw.start_date },
    { title: 'NSFW Jam' },
    { short_text: 'Adult content' },
    { title: 'Jam Newsletter' },
    { end_date: '2026-01-01 00:00:00' },
    { start_date: '2026-01-01 00:00:00', end_date: '2026-01-02 00:00:00' },
    { end_date: '2024-02-30 00:00:00' },
    { url: '//evil.example' },
  ].map((overrides, index) => ({
    ...raw,
    id: index + 1,
    url: '/jam/item-' + index,
    ...overrides,
  }));
  const page = html([
    null,
    ...records,
    raw,
    { ...raw, id: 654 },
    { ...raw, url: '/jam/copy' },
  ]);
  assert.deepEqual(parseCalendar(page, now), local);
  for (const invalid of ['<html/>', html(null), html([]), html(records)])
    assert.throws(() => parseCalendar(invalid, now));
});

test('selects up to 30 open and 30 upcoming jams, preferring featured and then popular', () => {
  const records = Array.from({ length: 64 }, (_, i) => ({
    ...raw,
    id: i + 1,
    url: '/jam/' + i,
    joined: i,
    featured: i === 0 ? 1 : undefined,
    start_date: i < 32 ? raw.start_date : '2024-01-01 00:00:01',
  }));
  const { listings } = parseCalendar(html(records), now);
  assert.equal(listings.length, 60);
  assert.equal(listings[0].joined, 0);
  assert.equal(listings[1].joined, 31);
  assert.equal(listings[29].joined, 3);
  assert.equal(listings[30].joined, 63);
  assert.equal(listings[59].joined, 34);
});

test('on failure prefers only a valid, newer deployment and preserves fetch time', async () => {
  const newer = { ...local, fetchedAt: '2024-01-01T01:00:00Z' };
  for (const discovery of [
    newer,
    { ...newer, listings: [null] },
    { ...local, fetchedAt: '2023-12-31T00:00:00Z' },
    undefined,
  ]) {
    const calls = [];
    const warnings = [];
    const result = await refresh(
      local,
      async (url, { signal }) => {
        calls.push(url);
        assert.ok(signal instanceof AbortSignal);
        if (url === jamCalendar)
          return new Response('Unavailable', { status: 503 });
        if (!discovery) throw new Error('offline');
        return Response.json({ discovery });
      },
      (message) => warnings.push(message),
    );
    assert.deepEqual(calls, [jamCalendar, `${SITE}${BASE}/api/v1/jams.json`]);
    assert.ok(warnings.length);
    assert.deepEqual(result, discovery === newer ? newer : local);
  }
});
