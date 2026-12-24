// Seat keys and unsent moves survive a refresh or an accidentally closed tab.
// The server decides who owns a seat; this module only presents what it has.
const HOLD_LIMIT_MS = 10 * 60 * 1000; // longer than the server's longest seat hold
const seatPrefix = (kind) => 'gamehub_seat_' + kind + '_';
const roomKey = (kind) => 'gamehub_room_' + kind;
const movesKey = (kind) => 'gamehub_moves_' + kind;

function read(area, key) {
  try { return JSON.parse(globalThis[area].getItem(key)); } catch { return null; }
}
function write(area, key, value) {
  try {
    if (value === null) globalThis[area].removeItem(key);
    else globalThis[area].setItem(key, JSON.stringify(value));
  } catch { /* storage blocked: recovery is simply unavailable */ }
}
const fresh = (item) => item && Date.now() - item.savedAt < HOLD_LIMIT_MS;

// sessionStorage holds this tab's own seat (used on refresh). localStorage holds
// the latest seat per room, so a tab closed by accident can be recovered.
export function saveSeat(kind, seat, roomId) {
  const record = { seat, roomId, savedAt: Date.now() };
  write('localStorage', seatPrefix(kind) + roomId, record);
  write('sessionStorage', roomKey(kind), record);
}

/** This tab's seat, else the seat last saved for the room, else the latest one. */
export function findSeat(kind, wantedRoom = '') {
  const own = read('sessionStorage', roomKey(kind));
  if (fresh(own) && (!wantedRoom || own.roomId === wantedRoom)) return own;
  if (wantedRoom) {
    const record = read('localStorage', seatPrefix(kind) + wantedRoom);
    return fresh(record) ? record : null;
  }
  try {
    const records = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key.startsWith(seatPrefix(kind))) records.push(read('localStorage', key));
    }
    return records.filter(fresh).sort((a, b) => b.savedAt - a.savedAt)[0] || null;
  } catch {
    return null;
  }
}

/** Removes only the seat given, never one another tab has saved since. */
export function clearSeat(kind, roomId, seat) {
  if (read('localStorage', seatPrefix(kind) + roomId)?.seat === seat) write('localStorage', seatPrefix(kind) + roomId, null);
  write('sessionStorage', roomKey(kind), null);
}

/** Unsent moves, shared by tabs so that a reopened one can finish delivery. */
export function moveStore(kind) {
  const all = () => (read('localStorage', movesKey(kind)) || []).filter(fresh);
  const put = (items) => write('localStorage', movesKey(kind), items.length ? items : null);
  return {
    add: ({ id, event, payload, slot }) => put([...all().filter((m) => m.id !== id), { id, event, payload, slot, savedAt: Date.now() }]),
    remove: (id) => put(all().filter((m) => m.id !== id)),
    // The slot keeps two players on one device from sending each other's moves.
    list: (roomId, slot) => all().filter((m) => m.payload?.roomId === roomId && m.slot === slot),
  };
}

const randomId = () => globalThis.crypto?.randomUUID?.() || 'tab-' + Math.random().toString(36).slice(2, 14);
let tabPromise;
/**
 * One id per tab, kept across refreshes. A duplicated tab copies sessionStorage,
 * so a Web Lock tells the copy to take a new id.
 */
export function claimTabId() {
  tabPromise ??= (async () => {
    const stored = read('sessionStorage', 'gamehub_tab');
    const hold = (id) => new Promise((resolve) => {
      const locks = globalThis.navigator?.locks;
      if (!locks) return resolve(true);
      locks.request('gamehub_tab_' + id, { ifAvailable: true }, (lock) => {
        resolve(Boolean(lock));
        return lock ? new Promise(() => {}) : undefined;
      }).catch(() => resolve(true));
    });
    let id = stored || randomId();
    if (!(await hold(id))) { id = randomId(); await hold(id); }
    write('sessionStorage', 'gamehub_tab', id);
    return id;
  })();
  return tabPromise;
}

/**
 * Owns one socket's seat. Socket.IO asks for auth on every (re)connect, so an
 * expired Firebase token is never replayed; a rejected one is refreshed once.
 */
export function createMatchSession(socket, { kind, getToken, wantedRoom = '', onNotice = () => {} }) {
  const record = findSeat(kind, wantedRoom);
  let seat = record?.seat, roomId = record?.roomId || '';
  // elsewhere: another tab or device is playing this seat, so leave its record be.
  let force = false, retried = false, takeover = false, elsewhere = false;
  const handlers = {};
  const on = (event, handler) => { handlers[event] = handler; socket.on(event, handler); };
  const forget = () => {
    if (!elsewhere) clearSeat(kind, roomId, seat);
    seat = undefined;
    roomId = '';
    elsewhere = false;
  };

  socket.auth = async (send) => {
    let token = null, tab;
    try { token = (await getToken(force)) || null; } catch { /* connect as signed out */ }
    try { tab = await claimTabId(); } catch { /* server treats it as unknown */ }
    force = false;
    send({ recoverSeat: true, token, seat, tab, takeover });
  };
  const entered = ({ roomId: id }) => {
    roomId = id;
    elsewhere = false;
    if (seat) saveSeat(kind, seat, id);
    onNotice(null);
  };
  on('roomCreated', entered);
  on('roomJoined', entered);
  // The key arrives just before the room confirmation, which saves it.
  on('seatKey', (key) => { seat = key; });
  on('game-state', (state) => { if (seat && !elsewhere && state.roomId === roomId) saveSeat(kind, seat, roomId); });
  on('connect', () => { retried = false; takeover = false; });
  on('seatConflict', () => { elsewhere = true; onNotice('conflict'); });
  on('seatTaken', () => { elsewhere = true; onNotice('taken'); });
  on('serverRestarting', () => onNotice('restarting'));
  on('seatExpired', () => { forget(); onNotice(null); });
  on('disconnect', (reason) => {
    // The server closed the socket itself, so Socket.IO will not retry on its own.
    if (reason === 'io server disconnect' && !elsewhere) socket.connect();
  });
  on('connect_error', (error) => {
    if (error?.message !== 'AUTH_INVALID' || retried) return;
    retried = true;
    force = true;
    socket.connect();
  });

  return {
    /** True while there is a seat to resume, even if another tab holds it. */
    hasSeat: () => Boolean(seat),
    takeOver() {
      // The other tab may have been issued a newer key than ours.
      seat = read('localStorage', seatPrefix(kind) + roomId)?.seat || seat;
      takeover = true;
      socket.disconnect();
      socket.connect();
    },
    /** Leave the other tab's seat alone and continue as a separate player. */
    startFresh() {
      write('sessionStorage', roomKey(kind), null);
      seat = undefined;
      roomId = '';
      elsewhere = false;
      onNotice(null);
    },
    /** The player left on purpose, so nothing should be recovered. */
    leave: forget,
    dispose() {
      for (const [event, handler] of Object.entries(handlers)) socket.off(event, handler);
    },
  };
}
