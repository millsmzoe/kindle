#!/bin/sh
# Bumble Bee dashboard for a jailbroken Kindle. Usage: bee.sh test|start|stop
# Nothing here starts by itself, so restarting the Kindle always gets you out.
DIR=$(cd "$(dirname "$0")/.." && pwd)
. "$DIR/config.sh"
# Opening a shortcut makes the Kindle repaint its own screen, so wait before drawing over it.
DELAY=${DELAY:-6}
PIDFILE=${PIDFILE:-/tmp/bumblebee.pid}
FBINK=${FBINK:-$(command -v fbink || echo /mnt/us/libkh/bin/fbink)}

battery() {
  b=$(lipc-get-prop com.lab126.powerd battLevel 2>/dev/null) || b=$(gasgauge-info -c 2>/dev/null)
  b=${b%\%}
  case $b in ''|*[!0-9]*) return 1 ;; esac
  echo "$b"
}

# Downloads a new picture, keeping the old one if anything goes wrong.
fetch() {
  tmp=$DIR/pictures/$1.tmp
  if curl -fsS --max-time 30 -o "$tmp" "$PICTURES_URL/$1" && [ "$(dd if="$tmp" bs=1 skip=1 count=3 2>/dev/null)" = PNG ]; then
    mv "$tmp" "$DIR/pictures/$1"
  else
    rm -f "$tmp"
    echo "could not download $1"
  fi
}

show() {
  level=$(battery) || level=
  name=dash.png
  [ -n "$level" ] && [ "$level" -le "$LOW_BATTERY" ] && name=dash-low.png
  eips -c
  eips -f -g "$DIR/pictures/$name"
  text=${level:+$level%}
  if [ -x "$FBINK" ]; then
    "$FBINK" -q -S 4 -X "$BATTERY_X" -Y "$BATTERY_Y" "${text:-?}"
  else
    eips 1 1 "Battery: ${text:-unknown}"
  fi
}

stop() {
  [ -f "$PIDFILE" ] && kill "$(cat "$PIDFILE")" 2>/dev/null
  rm -f "$PIDFILE"
  lipc-set-prop com.lab126.powerd preventScreenSaver 0
}

# shortcut: the Kindle stays awake between refreshes, which uses more battery.
# Add real sleep once the wake-up timer has been tested on this Kindle.
loop() {
  # Stop must also end the wait, not leave it running.
  trap 'kill $! 2>/dev/null; exit' TERM
  sleep "$DELAY" & wait $!
  while :; do
    fetch dash.png
    fetch dash-low.png
    show
    sleep "$REFRESH" & wait $!
  done
}

case $1 in
  test) (sleep "$DELAY"; show) >"$DIR/log.txt" 2>&1 </dev/null & ;;
  start)
    stop
    lipc-set-prop com.lab126.powerd preventScreenSaver 1
    loop >"$DIR/log.txt" 2>&1 &
    echo $! >"$PIDFILE"
    ;;
  stop)
    stop
    eips -c
    eips 1 1 "Bumble Bee stopped."
    ;;
  *) echo "usage: bee.sh test|start|stop"; exit 1 ;;
esac
