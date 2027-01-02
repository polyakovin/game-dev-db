export const jamCalendar = 'https://itch.io/jams';

function utc(value) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() ===
      (value.includes('.') ? value : value.slice(0, -1) + '.000Z')
  );
}

export function isJamListing(item) {
  return (
    typeof item?.id === 'string' &&
    /^itch-[1-9]\d*$/.test(item.id) &&
    typeof item.title === 'string' &&
    item.title.length > 0 &&
    item.title.length <= 160 &&
    item.title === item.title.trim() &&
    !/[<>\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(item.title) &&
    typeof item.url === 'string' &&
    /^https:\/\/itch\.io\/jam\/[a-z0-9-]+$/.test(item.url) &&
    utc(item.startsAt) &&
    utc(item.endsAt) &&
    Date.parse(item.startsAt) < Date.parse(item.endsAt) &&
    Number.isSafeInteger(item.joined) &&
    item.joined >= 0 &&
    Object.keys(item).length === 6
  );
}

/** @returns {value is typeof import('../data/jam-listings.json')} */
export function isJamDiscovery(value) {
  if (
    value?.source !== jamCalendar ||
    !utc(value.fetchedAt) ||
    !Array.isArray(value.listings) ||
    value.listings.length > 60 ||
    Object.keys(value).length !== 3
  )
    return false;

  const ids = new Set();
  const urls = new Set();
  for (const item of value.listings) {
    if (!isJamListing(item) || ids.has(item.id) || urls.has(item.url))
      return false;
    ids.add(item.id);
    urls.add(item.url);
  }
  return true;
}
