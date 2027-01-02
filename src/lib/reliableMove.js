const makeId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'move_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 18);
};

/**
 * Keeps a move pending until the server confirms it. After a disconnect it
 * retries the exact same moveId, allowing the server to safely deduplicate a
 * move whose acknowledgement was lost in transit.
 */
export function createReliableMoveSender(socket, { timeoutMs = 15000, onStatus = () => {}, store = null, joinEvents = [] } = {}) {
  const pending = new Map();
  let disposed = false;
  // With joinEvents, nothing is sent until the server confirms the seat.
  let seated = joinEvents.length === 0;
  let slot;
  const settle = (entry) => {
    pending.delete(entry.id);
    clearTimeout(entry.timer);
    store?.remove(entry.id);
  };

  const notify = (entry, state, detail = '') => {
    try { onStatus({ moveId: entry.id, state, detail }); } catch { /* UI errors must not stop retries */ }
  };

  const transmit = async (entry) => {
    if (disposed || !pending.has(entry.id) || entry.sending) return;
    if (!socket.connected || !seated) {
      notify(entry, 'waiting');
      return;
    }

    clearTimeout(entry.timer);
    entry.sending = true;
    entry.attempts += 1;
    const token = ++entry.token;
    notify(entry, 'sending');

    try {
      const reply = await socket
        .timeout(timeoutMs)
        .emitWithAck(entry.event, { ...entry.payload, moveId: entry.id });

      if (disposed || token !== entry.token || !pending.has(entry.id)) return;
      if (reply?.ok === true) {
        settle(entry);
        notify(entry, 'confirmed', reply);
        return;
      }
      if (['MOVE_REJECTED', 'NOT_IN_ROOM', 'INVALID_MOVE_ID'].includes(reply?.error)) {
        settle(entry);
        notify(entry, 'rejected', reply.error);
        return;
      }
      throw new Error('Move acknowledgement was incomplete');
    } catch {
      if (disposed || token !== entry.token || !pending.has(entry.id)) return;
      entry.sending = false;
      notify(entry, 'waiting');
      // Never strand a pending move: the server deduplicates by moveId.
      if (socket.connected) {
        entry.timer = setTimeout(() => transmit(entry), Math.min(1500 * entry.attempts, 4500));
      }
    }
  };

  const flush = () => {
    for (const entry of pending.values()) {
      entry.sending = false;
      entry.token += 1;
      clearTimeout(entry.timer);
      void transmit(entry);
    }
  };
  const joined = ({ roomId, slot: assigned }) => {
    seated = true;
    slot = assigned;
    // Moves saved before a refresh or closure keep their original identifier.
    for (const saved of store?.list(roomId, slot) || []) {
      if (!pending.has(saved.id)) pending.set(saved.id, { ...saved, attempts: 0, token: 0, sending: false, timer: null });
    }
    flush();
  };
  const disconnected = () => {
    if (joinEvents.length) seated = false;
    for (const entry of pending.values()) {
      entry.token += 1;
      entry.sending = false;
      clearTimeout(entry.timer);
      notify(entry, 'waiting');
    }
  };

  socket.on('connect', flush);
  socket.on('disconnect', disconnected);
  for (const event of joinEvents) socket.on(event, joined);

  return {
    send(event, payload) {
      const id = makeId();
      const entry = { id, event, payload, attempts: 0, token: 0, sending: false, timer: null };
      pending.set(id, entry);
      store?.add({ ...entry, slot });
      void transmit(entry);
      return id;
    },
    /** Discard moves for a seat that is gone. Returns how many were lost. */
    clear() {
      const count = pending.size;
      for (const entry of [...pending.values()]) { entry.token += 1; settle(entry); }
      return count;
    },
    /** Stop sending but keep the saved copy, because another tab owns it now. */
    release() {
      for (const entry of pending.values()) { entry.token += 1; clearTimeout(entry.timer); }
      pending.clear();
    },
    dispose() {
      disposed = true;
      socket.off('connect', flush);
      socket.off('disconnect', disconnected);
      for (const event of joinEvents) socket.off(event, joined);
      for (const entry of pending.values()) clearTimeout(entry.timer);
      pending.clear();
    },
  };
}
