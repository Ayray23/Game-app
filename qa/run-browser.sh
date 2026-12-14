#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
VITE_SOCKET_URL=http://127.0.0.1:5000 VITE_USE_EMULATORS=true VITE_FIREBASE_API_KEY=emulator VITE_FIREBASE_PROJECT_ID=demo-gamehub VITE_FIREBASE_AUTH_DOMAIN=localhost VITE_FIREBASE_STORAGE_BUCKET=demo-gamehub.local VITE_FIREBASE_MESSAGING_SENDER_ID=000 VITE_FIREBASE_APP_ID=demo node node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort &
frontend=$!
trap 'kill "$frontend" 2>/dev/null || true' EXIT
for i in {1..100}; do curl -fsS http://127.0.0.1:5173 >/dev/null 2>&1 && break; sleep .2; done
node qa/player.cjs
node qa/browser.cjs
