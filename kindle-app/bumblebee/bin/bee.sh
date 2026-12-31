#!/bin/sh
# Bumble Bee dashboard for a jailbroken Kindle. Usage: bee.sh test|start|stop
# The Kindle's own screens stay on underneath, so the picture is redrawn often to stay on top.
# Tap the screen to close it. Never switch those screens off: on a real Kindle they didn't come back.
DIR=$(cd "$(dirname "$0")/.." && pwd)
. "$DIR/config.sh"
# Opening a shortcut makes the Kindle repaint its own screen, so wait before drawing over it.
DELAY=${DELAY:-2}
PIDFILE=${PIDFILE:-/tmp/bumblebee.pid}
INPUT=${INPUT:-/dev/input/event*}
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

# "show" flashes the screen clean first; "show quiet" redraws without flashing.
show() {
  level=$(battery) || level=
  name=dash.png
  [ -n "$level" ] && [ "$level" -le "$LOW_BATTERY" ] && name=dash-low.png
  if [ "$1" = quiet ]; then
    eips -g "$DIR/pictures/$name"
  else
    eips -f -g "$DIR/pictures/$name"
  fi
  text=${level:+$level%}
  if [ -x "$FBINK" ]; then
    "$FBINK" -q -S 4 -X "$BATTERY_X" -Y "$BATTERY_Y" "${text:-?}"
    # Fill the battery icon to match. A width of 0 would mean "whole screen" to FBInk, so skip it.
    fill=$((BAR_WIDTH * ${level:-0} / 100))
    [ "$fill" -gt 0 ] && "$FBINK" -q -B BLACK -k "top=$BAR_Y,left=$BAR_X,width=$fill,height=$BAR_HEIGHT"
  else
    eips 1 1 "Battery: ${text:-unknown}"
  fi
}

stop() {
  [ -f "$PIDFILE" ] && [ "$(cat "$PIDFILE")" != $$ ] && kill "$(cat "$PIDFILE")" 2>/dev/null
  rm -f "$PIDFILE"
  lipc-set-prop com.lab126.powerd preventScreenSaver 0
}

# shortcut: the Kindle stays awake between refreshes, which uses more battery.
# Add real sleep once the wake-up timer has been tested on this Kindle.
loop() {
  # Stop must also end the wait, not leave it running.
  trap 'kill $! 2>/dev/null; exit' TERM
  # No second flash straight after opening: the first download is drawn quietly.
  mode=quiet
  while :; do
    fetch dash.png
    fetch dash-low.png
    show $mode
    mode=full
    # The Kindle may still be painting its own screen just after opening.
    sleep 3 & wait $!
    show quiet
    waited=0
    while [ "$waited" -lt "$REFRESH" ]; do
      sleep "$REDRAW" & wait $!
      waited=$((waited + REDRAW))
      show quiet
    done
  done
}

case $1 in
  test) (sleep "$DELAY"; show) >"$DIR/log.txt" 2>&1 </dev/null & ;;
  start)
    stop
    lipc-set-prop com.lab126.powerd preventScreenSaver 1
    # A separate session, so it outlives the shortcut and can be ended all at once.
    $(command -v setsid) sh "$DIR/bin/bee.sh" run >"$DIR/log.txt" 2>&1 </dev/null &
    echo $! >"$PIDFILE"
    ;;
  run)
    trap '' HUP
    sleep "$DELAY"
    show
    # The dashboard has its own process group (see start), so "kill 0" ends all of it and nothing else.
    trap 'trap "" TERM; kill 0; [ "$(cat "$PIDFILE" 2>/dev/null)" = $$ ] && stop; lipc-set-prop com.lab126.appmgrd start app://com.lab126.booklet.home; exit' TERM
    loop &
    loop_pid=$!
    sleep 1 # so the tap that opened the app does not close it
    # The first touch or button press closes the dashboard. $INPUT is unquoted to expand the *.
    for device in $INPUT; do
      (dd if="$device" of=/dev/null bs=64 count=1 2>/dev/null && echo "closed by $device" && kill -TERM $$) &
    done
    wait "$loop_pid"
    ;;
  stop) stop ;;
  *) echo "usage: bee.sh test|start|stop"; exit 1 ;;
esac
