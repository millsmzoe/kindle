// Turns index.html into the two pictures the Kindle shows. Run: node render.js <output folder>
// Needs Playwright and ImageMagick.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const news = require('./news');
const song = require('./song');
const weather = require('./weather');

(async () => {
  const out = process.argv[2] || 'kindle-app/bumblebee/pictures';
  const config = fs.readFileSync('kindle-app/bumblebee/config.sh', 'utf8');
  const setting = (name) => Number(config.match(new RegExp('^' + name + '=(\\d+)', 'm'))[1]);
  fs.mkdirSync(out, { recursive: true });
  const lines = await news();
  console.log(lines.join('\n'));
  const today = await song();
  console.log('Song: ' + today.title + ' - ' + today.artist + ' (' + today.from + ')');
  const sky = await weather();
  console.log(['Weather:', sky.temp, sky.words, sky.rain, sky.wind].join(' '));
  const browser = await chromium.launch();
  // 536 x 724 at double size is the Paperwhite 4 screen, 1072 x 1448.
  const page = await browser.newPage({ viewport: { width: 536, height: 724 }, deviceScaleFactor: 2, timezoneId: 'Europe/London' });
  for (const low of [false, true]) {
    await page.goto('file://' + path.resolve('index.html'));
    await page.evaluate(() => document.fonts.ready);
    const slot = await page.evaluate(async ({ low, lines, today, sky }) => {
      // Real news replaces the examples, two lines at most each. textContent: feeds are other people's words.
      const list = document.querySelector('ul');
      list.parentNode.querySelector('h2').textContent = 'NEWS & WARNINGS \u00b7 ' + new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date());
      list.querySelectorAll('li').forEach((li, i) => {
        li.innerHTML = '<div style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:18px"></div>';
        li.firstChild.textContent = lines[i];
        // Fixed heights, so a short headline can't move the battery out from under the Kindle's number.
        li.firstChild.style.cssText += ';line-height:18px;height:' + (i < 2 ? 36 : 18) + 'px';
        li.style.padding = '3px 0';
      });
      const credit = document.createElement('div');
      credit.textContent = 'Warnings: MeteoAlarm';
      credit.style.cssText = 'font-size:13px;text-align:right';
      list.parentNode.appendChild(credit);
      // Real weather replaces the example, and the bee talks about it.
      window.drawSky(sky.icon);
      const temp = document.querySelector('.temp');
      temp.textContent = sky.temp;
      temp.nextElementSibling.innerHTML = '<div></div><div></div><div></div>';
      [sky.words, sky.rain, sky.wind].forEach((words, i) => {
        temp.nextElementSibling.children[i].textContent = words || '\u00a0';
      });
      const source = document.createElement('span');
      source.textContent = 'Open-Meteo.com';
      source.style.cssText = 'float:right;font-size:13px';
      temp.closest('.box').prepend(source);
      document.querySelector('.bubble').lastChild.textContent = sky.bee;
      // Make room: the other boxes give up a little padding.
      document.querySelectorAll('.box').forEach((box) => { box.style.paddingTop = box.style.paddingBottom = '5px'; });
      document.querySelector('.top td[align=center]').textContent = '* REMINDER IS AN EXAMPLE *';
      // The song, and in place of the button a Spotify code: scan it with the Spotify app's camera.
      const listen = document.querySelector('.listen');
      const box = listen.closest('.box');
      box.querySelector('h2').textContent = 'SONG OF THE DAY \u00b7 ' + today.from;
      box.querySelector('table').style.tableLayout = 'fixed';
      const cells = box.querySelectorAll('td');
      cells[0].style.width = '50px';
      cells[2].style.width = '184px';
      cells[1].innerHTML = '<div></div><div></div>';
      [today.title, today.artist].forEach((words, i) => {
        cells[1].children[i].textContent = words;
        cells[1].children[i].style.cssText = 'overflow:hidden;white-space:nowrap;text-overflow:ellipsis;line-height:22px;height:22px';
      });
      const code = new Image(176, 44);
      code.style.cssText = 'display:block;margin-left:auto';
      code.src = 'https://scannables.scdn.co/uri/plain/png/ffffff/black/640/spotify:track:' + today.id;
      listen.replaceWith(code);
      // No code is better than a broken picture.
      await code.decode().catch(() => { code.style.visibility = 'hidden'; });
      // It can't keep time either, so the corner holds the close button instead.
      // A tap anywhere closes the dashboard; the X is there to say so.
      document.getElementById('time').innerHTML = '<span style="position:absolute;top:3px;right:8px;border:3px solid #000;padding:2px 4px;font-size:12px">X</span>';
      const cell = document.querySelector('.battery').closest('td').nextElementSibling;
      cell.textContent = '';
      cell.style.width = '70px';
      // The icon is left empty: the Kindle fills it to the real level.
      document.querySelector('.battery div').style.width = '0';
      if (low) document.querySelector('.bubble').innerHTML = '<div class="hello">Bzz...<br>So sleepy</div>Battery low. Charge me!';
      const r = cell.getBoundingClientRect();
      const icon = document.querySelector('.battery').getBoundingClientRect();
      // 3px border and 2px padding on each side.
      const bar = { BAR_X: (icon.left + 5) * 2, BAR_Y: (icon.top + 5) * 2, BAR_WIDTH: (icon.width - 10) * 2, BAR_HEIGHT: (icon.height - 10) * 2 };
      return { bar, x: r.left * 2, y: (r.top + r.height / 2) * 2, height: document.body.scrollHeight };
    }, { low, lines, today, sky });
    assert(slot.height <= 724, 'page is too tall for the screen: ' + slot.height);
    assert(Math.abs(setting('BATTERY_X') - slot.x) <= 12 && Math.abs(setting('BATTERY_Y') + 16 - slot.y) <= 12,
      'set BATTERY_X=' + Math.round(slot.x) + ' BATTERY_Y=' + Math.round(slot.y - 16) + ' in config.sh');
    for (const [name, value] of Object.entries(slot.bar)) assert(setting(name) === Math.round(value), 'set ' + name + '=' + Math.round(value) + ' in config.sh');
    const file = path.join(out, low ? 'dash-low.png' : 'dash.png');
    await page.screenshot({ path: file });
    // The Kindle wants plain 8-bit greyscale with no transparency.
    execFileSync('convert', [file, '-colorspace', 'Gray', '-depth', '8', '-define', 'png:color-type=0', file]);
  }
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
