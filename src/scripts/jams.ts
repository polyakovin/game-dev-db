import { currentJams, jamFormatters, jamStatus } from '../lib/jam-time.mjs';
import { isJamDiscovery } from '../lib/jam-listings.mjs';

const section = document.querySelector<HTMLElement>('[data-jam-events]')!;
const ru = document.documentElement.lang === 'ru';
const format = jamFormatters(ru ? 'ru' : 'en');
const list = section.querySelector<HTMLElement>('[data-jam-list]')!;
const template = section.querySelector<HTMLTemplateElement>(
  '[data-jam-template]',
)!;
const fetchedAt = section.querySelector<HTMLTimeElement>(
  '[data-jam-fetched-at]',
)!;
const empty = section.querySelector<HTMLElement>('[data-jam-empty]')!;
const noMatch = section.querySelector<HTMLElement>('[data-jam-no-match]')!;
const count = section.querySelector<HTMLElement>('[data-jam-count]')!;
const search = section.querySelector<HTMLInputElement>('[data-jam-search]')!;
const duration = section.querySelector<HTMLSelectElement>(
  '[data-jam-duration]',
)!;
const origin = section.querySelector<HTMLSelectElement>('[data-jam-origin]')!;
const filters =
  section.querySelectorAll<HTMLButtonElement>('[data-jam-filter]');
const reset = section.querySelector<HTMLButtonElement>('[data-jam-reset]')!;
const more = section.querySelector<HTMLButtonElement>('[data-jam-more]')!;
const batch = 12;
let limit = batch;
let statusFilter = 'all';
let timer: ReturnType<typeof setTimeout>;
let nextCheck = 0;
let pendingFragment = location.hash.slice(1);

function readCard(card: HTMLElement) {
  const startsAt = card.dataset.startsAt!;
  const endsAt = card.dataset.endsAt!;
  const days = (Date.parse(endsAt) - Date.parse(startsAt)) / 86_400_000;
  const text = [
    ...card.querySelectorAll(
      'h3, .jam-organizer, .jam-description, .jam-requirements',
    ),
  ]
    .map((node) => node.textContent)
    .join(' ')
    .toLowerCase();
  return {
    card,
    startsAt,
    endsAt,
    text,
    origin: card.hasAttribute('data-jam-listing') ? 'itch' : 'editorial',
    duration: days <= 2 ? 'short' : days <= 7 ? 'week' : 'long',
    status: card.querySelector<HTMLElement>('[data-jam-status]')!,
    countdown: card.querySelector<HTMLElement>('[data-jam-countdown]')!,
  };
}
let events = [...list.querySelectorAll<HTMLElement>('[data-jam]')].map(
  readCard,
);

async function checkCalendar() {
  let discovery: unknown;
  try {
    const response = await fetch(section.dataset.snapshotUrl!, {
      cache: 'no-cache',
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return;
    discovery = (await response.json()).discovery;
  } catch {
    // Offline or temporarily unavailable. Keep using the dated HTML snapshot.
    return;
  }
  if (
    !isJamDiscovery(discovery) ||
    Date.parse(discovery.fetchedAt) <= Date.parse(fetchedAt.dateTime)
  )
    return;

  const editorial = events.filter((event) => event.origin === 'editorial');
  const activePicks = currentJams(editorial);
  const previous = new Map(
    events
      .filter((event) => event.origin === 'itch')
      .map(({ card }) => [card.id, card]),
  );
  events = [...editorial];
  for (const jam of discovery.listings) {
    if (
      activePicks.some(
        ({ card }) =>
          card.id === jam.id ||
          card.querySelector<HTMLAnchorElement>('.jam-entry')!.href === jam.url,
      )
    )
      continue;
    // Reuse links so a background update doesn't interrupt keyboard navigation.
    const card =
      previous.get(jam.id) ??
      (template.content.firstElementChild!.cloneNode(true) as HTMLElement);
    previous.delete(jam.id);
    card.id = jam.id;
    Object.assign(card.dataset, {
      jam: '',
      jamListing: '',
      jamId: jam.id,
      startsAt: jam.startsAt,
      endsAt: jam.endsAt,
    });
    card.querySelector('h3 a')!.textContent = jam.title;
    for (const link of card.querySelectorAll('a')) link.href = jam.url;
    card.querySelector('[data-jam-joined]')!.textContent = format.joined(
      jam.joined,
    );
    card.querySelectorAll('time').forEach((node, index) => {
      node.dateTime = index === 0 ? jam.startsAt : jam.endsAt;
      node.textContent = format.time(node.dateTime);
    });
    events.push(readCard(card));
  }
  for (const card of previous.values()) card.remove();
  fetchedAt.dateTime = discovery.fetchedAt;
  fetchedAt.textContent = format.time(discovery.fetchedAt);
  refresh();
}

const twoDays = 48 * 60 * 60_000;

function remaining(ms: number) {
  const hours = Math.floor(ms / 3_600_000);
  const days = Math.floor(hours / 24);
  if (ms > twoDays)
    return ru ? `${days} д ${hours % 24} ч` : `${days}d ${hours % 24}h`;
  const seconds = Math.ceil(ms / 1000);
  if (seconds < 60) return seconds + (ru ? ' с' : 's');
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

// Tick only the countdown labels. Reapply filters at transitions and once a minute.
function tick(
  clocks: { node: HTMLElement; until: number; prefix: string }[],
  refreshAt: number,
) {
  const now = Date.now();
  if (now >= refreshAt) return refresh();
  let delay = refreshAt - now;
  for (const { node, until, prefix } of clocks) {
    const ms = until - now;
    const label = prefix + ' ' + remaining(ms);
    if (node.textContent !== label) node.textContent = label;
    if (!document.hidden && ms <= twoDays) delay = Math.min(delay, 1000);
  }
  timer = setTimeout(() => tick(clocks, refreshAt), delay);
}

function refresh() {
  clearTimeout(timer);
  const now = Date.now();
  if (!document.hidden && now >= nextCheck) {
    nextCheck = now + 15 * 60_000;
    void checkCalendar();
  }
  const current = currentJams(events, now);
  // A link may point to a listing newer than the cached HTML.
  const target =
    pendingFragment && current.find(({ card }) => card.id === pendingFragment);
  if (target) {
    clearFilters();
    pendingFragment = '';
    limit = Math.ceil((current.indexOf(target) + 1) / batch) * batch;
  }
  const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = current.filter(
    (event) =>
      (duration.value === 'all' || duration.value === event.duration) &&
      (origin.value === 'all' || origin.value === event.origin) &&
      terms.every((word) => event.text.includes(word)),
  );
  const openCount = matches.filter(
    (event) => jamStatus(event, now) === 'open',
  ).length;
  for (const button of filters) {
    const key = button.dataset.jamFilter;
    button.setAttribute('aria-pressed', String(statusFilter === key));
    button.querySelector('[data-jam-tally]')!.textContent = String(
      key === 'open'
        ? openCount
        : key === 'upcoming'
          ? matches.length - openCount
          : matches.length,
    );
  }
  const results = matches.filter(
    (event) => statusFilter === 'all' || jamStatus(event, now) === statusFilter,
  );
  const visible = results.slice(0, limit);
  for (const event of events) event.card.hidden = !visible.includes(event);

  let refreshAt = now + 60_000;
  const clocks = [];
  for (const event of current) {
    const open = jamStatus(event, now) === 'open';
    const until = Date.parse(open ? event.endsAt : event.startsAt);
    refreshAt = Math.min(refreshAt, until);
    if (event.card.hidden) continue;
    event.status.textContent = open
      ? section.dataset.openLabel!
      : section.dataset.upcomingLabel!;
    event.status.classList.toggle('is-open', open);
    const prefix = ru
      ? open
        ? 'До конца'
        : 'До старта'
      : open
        ? 'Ends in'
        : 'Starts in';
    clocks.push({ node: event.countdown, until, prefix });
  }

  // Keep the DOM in keyboard order. Leave cards in place during countdown ticks.
  let cursor = list.firstElementChild;
  for (const { card } of visible) {
    while (cursor instanceof HTMLElement && cursor.hidden)
      cursor = cursor.nextElementSibling;
    if (cursor !== card) list.insertBefore(card, cursor);
    cursor = card.nextElementSibling;
  }
  if (count.textContent !== String(results.length))
    count.textContent = String(results.length);
  empty.hidden = current.length > 0;
  noMatch.hidden = !current.length || results.length > 0;
  more.hidden = results.length <= limit;
  reset.hidden =
    !terms.length &&
    statusFilter === 'all' &&
    duration.value === 'all' &&
    origin.value === 'all';
  section.dataset.ready = '';
  if (target) target.card.scrollIntoView();
  tick(clocks, refreshAt);
}

function applyFilters() {
  pendingFragment = '';
  limit = batch;
  refresh();
}
function clearFilters() {
  search.value = '';
  statusFilter = duration.value = origin.value = 'all';
}

search.addEventListener('input', applyFilters);
duration.addEventListener('change', applyFilters);
origin.addEventListener('change', applyFilters);
for (const button of filters)
  button.addEventListener('click', () => {
    statusFilter = button.dataset.jamFilter!;
    applyFilters();
  });
reset.addEventListener('click', () => {
  clearFilters();
  applyFilters();
  search.focus();
});
more.addEventListener('click', () => {
  const start = limit;
  limit += batch;
  refresh();
  list
    .querySelectorAll<HTMLAnchorElement>('[data-jam]:not([hidden]) h3 a')
    [start]?.focus();
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh();
});
window.addEventListener('focus', refresh);
window.addEventListener('pageshow', refresh);
window.addEventListener('hashchange', () => {
  pendingFragment = location.hash.slice(1);
  refresh();
});
section.querySelector<HTMLElement>('[data-jam-controls]')!.hidden = false;
refresh();
