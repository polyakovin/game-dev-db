import { expect, test, type Page } from '@playwright/test';
import { load } from 'cheerio';
import { jamData, jamSnapshot, validateJams } from '../src/lib/jams.mjs';
import { currentJams, jamStatus } from '../src/lib/jam-time.mjs';

import { BASE as base } from '../src/lib/site-config.mjs';
const instant = '2030-01-01T00:00:00Z';
const jamEndpoint = `**${base}/api/v1/jams.json`;

test('jam time rules use inclusive starts, exclusive deadlines, offsets and useful ordering', () => {
  const event = {
    id: 'open',
    startsAt: '2029-12-31T23:59:59Z',
    endsAt: '2030-01-01T00:00:02Z',
  };
  expect(jamStatus(event, Date.parse(event.startsAt) - 1)).toBe('upcoming');
  expect(jamStatus(event, Date.parse(event.startsAt))).toBe('open');
  expect(jamStatus(event, Date.parse(event.endsAt) - 1)).toBe('open');
  expect(jamStatus(event, Date.parse(event.endsAt))).toBe('closed');
  expect(
    jamStatus(
      { ...event, endsAt: '2030-01-01T03:00:00+03:00' },
      Date.parse(instant),
    ),
  ).toBe('closed');
  const future = {
    id: 'future',
    startsAt: '2030-01-02T00:00:00Z',
    endsAt: '2030-01-03T00:00:00Z',
  };
  const later = {
    ...future,
    id: 'later',
    startsAt: '2030-01-03T00:00:00Z',
    endsAt: '2030-01-04T00:00:00Z',
  };
  const long = { ...event, id: 'long', endsAt: '2030-02-01T00:00:00Z' };
  const expired = { ...event, id: 'expired', endsAt: instant };
  const events = [later, long, expired, future, event];
  expect(currentJams(events, Date.parse(instant)).map((e) => e.id)).toEqual([
    'open',
    'long',
    'future',
    'later',
  ]);
  expect(events[0].id).toBe('later');
  const expiredSnapshot = jamSnapshot(new Date('2099-01-01T00:00:00Z'));
  expect(expiredSnapshot.events).toEqual([]);
  expect(expiredSnapshot.discovery.listings).toEqual([]);
});

test('jam validation rejects broken identities, translations, URLs and deadlines', () => {
  expect(validateJams()).toEqual([]);
  const mutations: Array<[(data: typeof jamData) => void, string]> = [
    [
      (d) => {
        d.events[1].id = d.events[0].id;
      },
      'duplicate id',
    ],
    [
      (d) => {
        d.events[1].url = d.events[0].url;
      },
      'duplicate URL',
    ],
    [
      (d) => {
        d.events[0].requirements.en = '';
      },
      'missing en',
    ],
    [
      (d) => {
        d.calendars[0].description.ru = '';
      },
      'missing ru',
    ],
    [
      (d) => {
        d.events[0].url = 'https://user:secret@example.com';
      },
      'credential-free HTTPS',
    ],
    [
      (d) => {
        d.calendars[0].url = 'javascript:alert(1)';
      },
      'credential-free HTTPS',
    ],
    [
      (d) => {
        d.events[0].startsAt = '2026-10-16T22:00:00';
      },
      'timestamp with timezone',
    ],
    [
      (d) => {
        d.events[0].endsAt = d.events[0].startsAt;
      },
      'deadline must follow start',
    ],
    [
      (d) => {
        d.events[0].endsAt = '2026-02-30T00:00:00Z';
      },
      'timestamp with timezone',
    ],
    [
      (d) => {
        d.events[0].verifiedAt = '2026-02-30';
      },
      'invalid verifiedAt',
    ],
  ];
  for (const [mutate, error] of mutations) {
    const copy = structuredClone(jamData);
    mutate(copy);
    expect(validateJams(copy).join('\n')).toContain(error);
  }
});

for (const lang of ['ru', 'en'] as const) {
  test(`${lang}: jam discovery, localized source content and keyboard language switch`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${base}/${lang}/`);
    await page.locator('[data-jams-link]').click();
    await expect(page).toHaveURL(`${base}/${lang}/jams/`);
    await expect(
      page.locator('.sidebar a[aria-current="page"]'),
    ).toHaveAttribute('href', `${base}/${lang}/jams/`);
    const now = new Date();
    const { events, discovery } = jamSnapshot(now);
    const combined = currentJams(
      [...events, ...discovery.listings],
      now.getTime(),
    );
    const visible = page.locator('[data-jam]:visible');
    await expect(visible).toHaveCount(Math.min(12, combined.length));
    await expect(page.locator('[data-jam-static]')).toBeHidden();
    await expect(page.locator('[data-jam-count]')).toHaveText(
      String(combined.length),
    );
    expect(
      await visible.evaluateAll((cards) => cards.map((card) => card.id)),
    ).toEqual(combined.slice(0, 12).map((item) => item.id));
    if (combined.length > 12) {
      await page.locator('[data-jam-more]').press('Enter');
      await expect(visible).toHaveCount(Math.min(24, combined.length));
    }
    for (const event of events) {
      const card = page.locator(`[data-jam-id="${event.id}"]`);
      await expect(card.locator('h3')).toHaveText(event.title[lang]);
      await expect(card.locator('.jam-requirements')).toHaveText(
        event.requirements[lang],
      );
      await expect(card.locator('.jam-entry')).toHaveAttribute(
        'href',
        event.url,
      );
      await expect(card.locator('time').nth(1)).toHaveAttribute(
        'datetime',
        event.endsAt,
      );
    }
    await expect(page.locator('[data-jam-calendar]')).toHaveCount(
      jamData.calendars.length,
    );
    await page.locator('[data-language-switch]').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(
      `${base}/${lang === 'ru' ? 'en' : 'ru'}/jams/`,
    );
    if (combined.length > 12) {
      const id = combined[12].id;
      await page.goto(`${base}/${lang}/jams/#${id}`);
      await expect(page.locator(`[data-jam-id="${id}"]`)).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test(`${lang}: combine jam filters by keyboard and clear an empty search`, async ({
    page,
  }) => {
    await fixturePage(page, lang);
    const listings = [
      listing(1, 'Night Shift'),
      {
        ...listing(2, 'Night Sky'),
        startsAt: '2030-01-02T00:00:00Z',
        endsAt: '2030-01-09T00:00:00Z',
      },
      { ...listing(3, 'Night Run'), endsAt: '2030-01-10T00:00:00Z' },
      listing(4, 'Day Shift'),
    ];
    await page.route(jamEndpoint, (route) =>
      route.fulfill({ json: feed(listings) }),
    );
    await page.goto(`${base}/${lang}/jams/`);
    const count = page.locator('[data-jam-count]');
    const search = page.locator('[data-jam-search]');
    const duration = page.locator('[data-jam-duration]');
    const origin = page.locator('[data-jam-origin]');
    const open = page.locator('[data-jam-filter="open"]');
    const titles = page.locator('[data-jam]:visible h3');
    await expect(count).toHaveText('6');
    await search.fill('nIgHt');
    await expect(count).toHaveText('3');
    await open.press('Enter');
    await expect(open).toHaveAttribute('aria-pressed', 'true');
    await expect(titles).toHaveText(['Night Shift', 'Night Run']);
    await duration.selectOption('short');
    await expect(titles).toHaveText(['Night Shift']);
    await duration.selectOption('long');
    await expect(titles).toHaveText(['Night Run']);
    await page.locator('[data-jam-filter="upcoming"]').press('Space');
    await duration.selectOption('week');
    await expect(titles).toHaveText(['Night Sky']);
    await origin.selectOption('editorial');
    await expect(count).toHaveText('0');
    await expect(page.locator('[data-jam-no-match]')).toBeVisible();
    await expect(page.locator('[data-jam-empty]')).toBeHidden();
    await page.locator('[data-jam-reset]').press('Enter');
    await expect(search).toHaveValue('');
    await expect(duration).toHaveValue('all');
    await expect(origin).toHaveValue('all');
    await expect(page.locator('[data-jam-filter="all"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(count).toHaveText('6');
    await expect(page.locator('[data-jam-no-match]')).toBeHidden();
  });

  test(`${lang}: jam calendars and cards fit mobile in both themes`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${base}/${lang}/jams/`);
    for (const theme of ['light', 'dark']) {
      await page.locator(`[data-theme-choice="${theme}"]`).click();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      ).toBe(true);
      await expect(
        page.locator(`.mobile-nav a[href="${base}/${lang}/jams/"]`),
      ).toBeVisible();
    }
    await page.locator('.jams-calendar-jump').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#jam-calendars-title')).toBeInViewport();
  });
}

// Serve the actual page and script with deterministic event fixtures, so these
// regression checks remain meaningful after every curated edition has expired.
function listing(id: number, title: string) {
  return {
    id: `itch-${id}`,
    title,
    url: `https://itch.io/jam/test-${id}`,
    joined: id,
    startsAt: '2029-12-31T00:00:00Z',
    endsAt: '2030-01-02T00:00:00Z',
  };
}

function feed(listings: ReturnType<typeof listing>[], time = instant) {
  const snapshot = jamSnapshot(new Date(time));
  return {
    ...snapshot,
    discovery: {
      ...snapshot.discovery,
      fetchedAt: snapshot.generatedAt,
      listings,
    },
  };
}

async function fixturePage(page: Page, lang = 'ru') {
  await page.clock.install({ time: new Date(Date.parse(instant) - 60_000) });
  await page.clock.pauseAt(new Date(instant));
  await page.route(jamEndpoint, (route) => route.abort());
  await page.route(`**${base}/${lang}/jams/`, async (route) => {
    const response = await route.fetch();
    const $ = load(await response.text());
    $('[data-jam-fetched-at]').attr('datetime', '2029-12-31T00:00:00Z');
    const fixtures = [
      { id: 'expired', startsAt: '2029-12-30T00:00:00Z', endsAt: instant },
      {
        id: 'open',
        startsAt: '2029-12-31T00:00:00Z',
        endsAt: '2030-01-01T00:00:02Z',
      },
      {
        id: 'upcoming',
        startsAt: '2030-01-01T00:00:01Z',
        endsAt: '2030-01-01T00:00:03Z',
      },
    ];
    $('[data-jam-list]').html(
      fixtures
        .map(
          (e) =>
            `<article id="${e.id}" data-jam data-jam-id="${e.id}" data-starts-at="${e.startsAt}" data-ends-at="${e.endsAt}">
              <h3><a class="jam-entry" href="https://itch.io/jam/${e.id}">${e.id}</a></h3>
              <span data-jam-status>Upcoming</span><span data-jam-countdown></span>
            </article>`,
        )
        .join(''),
    );
    await route.fulfill({ response, body: $.html() });
  });
}

test('stale pages discard expired cards at load and transition while left open', async ({
  page,
}) => {
  await fixturePage(page);
  await page.goto(`${base}/ru/jams/`);
  await expect(page.locator('[data-jam-id="expired"]')).toBeHidden();
  await expect(page.locator('[data-jam-count]')).toHaveText('2');
  await expect(
    page.locator('[data-jam-id="upcoming"] [data-jam-status]'),
  ).toHaveText('Скоро старт');
  const countdown = page.locator(
    '[data-jam-id="upcoming"] [data-jam-countdown]',
  );
  await expect(countdown).toHaveText(/До старта.*1/);
  await page.locator('[data-jam-id="open"] a').focus();
  await page.clock.runFor(1000);
  await expect(page.locator('[data-jam-id="open"] a')).toBeFocused();
  await expect(
    page.locator('[data-jam-id="upcoming"] [data-jam-status]'),
  ).toHaveText('Идёт приём работ');
  await expect(countdown).toHaveText(/До конца.*2/);
  await page.clock.runFor(1000);
  await expect(page.locator('[data-jam-id="open"]')).toBeHidden();
  await expect(page.locator('[data-jam-count]')).toHaveText('1');
  await page.clock.runFor(1000);
  await expect(page.locator('[data-jam]:visible')).toHaveCount(0);
  await expect(page.locator('[data-jam-empty]')).toBeVisible();
  await expect(page.locator('[data-jam-count]')).toHaveText('0');
  await expect(page.locator('[data-jam-calendar]')).toHaveCount(
    jamData.calendars.length,
  );
});

test('returning to a suspended tab refreshes deadlines against the current clock', async ({
  page,
}) => {
  await fixturePage(page);
  await page.goto(`${base}/ru/jams/`);
  await page.clock.setSystemTime(new Date('2030-01-01T00:00:04Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  await expect(page.locator('[data-jam]:visible')).toHaveCount(0);
  await expect(page.locator('[data-jam-empty]')).toBeVisible();
});

test('active status filters follow the countdown when a jam starts', async ({
  page,
}) => {
  await fixturePage(page, 'en');
  await page.goto(`${base}/en/jams/`);
  await page.locator('[data-jam-filter="upcoming"]').press('Enter');
  const countdown = page.locator('#upcoming [data-jam-countdown]');
  await expect(countdown).toHaveText(/Starts in.*1/);
  await page.clock.runFor(1000);
  await expect(page.locator('[data-jam-no-match]')).toBeVisible();
  await page.locator('[data-jam-filter="open"]').press('Enter');
  await expect(countdown).toHaveText(/Ends in.*2/);
  await expect(page.locator('[data-jam-count]')).toHaveText('2');
});

test('a direct link can target a later batch in a newer calendar', async ({
  page,
}) => {
  await fixturePage(page, 'en');
  const listings = Array.from({ length: 16 }, (_, i) =>
    listing(i + 1, `Jam ${i + 1}`),
  );
  await page.route(jamEndpoint, (route) =>
    route.fulfill({ json: feed(listings) }),
  );
  await page.goto(`${base}/en/jams/#itch-16`);
  const target = page.locator('#itch-16');
  await expect(target).toBeInViewport();
  const clock = target.locator('[data-jam-countdown]');
  await expect(clock).toHaveText('Ends in 24:00:00');
  await page.clock.runFor(1000);
  await expect(clock).toHaveText('Ends in 23:59:59');
  await page.locator('[data-jam-search]').fill('jam 12');
  await expect(page.locator('[data-jam]:visible h3')).toHaveText(['Jam 12']);
});

test('open pages pick up newer listings, keep filters and survive a failed refresh', async ({
  page,
}) => {
  await fixturePage(page, 'en');
  const first = feed([
    listing(1, 'Moon jam'),
    { ...listing(2, 'Duplicate'), url: 'https://itch.io/jam/open' },
  ]);
  const next = feed(
    [listing(3, 'Moon festival'), listing(4, 'Sun jam')],
    '2030-01-01T00:15:00Z',
  );
  let response: typeof first | undefined = first;
  await page.route(jamEndpoint, (route) =>
    response ? route.fulfill({ json: response }) : route.abort(),
  );
  await page.goto(`${base}/en/jams/`);
  await expect(page.locator('[data-jam-listing]:visible h3')).toHaveText([
    'Moon jam',
  ]);
  await expect(page.locator('#open')).toBeVisible();
  const search = page.locator('[data-jam-search]');
  const origin = page.locator('[data-jam-origin]');
  await search.fill('moon');
  await origin.selectOption('itch');
  const titles = page.locator('[data-jam]:visible h3');
  const interval = 15 * 60_000;
  response = next;
  await page.clock.fastForward(interval);
  await expect(titles).toHaveText(['Moon festival']);
  await expect(page.locator('#itch-3 .jam-entry')).toHaveAttribute(
    'href',
    'https://itch.io/jam/test-3',
  );
  await expect(search).toHaveValue('moon');
  await expect(origin).toHaveValue('itch');
  response = first;
  const stale = page.waitForResponse(jamEndpoint);
  await page.clock.fastForward(interval);
  await (await stale).finished();
  await expect(titles).toHaveText(['Moon festival']);
  response = undefined;
  const failed = page.waitForEvent('requestfailed', (request) =>
    request.url().endsWith('/api/v1/jams.json'),
  );
  await page.clock.fastForward(interval);
  await failed;
  await expect(titles).toHaveText(['Moon festival']);
  await expect(page.locator('[data-jam-count]')).toHaveText('1');
});

test('jam snapshot remains readable if the external script fails to load', async ({
  page,
}) => {
  await page.route('**/*', (route) =>
    route.request().resourceType() === 'script'
      ? route.abort()
      : route.continue(),
  );
  await page.goto(`${base}/en/jams/`);
  await expect(page.locator('[data-jam-static]')).toBeVisible();
  await expect(page.locator('[data-jam-controls]')).toBeHidden();
  const count = Number(await page.locator('[data-jam-count]').innerText());
  await expect(page.locator('[data-jam]:visible')).toHaveCount(count);
});

test('jam build snapshot and calendars remain readable without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
    viewport: { width: 375, height: 812 },
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  for (const lang of ['ru', 'en']) {
    await page.goto(`${base}/${lang}/jams/`);
    const timestamp = await page
      .locator('[data-jam-generated-at]')
      .getAttribute('datetime');
    const { events, discovery } = jamSnapshot(new Date(timestamp!));
    await expect(page.locator('[data-jam]:visible')).toHaveCount(
      events.length + discovery.listings.length,
    );
    await expect(page.locator('[data-jam-listing]:visible')).toHaveCount(
      discovery.listings.length,
    );
    await expect(page.locator('[data-jam-search]')).toBeHidden();
    await expect(page.locator('[data-jam-static]')).toBeVisible();
    await expect(page.locator('[data-jam-calendar]')).toHaveCount(
      jamData.calendars.length,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  }
  await context.close();
});

test('jam JSON and discovery publish a source-aligned current snapshot', async ({
  request,
}) => {
  const response = await request.get(`${base}/api/v1/jams.json`);
  expect(response.ok()).toBe(true);
  const payload = await response.json();
  const snapshot = jamSnapshot(new Date(payload.generatedAt));
  expect(payload).toEqual(snapshot);
  expect(snapshot.discovery.source).toBe('https://itch.io/jams');
  const all = [...snapshot.events, ...snapshot.discovery.listings];
  expect(new Set(all.map((item) => item.id)).size).toBe(all.length);
  expect(new Set(all.map((item) => item.url)).size).toBe(all.length);
  const manifest = await (
    await request.get(`${base}/api/v1/manifest.json`)
  ).json();
  expect(manifest.endpoints.jams).toMatch(/\/api\/v1\/jams.json$/);
  expect(manifest.counts.jams).toBe(snapshot.events.length);
  expect(await (await request.get(`${base}/llms.txt`)).text()).toContain(
    manifest.endpoints.jams,
  );
  const sitemap = await (await request.get(`${base}/sitemap.xml`)).text();
  for (const lang of ['ru', 'en'])
    expect(sitemap).toContain(`${base}/${lang}/jams/`);
});
