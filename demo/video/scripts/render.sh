#!/usr/bin/env bash
# Bundles, then renders the demo film into out/worth-it-demo.mp4.
# Remotion needs chrome-headless-shell; set BROWSER to one already on this machine to skip its download.
set -e
cd "$(dirname "$0")/.."
rm -rf build && npx remotion bundle src/index.ts --out-dir build --log=error
mkdir -p out
npx remotion render build Demo out/worth-it-demo.mp4 --codec=h264 --crf=18 --audio-bitrate=256k --log=error ${BROWSER:+--browser-executable="$BROWSER"}
echo "done out/worth-it-demo.mp4"
