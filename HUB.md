# GameHub player workspace

[Preview](https://game-app-git-feature-hub-foundation-raymond-s-projects-ac2c129d.vercel.app/) · [Backend handover and release checklist](https://github.com/Ayray23/Game-server/blob/feature/hub-foundation/docs/HUB_FOUNDATION.md)

Use the dashboard for existing games, rankings and profile history. Open Party lobby at /hub. Sign in, open Profile and save a unique handle. Search for another registered handle under Friends. Accept the request in Notifications, create a private party, and invite the friend. Friends can join voice after granting microphone access.

## Configuration

In [Vercel settings](https://vercel.com/raymond-s-projects-ac2c129d/game-app/settings/environment-variables) select Preview and branch feature/hub-foundation. Set these variables using the staging Firebase web app.

| Vite key | Firebase web configuration |
| --- | --- |
| VITE_FIREBASE_API_KEY | apiKey |
| VITE_FIREBASE_AUTH_DOMAIN | authDomain |
| VITE_FIREBASE_PROJECT_ID | projectId |
| VITE_FIREBASE_STORAGE_BUCKET | storageBucket |
| VITE_FIREBASE_MESSAGING_SENDER_ID | messagingSenderId |
| VITE_FIREBASE_APP_ID | appId |
| VITE_GOOGLE_SIGN_IN | true only after the provider is enabled |
| VITE_SOCKET_URL | https://gamehub-foundation-staging.onrender.com |

Rebuild the preview after updating settings. Use a staging-only Firebase login to deploy rules and the composite match index. Confirm the explicit project ID is the staging project before running the command.

    npx firebase-tools deploy --only firestore:rules,firestore:indexes --project STAGING_PROJECT_ID

Run npm ci, npm run lint, npm run build and npm audit. For local browser QA install Chromium with npx playwright install chromium and follow the server emulator procedure. The browser script uses disposable accounts and test media. Production settings previously used unprefixed web keys. Confirm the VITE_FIREBASE_* names before any approved cutover.

## Future game integration

1. Define a server-owned manifest in Game-server/src/hub/games.js. Supply id, name, description, thumbnail, category, platforms, minPlayers, maxPlayers, modes, multiplayer, spectators, matchmaking, network, available, version, assets and a /play/<id> path. Add a trusted adapter through GameRegistry.register. For matchmaking specify players, teamSize and ratingWindow. Advertise only implemented capabilities.
2. Implement create, input, snapshot and dispose. Validate actions, legality and bounds on the server. Return an outcome containing winnerUid, with null for a draw, only when final. The SDK persists the verified result and updates rankings once. Use src/hub/simulation.js for tick rate, adaptive sends, a bounded rewind buffer and an optional binary encoder. Define game-specific physics and lag policy in the adapter.
3. Add a default React component in src/games/<id>/entry.jsx. Vite discovers and lazy-loads it. The platform prop supplies user, socket, call, sessionId and openSession. Use platform.call for the shared social and room APIs. Subscribe to openSession with onState, onEnd and optional predict, reconcile and interpolate callbacks. Await ready before sending input. Use sample for buffered rendering, exit for deliberate departure and dispose on unmount.
4. For a future Three.js or React Three Fiber scene, load GLB assets on demand, cap device pixel ratio on mobile, feature-detect WebGPU and retain a WebGL fallback. Dispose geometry, textures, animation frames and physics worlds on exit. Add Rapier only when a game needs it.
5. Exercise fixtures for invalid actions, membership, reconnect, duplicate sequence IDs and outcome retries. Test low-bandwidth and physical devices before enabling a game. Existing legacy games retain their own routes. The SDK has no new playable game or validated movement model.
