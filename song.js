// Song of the day for the Kindle picture. Self-check: node song.js --test
const { createHash } = require('crypto');
// Zoe's public playlists (spotify.com/user/tsd7bb8uida65t3dkplxbsfor). Add new playlist ids here.
const PLAYLISTS = `5dtx75ocX6m5xynWMI0CeI 1NMrisYPFH46a2NsHCqAEP 2dhM8AqCAowpQFkAMS7Edq 72ZI226ocre5ZT5W6GNBbo
74S8iu8H7jwBtPPzWzf5JZ 6nBSp4LhyQxewPu6bHD3WS 0YWihImU3GUJA9MQ63oNMM 0NzbPMTWk0bcxuH4NDSB78 0gnZ3whXYxPT5ir0ZhzGCx
1SwiKtB5QVIp3caubQCiSQ 4ZrE3wzIcm4pI82V8KwglH 4L7ynWM47U9G2KVRBOnf6q 4n0H9nrNQxyuNZ4VfK1zQH 4qWIZADgMLtL30T9Dgqb2S
2XupTXIB6vPMMsDCOAfLgE`.split(/\s+/);

// Picked by Claude to match the playlists: id|title|artist. Edit freely.
const SIMILAR = `0AbLbcwTwrdfNhTe8LVOBp|Thirteen|Big Star
7pdmBld4yW3WIUkrxHyb5r|Northern Sky|Nick Drake
6fvIzrJ6boUDFF19fH4S2s|Gotta Get Up|Harry Nilsson
5248GQLJjBofZRaSocbdix|The Kiss|Judee Sill
0lHZqyRXGbuXGF7Ba4aH4M|I Saw The Light|Todd Rundgren
2MYidPOz5NHAtKUySTzbwx|Paul|Big Thief
1c2meJL1RaGILGSw9Lnj0P|Chosen to Deserve|Wednesday
4hJ5jWbqstdYt555NhdtNk|She's Leaving You|MJ Lenderman
4PwWESSlTwzvw9B7bmtTLS|anything|Adrianne Lenker
51EMSRpNm9Rg5rGViVCczv|Andromeda|Weyes Blood
2yQZb6olDzx2fAe184gxvr|Corner Of My Eye|The Lemon Twigs
5DRnssBoVo8e7uAQZkNT8O|Runner|Alex G
0K2CHcTWmYFFEFpyWoWwKk|Daylight Matters|Cate Le Bon
06lw2dBFqdXhAErz7Xz9Zs|The Barrel|Aldous Harding
5WbfFTuIldjL9x7W6y5l7R|Kingston|Faye Webster
0dpyzcT3RMNNSd2xKBf35I|Be Sweet|Japanese Breakfast
3p84R45PM75ngq8XRoe45o|Nothing Matters|The Last Dinner Party
7iqAuZe5yS0suLQcFfVK39|Chaise Longue|Wet Leg
1z4mpBfMogTVDgYIFHyH8S|My Golden Years|The Lemon Twigs
5B6Kjha6RRIMWGN7zGsAaT|So Hot You're Hurting My Feelings|Caroline Polachek
2MvvoeRt8NcOXWESkxWn3g|Ribs|Lorde
6aqNCrRA7vs7v6QvRpI50t|Dancing On My Own|Robyn
3FMQnxcc6FcPscLeLqtW5S|If I Needed You|Townes Van Zandt
0rq6hS5hn4lLWLedk7CtpE|Some Misunderstanding|Gene Clark
7DK9shWJm361lm1ks32axt|She|Gram Parsons
4049hr5UsNQEFInx9HpMI4|Paris 1919|John Cale
64DkUADFBHKvEjEbh0cXcl|May I|Kevin Ayers
6jaT3wEcPJSVkkGcEEp7s6|Diamond Day|Vashti Bunyan
7vfih9HPftqMG5BK3ghsoz|Parallelograms|Linda Perhacs
3YSxvuWd7V5ksIChrhfUzd|Sunday Mornin'|Margo Guryan
1pFW15iEBxmnyKHtATJg5r|This Will Be Our Year|The Zombies
6utiXjyN4dWoMNEZa2skxn|Walk Away Renee|The Left Banke
6mM3QPK502fHwOYaj6ELmm|Goin' Back|The Byrds
0zK545STj6P7qbFSpCK9pp|No Matter What|Badfinger
2RlgNHKcydI9sayD2Df2xp|Mr. Blue Sky|Electric Light Orchestra
5wnIDrgujfOoHAHXVRpUMF|Right Down the Line|Gerry Rafferty
5o1A41I6NmEVRKVib0Rslo|Living Without You|Randy Newman
43IYZ1zQpbXXWhGQEgjAjb|Who Knows Where The Time Goes?|Fairport Convention
6aBUnkXuCEQQHAlTokv9or|This Must Be the Place|Talking Heads
3x0iCzjgf0v9lnwvAhU9P2|Venus|Television
5IvNtkmJoWpfcmUdfieQca|Streets of Your Town|The Go-Betweens
3QVtDnXU5zqGWxWDFBMiDj|Gold Soundz|Pavement
16IztSceEWOlXzNQXKqOoi|Depreston|Courtney Barnett
7lC4mFmC4yHqoGmWCl6hwk|Soft Stud|Black Belt Eagle Scout
2JTXw66YfzTRqFtWfdWkMV|Glasgow|Jockstrap
0QZwfrjDdVGKjKfIzopBfL|The World's Biggest Paving Slab|English Teacher
3EOpdjNYbystkxrXPONn2i|Starstruck|Sorry`.split('\n').map((line) => {
  const [id, title, artist] = line.split('|');
  return { id, title, artist };
});

// shortcut: reads the public embed player, which needs no key but Spotify may change it;
// if every playlist stops loading, move to the official Spotify API.
function tracks(html) {
  const data = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  const list = data && JSON.parse(data[1]).props.pageProps.state?.data?.entity?.trackList;
  if (!list) throw new Error('no track list on the page');
  return list.filter((t) => t.uri.startsWith('spotify:track:'))
    .map((t) => ({ id: t.uri.slice(14), title: t.title, artist: t.subtitle.replace(/\u00a0/g, ' ') }));
}

// One song a day: a song from the playlists, then a new one, and so on.
function pick(own, date) {
  const day = Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(date)) / 864e5;
  const mine = day % 2 === 0 && own.length > 0;
  const list = mine ? own : SIMILAR;
  // A scrambled score per song per day: the pick only moves if that song goes, not when one playlist fails to load.
  const score = (s) => createHash('md5').update(s.id + day).digest('hex');
  return { ...list.reduce((best, s) => (score(s) < score(best) ? s : best)), from: mine ? 'YOUR PLAYLISTS' : 'NEW FOR YOU' };
}

// Never throws: with no playlists it picks from the new songs.
async function song(now = new Date()) {
  const lists = await Promise.all(PLAYLISTS.map(async (id) => {
    try {
      const reply = await fetch('https://open.spotify.com/embed/playlist/' + id, { signal: AbortSignal.timeout(20000) });
      if (!reply.ok) throw new Error('answered ' + reply.status);
      return tracks(await reply.text());
    } catch (e) {
      console.error('playlist ' + id + ': ' + e.message);
      return [];
    }
  }));
  const own = [...new Map(lists.flat().map((t) => [t.id, t])).values()];
  console.log('Songs read from playlists: ' + own.length);
  return pick(own, now);
}

module.exports = song;

if (require.main === module && process.argv[2] === '--test') {
  const assert = require('assert');
  const page = '<script id="__NEXT_DATA__" type="application/json">' + JSON.stringify({ props: { pageProps: { state: { data: { entity: { trackList: [
    { uri: 'spotify:track:abc', title: 'T', subtitle: 'A,\u00a0B' }, { uri: 'spotify:episode:x', title: 'Pod', subtitle: 'P' }] } } } } } }) + '</script>';
  assert.deepStrictEqual(tracks(page), [{ id: 'abc', title: 'T', artist: 'A, B' }]);
  assert.throws(() => tracks('<html>blocked</html>'));
  const own = [{ id: 'mine' }];
  const days = [new Date('2027-01-01T12:00Z'), new Date('2027-01-02T12:00Z')].map((d) => pick(own, d).from).sort();
  assert.deepStrictEqual(days, ['NEW FOR YOU', 'YOUR PLAYLISTS']);
  assert.strictEqual(pick([], new Date('2027-01-01T12:00Z')).from, 'NEW FOR YOU');
  assert(SIMILAR.every((s) => /^\w{22}$/.test(s.id) && s.title && s.artist));
  console.log('Song checks passed.');
}
