/** @typedef {{ startsAt: string, endsAt: string }} JamTime */

/** @param {JamTime} event @param {number} [now] */
export function jamStatus(event, now = Date.now()) {
  const start = Date.parse(event.startsAt);
  const end = Date.parse(event.endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= now)
    return 'closed';
  return start > now ? 'upcoming' : 'open';
}

/** @template {JamTime} T @param {T[]} events @param {number} [now] */
export function currentJams(events, now = Date.now()) {
  return events
    .filter((event) => jamStatus(event, now) !== 'closed')
    .sort((a, b) => {
      const aOpen = jamStatus(a, now) === 'open';
      const bOpen = jamStatus(b, now) === 'open';
      if (aOpen !== bOpen) return aOpen ? -1 : 1;
      return (
        Date.parse(aOpen ? a.endsAt : a.startsAt) -
        Date.parse(bOpen ? b.endsAt : b.startsAt)
      );
    });
}

/** @param {'ru' | 'en'} lang */
export function jamFormatters(lang) {
  const locale = lang === 'ru' ? 'ru-RU' : 'en-GB';
  /** @type {Intl.DateTimeFormatOptions} */
  const date = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  };
  /** @type {Intl.DateTimeFormatOptions} */
  const time = { ...date, hour: '2-digit', minute: '2-digit' };
  const day = new Intl.DateTimeFormat(locale, date);
  const minutes = new Intl.DateTimeFormat(locale, time);
  const seconds = new Intl.DateTimeFormat(locale, {
    ...time,
    second: '2-digit',
  });
  const numbers = new Intl.NumberFormat(locale);
  return {
    /** @param {string} value */
    date: (value) => day.format(new Date(value)),
    /** @param {string} value */
    time(value) {
      const instant = new Date(value);
      return (instant.getUTCSeconds() ? seconds : minutes).format(instant);
    },
    /** @param {number} count */
    joined: (count) =>
      lang === 'ru'
        ? `Участников: ${numbers.format(count)}`
        : `${numbers.format(count)} joined`,
  };
}
