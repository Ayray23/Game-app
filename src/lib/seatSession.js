// Keeps a reconnect seat key for this tab only, so a browser refresh can
// recover the match. sessionStorage is never shared with other tabs or sites.
const keyFor = (kind) => 'gamehub_seat_' + kind;

export function saveSeat(kind, seat, roomId = '') {
  try { sessionStorage.setItem(keyFor(kind), JSON.stringify({ seat, roomId })); } catch { /* private mode: recovery is simply unavailable */ }
}

/** Returns the saved key, unless the page was opened for a different room. */
export function loadSeat(kind, wantedRoom = '') {
  try {
    const value = JSON.parse(sessionStorage.getItem(keyFor(kind)));
    if (typeof value?.seat !== 'string') return null;
    if (wantedRoom && value.roomId !== wantedRoom) return null;
    return value.seat;
  } catch {
    return null;
  }
}

export function clearSeat(kind) {
  try { sessionStorage.removeItem(keyFor(kind)); } catch { /* storage unavailable */ }
}

/**
 * Socket.IO calls this on every (re)connect, so an expired Firebase token is
 * never replayed. A rejected token is force-refreshed once, then reconnected.
 */
export function tokenAuth(socket, getToken, seat) {
  const session = { seat: seat || undefined };
  let force = false, retried = false;
  socket.auth = async (send) => {
    let token = null;
    try { token = (await getToken(force)) || null; } catch { /* connect as signed out */ }
    force = false;
    send({ recoverSeat: true, token, seat: session.seat });
  };
  const connected = () => { retried = false; };
  const failed = (error) => {
    if (error?.message !== 'AUTH_INVALID' || retried) return;
    retried = true;
    force = true;
    socket.connect();
  };
  socket.on('connect', connected);
  socket.on('connect_error', failed);
  session.dispose = () => {
    socket.off('connect', connected);
    socket.off('connect_error', failed);
  };
  return session;
}
