#!/usr/bin/env bash
# Run inside `firebase emulators:exec`, with the server checked out in ./server.
set -euo pipefail
cd "$(dirname "$0")/.."
node qa/rules.cjs
FIREBASE_PROJECT_ID=demo-gamehub FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
  CLIENT_ORIGIN=http://127.0.0.1:5173,http://localhost:5173 PORT=5000 PAYSTACK_SECRET_KEY=sk_test_mock \
  node -r ./server/qa/paystackMock.cjs server/server.js &
server=$!
VITE_SOCKET_URL=http://localhost:5000 VITE_USE_EMULATORS=true VITE_FIREBASE_API_KEY=emulator VITE_FIREBASE_PROJECT_ID=demo-gamehub \
  VITE_FIREBASE_AUTH_DOMAIN=localhost VITE_FIREBASE_STORAGE_BUCKET=demo-gamehub.local VITE_FIREBASE_MESSAGING_SENDER_ID=000 VITE_FIREBASE_APP_ID=demo \
  node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort &
frontend=$!
trap 'kill "$server" "$frontend" 2>/dev/null || true' EXIT
for i in {1..100}; do curl -fsS http://127.0.0.1:5173 >/dev/null 2>&1 && curl -fsS http://127.0.0.1:5000/health >/dev/null 2>&1 && break; sleep .2; done
node qa/signed-in.cjs
