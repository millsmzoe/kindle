// Weather for the Kindle picture, from Open-Meteo (free, no key, credit required). Self-check: node weather.js --test
// Worthing.
const URL = 'https://api.open-meteo.com/v1/forecast?latitude=50.818&longitude=-0.372&timezone=Europe%2FLondon'
  + '&current=temperature_2m,weather_code,wind_speed_10m&daily=precipitation_probability_max&forecast_days=1&wind_speed_unit=mph';

// WMO weather codes: [highest code, words, icon]
const SKIES = [[0, 'Clear', 'clear'], [2, 'Sunny spells', 'partly'], [3, 'Cloudy', 'cloud'], [48, 'Foggy', 'cloud'],
  [57, 'Drizzle', 'rain'], [67, 'Rain', 'rain'], [77, 'Snow', 'snow'], [82, 'Showers', 'rain'], [86, 'Snow showers', 'snow'],
  [99, 'Thunder', 'rain']];

function read(data) {
  const now = data.current;
  const chance = data.daily.precipitation_probability_max[0];
  if (![now.temperature_2m, now.weather_code, now.wind_speed_10m, chance].every(Number.isFinite)) throw new Error('weather is incomplete');
  const [, words, icon] = SKIES.find(([max]) => now.weather_code <= max);
  const temp = Math.round(now.temperature_2m);
  const bee = icon === 'snow' ? 'Snow! Wrap up warm.' : icon === 'rain' ? 'Wet out. Take a brolly!'
    : temp < 10 ? 'Chilly one. Take a coat!' : temp >= 22 ? 'Warm one. Drink water!' : 'Nice day for a buzz!';
  return { temp: temp + '\u00b0C', words, icon, rain: 'Rain ' + chance + '%', wind: 'Wind ' + Math.round(now.wind_speed_10m) + ' mph', bee };
}

// Never throws: if the forecast fails the screen says so instead of showing made-up weather.
async function weather() {
  try {
    const reply = await fetch(URL, { signal: AbortSignal.timeout(20000) });
    if (!reply.ok) throw new Error('answered ' + reply.status);
    return read(await reply.json());
  } catch (e) {
    console.error('weather: ' + e.message);
    return { temp: '--', words: 'Weather', icon: 'none', rain: 'unavailable', wind: '', bee: 'Have a lovely day!' };
  }
}

module.exports = weather;

if (require.main === module && process.argv[2] === '--test') {
  const assert = require('assert');
  const data = (code, temp) => ({ current: { temperature_2m: temp, weather_code: code, wind_speed_10m: 13.6 }, daily: { precipitation_probability_max: [20] } });
  assert.deepStrictEqual(read(data(2, 7.4)), { temp: '7\u00b0C', words: 'Sunny spells', icon: 'partly', rain: 'Rain 20%', wind: 'Wind 14 mph', bee: 'Chilly one. Take a coat!' });
  assert.strictEqual(read(data(61, 15)).bee, 'Wet out. Take a brolly!');
  assert.strictEqual(read(data(95, 15)).words, 'Thunder');
  assert.throws(() => read(data(0, null)));
  console.log('Weather checks passed.');
}
