export function openSession({
  socket,
  call,
  id,
  onState,
  onEnd,
  predict,
  reconcile,
  interpolate,
}) {
  let sequence = 0,
    version = -1,
    closed = false,
    frames = [],
    inputs = [];
  function receive(packet) {
    if (closed || packet.id !== id || packet.version <= version) return;
    version = packet.version;
    sequence = Math.max(sequence, packet.acknowledged ?? -1);
    inputs = inputs.filter((x) => x.seq > packet.acknowledged);
    frames = [...frames.slice(-31), packet];
    const state = reconcile ? reconcile(packet.state, inputs) : packet.state;
    onState(state, packet);
  }
  function dispose() {
    closed = true;
    socket.off('match:state', receive);
    socket.off('match:end', end);
    socket.off('connect', restore);
    frames = [];
    inputs = [];
  }
  function end(packet) {
    if (packet.id === id) {
      dispose();
      onEnd?.(packet);
    }
  }
  async function restore() {
    try {
      receive(await call('match:snapshot', { id }));
    } catch (error) {
      if (!closed) end({ id, error });
    }
  }
  socket.on('match:state', receive);
  socket.on('match:end', end);
  socket.on('connect', restore);
  const ready = restore();
  return {
    ready,
    dispose,
    async input(input) {
      await ready;
      if (closed || !socket.connected || inputs.length >= 64)
        throw Error('Session unavailable');
      const item = { id, input, seq: ++sequence };
      inputs.push(item);
      try {
        predict?.(item);
        await call('match:input', item);
      } catch (error) {
        inputs = inputs.filter((x) => x !== item);
        await restore();
        throw error;
      }
    },
    sample(at) {
      const right = frames.findIndex((x) => x.at >= at);
      if (right <= 0 || !interpolate)
        return frames[right < 0 ? frames.length - 1 : right]?.state;
      const a = frames[right - 1],
        b = frames[right];
      return interpolate(
        a.state,
        b.state,
        (at - a.at) / Math.max(1, b.at - a.at),
      );
    },
    async exit() {
      try {
        await call('match:cancel');
      } finally {
        dispose();
      }
    },
  };
}
