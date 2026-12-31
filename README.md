# Bumble Bee Kindle dashboard

A black and white, retro pixel dashboard for a Kindle Paperwhite 4, with a bee companion.
Plain HTML, CSS and JavaScript, with no build step.

It is an example for now: everything shown is made up except the date and time.

| Page | File |
| --- | --- |
| The dashboard | `index.html` |
| Kindle browser test (at `/test`) | `test.html` |

The Kindle's browser is old, so the scripts avoid newer JavaScript and the layout uses tables.
To see it on your computer, download the repository and double-click `index.html`.

## Kindle app (needs a jailbroken Kindle)

The app shows the dashboard as a full screen picture and writes the real battery level on it.
It has not been tried on a Kindle yet.

1. Jailbreak the Kindle.
2. On GitHub, press **Code**, then **Download ZIP**, and unzip it.
3. Plug the Kindle into your computer. Copy the folder `kindle-app/bumblebee` to the top level of the Kindle.
4. Copy the three files inside `kindle-app/documents` into the Kindle's `documents` folder, then eject the Kindle.
5. In the library, tap **Bumble Bee 1 - Test picture and battery**. This works without Wi-Fi.
   The picture appears after about 6 seconds. Turn the Kindle's dark mode off first, or it shows in reverse.
   If the battery number is tiny and in the top corner, the drawing tool (FBInk) was not found.
6. When the test looks right, tap **Bumble Bee 2 - Start dashboard**. It downloads a new picture every hour.

While the dashboard runs, the Kindle's own screens are switched off.
**Tap the X in the corner to get back** (a tap anywhere works). It takes a little while for the home page to return.
If tapping does nothing, hold the power button until the Kindle restarts (about 40 seconds).
Nothing starts by itself. While running, the Kindle stays awake, so the battery drains faster.

Settings are in `config.sh`. The pictures are made by GitHub Actions and saved on the `screen` branch.
To check the app on a computer, run `sh kindle-app/test.sh`.

The news box is real in the Kindle pictures: a BBC UK headline, an IEEE Spectrum robotics or aerospace
story, and weather warnings for South East England from [MeteoAlarm](https://meteoalarm.org). They update hourly.
To check the feed reading, run `node news.js --test`.

The song of the day is real too. Every other day it is a song from Zoe's public Spotify playlists,
and in between it is a new one picked to match them. Scan the code on the screen with the search
camera in the Spotify app to play it. The playlists and the new songs are listed in `song.js`.

Fonts: VT323 and Press Start 2P. Their licences are in `fonts/`.
