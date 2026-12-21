import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { getNetworkProfile } from '../lib/networkProfile';
const address =
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.DEV
    ? 'http://localhost:5000'
    : 'https://game-server-1-sxiw.onrender.com');
export const events = {
  snapshot: 'hub:v1:snapshot',
  create: 'hub:v1:room:create',
  join: 'hub:v1:room:join',
  leave: 'hub:v1:room:leave',
  ready: 'hub:v1:room:ready',
  chat: 'hub:v1:chat:send',
  state: 'hub:v1:room:state',
};
export function useHub(user) {
  const [socket, setSocket] = useState(null),
    [status, setStatus] = useState('Connecting'),
    [room, setRoom] = useState(null);
  const [rooms, setRooms] = useState([]),
    [admin, setAdmin] = useState(false),
    [latency, setLatency] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!user) return;
    let active = true;
    const network = getNetworkProfile();
    const client = io(address.replace(/\/$/, '') + '/hub', {
      autoConnect: false,
      reconnectionDelay: network.reconnectDelay,
      reconnectionDelayMax: network.reconnectDelayMax,
      reconnectionDelayMax: 10000,
      auth: (callback) =>
        user
          .getIdToken()
          .then((token) => {
            if (active) callback({ token });
          })
          .catch(() => {
            if (active) callback({});
          }),
    });
    setSocket(client);
    const ping = async () => {
      if (!client.connected) return;
      const start = performance.now();
      try {
        await client.timeout(network.requestTimeoutMs).emitWithAck('hub:ping', {});
        if (active) setLatency(Math.round(performance.now() - start));
      } catch {
        if (active) setLatency(null);
      }
    };
    client.on('connect', async () => {
      setStatus('Connected');
      setError('');
      try {
        const result = await client
          .timeout(8000)
          .emitWithAck(events.snapshot, {});
        if (active && result.ok) {
          setRoom(result.value.room);
          setRooms(result.value.rooms);
          setAdmin(result.value.admin);
        }
      } catch {
        if (active)
          setError('Could not restore your lobby. Reconnect to retry.');
      }
      void ping();
    });
    client.on('disconnect', (reason) => {
      if (active) {
        setStatus('Disconnected');
        setLatency(null);
        if (reason === 'io server disconnect') client.connect();
      }
    });
    client.on('connect_error', (e) => {
      setStatus('Disconnected');
      setError(e.message);
    });
    client.on('hub:room:delta', (delta) =>
      setRoom((previous) => {
        if (
          !previous ||
          previous.id !== delta.id ||
          previous.version >= delta.version
        )
          return previous;
        return {
          ...previous,
          version: delta.version,
          messages: [...previous.messages.slice(-49), delta.message],
        };
      }),
    );
    client.on(events.state, setRoom);
    client.on('hub:discovery', setRooms);
    client.connect();
    const timer = setInterval(ping, network.pingIntervalMs);
    return () => {
      active = false;
      clearInterval(timer);
      client.removeAllListeners();
      client.disconnect();
    };
  }, [user]);
  const call = useCallback(
    async (event, data = {}) => {
      if (!socket?.connected) throw new Error('Reconnect before trying again.');
      const reply = await socket.timeout(getNetworkProfile().requestTimeoutMs).emitWithAck(event, data);
      if (!reply.ok) throw new Error(reply.error || 'Request failed');
      return reply.value;
    },
    [socket],
  );
  return { socket, status, room, rooms, admin, latency, error, setError, call };
}
