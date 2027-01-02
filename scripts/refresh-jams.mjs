import { readFile, writeFile } from 'node:fs/promises';
import { BASE, SITE } from '../src/lib/site-config.mjs';
import {
  isJamDiscovery,
  isJamListing,
  jamCalendar,
} from '../src/lib/jam-listings.mjs';

const year = 366 * 86_400_000;
const excluded =
  /\b(?:nsfw|adult|porn\w*|hentai|erotic\w*|lewd|sex|newsletter)\b|18\+|🔞/i;

// itch.io renders these UTC fields in the viewer's timezone. The separate
// voting_end_date is never the submission deadline.
function timestamp(raw) {
  if (typeof raw === 'string' && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(raw))
    return raw.replace(' ', 'T') + 'Z';
}

export function parseCalendar(html, now = new Date()) {
  const match = html.match(
    /R\.Jam\.FilteredJamCalendar\((.*?)\),\s*document\.getElementById\(/s,
  );
  if (!match) throw new Error('Calendar not found');
  const { jams } = JSON.parse(match[1]);
  if (!Array.isArray(jams)) throw new Error('Invalid calendar');

  const candidates = [];
  for (const jam of jams) {
    if (!Number.isSafeInteger(jam?.id) || typeof jam.url !== 'string') continue;
    const item = {
      id: `itch-${jam.id}`,
      title: jam.title,
      url: 'https://itch.io' + jam.url,
      startsAt: timestamp(jam.start_date),
      endsAt: timestamp(jam.end_date),
      joined: jam.joined,
    };
    if (
      !isJamListing(item) ||
      jam.nsfw ||
      jam.adult ||
      excluded.test([jam.title, jam.url, jam.short_text].join(' '))
    )
      continue;
    const start = Date.parse(item.startsAt);
    const end = Date.parse(item.endsAt);
    if (
      end <= now.getTime() ||
      start > now.getTime() + year ||
      end - start > year
    )
      continue;
    candidates.push({ item, featured: jam.featured === 1 ? 1 : 0 });
  }
  candidates.sort(
    (a, b) => b.featured - a.featured || b.item.joined - a.item.joined,
  );

  const open = [];
  const upcoming = [];
  const ids = new Set();
  const urls = new Set();
  for (const { item } of candidates) {
    const group = Date.parse(item.startsAt) <= now.getTime() ? open : upcoming;
    if (group.length >= 30 || ids.has(item.id) || urls.has(item.url)) continue;
    group.push(item);
    ids.add(item.id);
    urls.add(item.url);
  }
  const listings = [...open, ...upcoming];
  if (!listings.length) throw new Error('No eligible listings');
  return { source: jamCalendar, fetchedAt: now.toISOString(), listings };
}

export async function refresh(seed, request = fetch, warn = console.warn) {
  async function get(url) {
    const response = await request(url, {
      signal: AbortSignal.timeout(15_000),
      redirect: 'error',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response;
  }

  try {
    const response = await get(jamCalendar);
    return parseCalendar(await response.text());
  } catch {
    warn('Cannot refresh itch.io jams. Checking the last deployment.');
  }
  try {
    const response = await get(`${SITE}${BASE}/api/v1/jams.json`);
    const { discovery } = await response.json();
    if (
      isJamDiscovery(discovery) &&
      Date.parse(discovery.fetchedAt) <= Date.now() &&
      Date.parse(discovery.fetchedAt) > Date.parse(seed.fetchedAt)
    )
      return discovery;
  } catch {
    warn('Cannot read the last deployment. Keeping the local jam calendar.');
  }
  return seed;
}

if (import.meta.main) {
  const file = new URL('../src/data/jam-listings.json', import.meta.url);
  const seed = JSON.parse(await readFile(file, 'utf8'));
  const snapshot = await refresh(seed);
  if (snapshot !== seed)
    await writeFile(file, JSON.stringify(snapshot, null, 2) + '\n');
  console.log(
    `Using ${snapshot.listings.length} itch.io listings from ${snapshot.fetchedAt}`,
  );
}
