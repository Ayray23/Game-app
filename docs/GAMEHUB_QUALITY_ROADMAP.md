# GameHub product quality roadmap

## Product principle

A player should open GameHub, understand the next action immediately, start a game quickly, and discover social play naturally. The interface must stay coherent across the home, games, rooms, social features, profile and account screens.

## Phase 1 — First impression and fast start

- [x] Simplify the home around the game catalogue and one obvious primary action.
- [x] Make the primary home action start a Connect Four solo match directly.
- [x] Keep social discovery on the home without adding a second dashboard.
- [x] Add an unobtrusive connection-quality indicator.
- [ ] Verify first-time guest and signed-in journeys on mobile and desktop.
- [ ] Confirm that each game can be reached and started with minimal steps.

**Exit criteria:** a new player can identify a game, understand how to begin, and find friend play without instructions.

## Phase 2 — Gameplay quality

- [x] Add automated regression tests for Connect Four and Tic-Tac-Toe core rules.
- [ ] Test every existing game from start to finish, including rematches and exit/re-entry.
- [ ] Remove delayed, duplicate or lost input behaviour.
- [ ] Make game feedback immediate and consistent (turn, move, score, win, draw, error).
- [x] Reduce expensive Pool rendering work and pixel density on low-end/data-saving devices.
- [x] Remove HexaFall's multi-request PokeAPI startup dependency; load lightweight sprites lazily and keep an emoji fallback.
- [ ] Preserve solo/local play when the multiplayer service is unavailable.

**Exit criteria:** all currently published games complete repeatable end-to-end test runs on low-end Android and desktop.

## Phase 3 — Multiplayer and network reliability

- [x] Introduce a shared network profile for supported browser network hints.
- [x] Make lobby reconnect delays, request timeouts and polling frequency more tolerant of slow links.
- [x] Apply adaptive socket retry settings to the existing online X and O and Connect Four/Pool socket client.
- [x] Bound voice bitrate and prevent the raw PCM relay fallback on detected weak/data-saver connections.
- [x] Expand cached app-shell routes for supported solo game entry points.
- [x] Add acknowledged, idempotent game actions with per-seat duplicate protection for online X and O, Connect Four and Pool.
- [x] Queue unresolved moves and retry the same move ID after reconnect; server returns the original acknowledgement for duplicates.
- [x] Include a room-state version and send an authoritative snapshot when a stale move is rejected.
- [ ] Test disconnect/reconnect during an accepted move on real devices and verify the move appears exactly once.
- [ ] Test host migration, reconnect windows, room cleanup and interrupted submissions.
- [ ] Verify TURN-backed voice across carrier NATs before promising dependable voice on mobile networks.

**Exit criteria:** a dropped connection cannot silently corrupt a match; the client clearly communicates reconnecting, recovered or unavailable states.

## Phase 4 — Social engagement

- [x] Add emulator integration coverage for player discovery, friend requests, accept/decline, blocking, privacy and notifications using separate authenticated test accounts.
- [ ] Complete a live two-account test on separate real devices and networks.
- [ ] Test invitations from home, profile and active game rooms.
- [ ] Verify messages, unread state, notifications and presence after refresh/reconnect.
- [ ] Keep social actions contextual and optional during gameplay.

**Exit criteria:** two real players can discover each other, connect, invite, communicate and play without exposing private information.

## Phase 5 — Retention and final polish

- [x] Add a lightweight player level and milestone achievements in the existing profile, derived from match points and stats without new backend writes.
- [ ] Add and validate a simple return-play goal only after player pilot feedback.
- [ ] Make rewards transparent and avoid intrusive prompts.
- [ ] Test returning-player flows and saved preferences.
- [ ] Complete accessibility, performance, security and responsive checks.
- [ ] Run a small supervised player pilot and fix the highest-impact issues.

**Exit criteria:** players have a clear reason to return and the product is stable enough for a controlled release.

## Network-respect requirements

Network hints such as `navigator.connection.effectiveType`, RTT, downlink and Save-Data are not supported in every browser and are only estimates. GameHub must also react to measured request latency, disconnects and failed acknowledgements.

| Connection | Required behaviour |
| --- | --- |
| Offline | Load the cached app shell and supported solo games after the first successful visit. Clearly mark online-only features unavailable. |
| 2G / very slow | Prioritise text and game controls; avoid background refreshes and large assets; keep online actions small and acknowledged. Voice is best-effort at a low Opus bitrate and must never block the match. |
| 3G / limited | Reduce nonessential requests and visual effects; use low-bitrate WebRTC voice only when stable. Do not send uncompressed PCM voice frames over the game socket. |
| 4G / Wi-Fi | Use normal quality while retaining reconnect, timeout and recovery safeguards. |

### Voice constraints

- WebRTC audio should use the browser's Opus implementation with echo cancellation, noise suppression and automatic gain control where available.
- Initial target send bitrate: 12 kbps on constrained links, 18 kbps on limited links and 28 kbps otherwise. Actual negotiated bitrate must be measured on supported browsers.
- The existing Socket.IO voice relay carries raw mono PCM frames (5,120 bytes every 160 ms, approximately 256 kbps before transport overhead). It is not suitable as a fallback on 2G/3G and must remain disabled there.
- STUN alone does not guarantee connectivity across every mobile carrier NAT. TURN credentials/service configuration and real cross-network tests are required for dependable relay fallback.
- If voice cannot connect, mute or pause voice with a clear message and keep the game usable.

## Required test matrix

- Mobile Android on actual 2G, 3G and 4G connections where available.
- Browser throttling for slow download, high RTT, packet loss and offline mode.
- Network transition during a live match (3G to offline to 4G).
- Two separate player accounts on different mobile networks.
- Voice enabled, muted, disconnected and reconnected while a match continues.
- First visit versus repeat visit with cached assets.
- Desktop and mobile layouts, keyboard access, reduced motion and screen-reader status announcements.

**Release gate:** a green Vercel build is only a build check. Do not merge or deploy to production until the functional, network, voice and real-account tests above have passed and release approval is given.
