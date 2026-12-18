#!/bin/sh
set -e
'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' --headless --user-data-dir="$PWD/../chrome-check" --no-first-run --disable-extensions --disable-background-networking --window-size=820,460 --screenshot="$PWD/brand.png" --dump-dom "file://$PWD/brand.html" >brand.out 2>brand.log
node hi.js
