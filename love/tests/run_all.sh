#!/usr/bin/env bash
# All headless checks. Needs luajit; the playthroughs also need love 11.5 + xvfb-run (Linux).
#   tests/run_all.sh          unit tests + running-game playthrough
#   tests/run_all.sh --all    + every mode's playthrough (about 12 minutes)
set -e
cd "$(dirname "$0")/.."
(cd systems && luajit ../tests/test_classifier.lua && luajit ../tests/test_warmup.lua)
for t in test_game test_road test_cutrig test_rig test_arabic test_modes test_proportions; do luajit tests/$t.lua; done
if command -v love >/dev/null && command -v xvfb-run >/dev/null; then
  export ALSOFT_DRIVERS=null SDL_AUDIODRIVER=dummy
  modes="body"; [ "$1" = "--all" ] && modes="body warmup family dance dance2 exercise sing sing2"
  for m in $modes; do
    xvfb-run -a -s "-screen 0 1280x720x24" love . --test=$m >/dev/null 2>&1 && echo "PLAYTHROUGH $m OK" || { echo "PLAYTHROUGH $m FAILED (see autotest-report.txt in the LÖVE save folder)"; exit 1; }
  done
fi
echo "ALL TESTS PASSED"
