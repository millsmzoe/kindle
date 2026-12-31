#!/bin/sh
# Checks bee.sh on a computer, with pretend Kindle commands. Run: sh kindle-app/test.sh
set -e
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
cp -r "$(dirname "$0")/bumblebee" "$T/app"
mkdir "$T/bin"
for cmd in eips lipc-set-prop initctl; do
  printf '#!/bin/sh\necho "%s $*" >>"%s/calls"\n' "$cmd" "$T" >"$T/bin/$cmd"
done
printf '#!/bin/sh\necho "$LEVEL"\n' >"$T/bin/lipc-get-prop"
printf '#!/bin/sh\nexit 1\n' >"$T/bin/curl"
chmod +x "$T/bin/"*
export PATH="$T/bin:$PATH" PIDFILE="$T/pid" FBINK="$T/none" DELAY=0 INPUT="$T/touch"
mkfifo "$INPUT"
run() { : >"$T/calls"; sh "$T/app/bin/bee.sh" "$1"; sleep 1; }
has() { grep -q -- "$1" "$T/calls" || { echo "FAIL: expected $1"; cat "$T/calls"; exit 1; }; }

export LEVEL=80; run test; has 'pictures/dash.png'; has 'Battery: 80%'
export LEVEL=20; run test; has 'pictures/dash-low.png'
export LEVEL=oops; run test; has 'Battery: unknown'
export LEVEL=80
# With FBInk, the icon is filled to the battery level, and never with a zero width.
printf '#!/bin/sh\necho "fbink $*" >>"%s/calls"\n' "$T" >"$T/bin/fakeink"; chmod +x "$T/bin/fakeink"
export FBINK="$T/bin/fakeink"
export LEVEL=50; run test; has 'width=48,'
export LEVEL=0; run test
if grep -q -- ' -k ' "$T/calls"; then echo "FAIL: drew an empty bar"; exit 1; fi
export FBINK="$T/none" LEVEL=80
cp "$T/app/pictures/dash.png" "$T/before.png"
run start; sleep 1; has 'preventScreenSaver 1'; has 'pictures/dash.png'; has 'pictures/dash.png'
cmp "$T/before.png" "$T/app/pictures/dash.png"   # a failed download keeps the old picture
pid=$(cat "$PIDFILE"); run stop; has 'preventScreenSaver 0'; 
sleep 1
# A finished process can linger as "Z" until the computer tidies it away.
if ps -o stat= -p "$pid" | grep -qv Z; then echo "FAIL: still running after stop"; exit 1; fi
# A touch ends the dashboard and brings the Kindle's screens back.
run start; sleep 1; pid=$(cat "$PIDFILE"); : >"$T/calls"
echo tap >"$INPUT"; sleep 1
has 'booklet.home'; has 'preventScreenSaver 0'
if ps -o stat= -g "$pid" | grep -qv Z; then echo "FAIL: still running after a tap"; exit 1; fi

# The Kindle's screens must never be switched off.
if grep -q initctl "$T/app/bin/bee.sh"; then echo "FAIL: bee.sh touches the Kindle's screens"; exit 1; fi
# It keeps redrawing, without flashing, so the home screen can't stay on top.
sed -i 's/^REDRAW=.*/REDRAW=1/' "$T/app/config.sh"
run start; sleep 3; has 'eips -g'; run stop

# Each book-like shortcut must run a command that exists.
for f in "$(dirname "$0")"/documents/*.sh; do
  cmd=$(sed -n 's|^sh /mnt/us/bumblebee/bin/bee.sh ||p' "$f")
  case $cmd in test|start|stop) ;; *) echo "FAIL: bad shortcut $f"; exit 1 ;; esac
done
echo "All checks passed."
