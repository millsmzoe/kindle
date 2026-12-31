// Headlines and weather warnings for the Kindle picture. Self-check: node news.js --test
const UK_NEWS = 'https://feeds.bbci.co.uk/news/uk/rss.xml';
const SCIENCE_NEWS = ['https://spectrum.ieee.org/feeds/topic/robotics.rss', 'https://spectrum.ieee.org/feeds/topic/aerospace.rss'];
// MeteoAlarm republishes official warnings and allows reuse with credit.
const WARNINGS = 'https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-united-kingdom';
const REGION = 'South East England';

function text(block, tag) {
  const found = block.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>'));
  if (!found) return '';
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return found[1].replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, code) => code[0] !== '#' ? named[code] || all
      : String.fromCodePoint(Number(code[1] === 'x' ? '0' + code.slice(1) : code.slice(1))))
    .trim();
}

const blocks = (xml, tag) => xml.match(new RegExp('<' + tag + '>[\\s\\S]*?</' + tag + '>', 'g')) || [];

const headlines = (xml) => blocks(xml, 'item')
  .map((item) => ({ title: text(item, 'title'), date: Date.parse(text(item, 'pubDate')) || 0 }))
  .filter((item) => item.title);

function warnings(xml, now) {
  // Anything that is not the feed must not read as "no warnings".
  if (!xml.includes('<feed')) throw new Error('not a warnings feed');
  const time = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)).replace(',', '');
  const lines = blocks(xml, 'entry')
    .filter((e) => text(e, 'cap:areaDesc').includes(REGION) && text(e, 'cap:status') === 'Actual'
      && text(e, 'cap:message_type') !== 'Cancel' && Date.parse(text(e, 'cap:expires')) > now)
    .sort((a, b) => Date.parse(text(a, 'cap:onset')) - Date.parse(text(b, 'cap:onset')))
    .map((e) => text(e, 'cap:event') + (Date.parse(text(e, 'cap:onset')) > now
      ? ' from ' + time(text(e, 'cap:onset')) : ' until ' + time(text(e, 'cap:expires'))));
  return [...new Set(lines)];
}

async function get(url) {
  const reply = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!reply.ok) throw new Error(url + ' answered ' + reply.status);
  return reply.text();
}

// Never throws: a feed that fails says so on screen instead of showing old or made-up news.
async function news(now = Date.now()) {
  const failed = (e) => { console.error(e.message); return null; };
  const uk = await get(UK_NEWS).then((xml) => headlines(xml)[0], failed);
  const science = (await Promise.all(SCIENCE_NEWS.map((url) => get(url).then(headlines, failed))))
    .flatMap((list) => list || []).sort((a, b) => b.date - a.date)[0];
  const alerts = await get(WARNINGS).then((xml) => warnings(xml, now)).catch(failed);
  return [
    uk ? 'BBC: ' + uk.title : 'UK news unavailable',
    science ? 'IEEE: ' + science.title : 'Science news unavailable',
    !alerts ? 'Weather warnings unavailable'
      : !alerts.length ? 'No weather warnings'
      : alerts[0] + (alerts.length > 1 ? ' (+' + (alerts.length - 1) + ' more)' : ''),
  ];
}

module.exports = news;

if (require.main === module && process.argv[2] === '--test') {
  const assert = require('assert');
  const now = Date.parse('2026-12-31T14:00:00Z');
  assert.deepStrictEqual(headlines('<rss><item><title><![CDATA[A & B]]></title></item><item><title>C &amp; D&#x27;s</title></item></rss>').map((h) => h.title), ['A & B', "C & D's"]);
  const entry = (area, event, onset, expires) => `<entry><cap:areaDesc>${area}</cap:areaDesc><cap:event>${event}</cap:event><cap:status>Actual</cap:status><cap:message_type>Alert</cap:message_type><cap:onset>${onset}</cap:onset><cap:expires>${expires}</cap:expires></entry>`;
  const feed = '<feed xmlns="x">'
    + entry('Wales | London &amp; South East England', 'Yellow snow warning', '2027-01-01T03:00:00+00:00', '2027-01-01T15:00:00+00:00')
    + entry('Grampian', 'Yellow ice warning', '2026-12-31T09:00:00+00:00', '2027-01-01T11:00:00+00:00')
    + entry('London &amp; South East England', 'Old warning', '2026-12-30T00:00:00+00:00', '2026-12-31T00:00:00+00:00') + '</feed>';
  assert.deepStrictEqual(warnings(feed, now), ['Yellow snow warning from Fri 03:00']);
  assert.deepStrictEqual(warnings('<feed></feed>', now), []);
  assert.throws(() => warnings('<html>blocked</html>', now));
  console.log('News checks passed.');
}
