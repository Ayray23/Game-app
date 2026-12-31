import React, { useCallback, useEffect, useRef, useState } from 'react';

const AUDIO_CONSTRAINTS = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  channelCount: 1,
};

export default function Voice({ hub, run, targetUid = null }) {
  const { socket, call, room } = hub;
  const [speakers, setSpeakers] = useState({});
  const [enabled, setEnabled] = useState(false);
  const [muted, setMuted] = useState(false);
  const [pending, setPending] = useState(null);
  const [active, setActive] = useState('');
  const [outgoing, setOutgoing] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Voice off');
  const stream = useRef(null);
  const peers = useRef(new Map());
  const mounted = useRef(false);
  const activeRef = useRef('');
  const outgoingRef = useRef('');
  const restartLocks = useRef(new Set());

  useEffect(() => { activeRef.current = active; }, [active]);
  useEffect(() => { outgoingRef.current = outgoing; }, [outgoing]);

  const send = useCallback((event, data) => {
    if (!socket?.connected) return Promise.reject(new Error('Reconnecting voice…'));
    return call(event, data);
  }, [socket, call]);

  const dropPeer = useCallback((id) => {
    const peer = peers.current.get(id);
    if (!peer) return;
    peers.current.delete(id);
    clearTimeout(peer.disconnectTimer);
    peer.pc.ontrack = null;
    peer.pc.onicecandidate = null;
    peer.pc.onconnectionstatechange = null;
    peer.pc.close();
    peer.audio.pause();
    peer.audio.srcObject = null;
    restartLocks.current.delete(id);
  }, []);

  const stopVoice = useCallback((stopTracks = true) => {
    for (const id of [...peers.current.keys()]) dropPeer(id);
    if (stopTracks) {
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
      setEnabled(false);
      setMuted(false);
      setStatus('Voice off');
    }
    setSpeakers({});
  }, [dropPeer]);

  const signalPeer = useCallback(async (id, data) => {
    await send('voice:signal', { to: id, data });
  }, [send]);

  const restartPeer = useCallback(async (id, peer) => {
    if (restartLocks.current.has(id) || !stream.current || !socket?.connected) return;
    if (peer.restartAttempts >= 2) {
      setStatus('Voice connection is struggling. Trying relay recovery…');
      return;
    }
    restartLocks.current.add(id);
    peer.restartAttempts += 1;
    try {
      peer.pc.restartIce?.();
      await peer.pc.setLocalDescription(await peer.pc.createOffer({ iceRestart: true }));
      await signalPeer(id, { type: 'offer', description: peer.pc.localDescription });
      setStatus('Restoring voice connection…');
    } catch {
      if (peer.restartAttempts >= 2) setStatus('Voice could not reconnect. Leave and rejoin voice.');
    } finally {
      restartLocks.current.delete(id);
    }
  }, [socket, signalPeer]);

  const makePeer = useCallback((id, iceServers) => {
    const existing = peers.current.get(id);
    if (existing) return existing;
    const pc = new RTCPeerConnection({
      iceServers,
      iceCandidatePoolSize: 4,
      bundlePolicy: 'balanced',
    });
    const audio = new Audio();
    audio.autoplay = true;
    audio.playsInline = true;
    const peer = { pc, audio, ice: [], restartAttempts: 0, disconnectTimer: null };
    peers.current.set(id, peer);
    stream.current?.getTracks().forEach((track) => {
      const sender = pc.addTrack(track, stream.current);
      if (track.kind === 'audio') {
        const tune = async () => {
          try {
            const params = sender.getParameters();
            params.encodings = params.encodings?.length ? params.encodings : [{}];
            params.encodings[0].maxBitrate = 32000;
            params.encodings[0].priority = 'high';
            await sender.setParameters(params);
          } catch { /* Older browsers may not expose audio sender tuning. */ }
        };
        void tune();
      }
    });
    pc.ontrack = (event) => {
      audio.srcObject = event.streams[0];
      audio.play().then(() => setStatus('Voice connected')).catch(() => {
        setStatus('Tap the page once to allow voice playback.');
      });
    };
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        void signalPeer(id, { type: 'ice', candidate: event.candidate.toJSON() }).catch(() => {});
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        clearTimeout(peer.disconnectTimer);
        peer.restartAttempts = 0;
        setStatus('Voice connected');
      } else if (pc.connectionState === 'disconnected') {
        setStatus('Voice signal weak — reconnecting…');
        clearTimeout(peer.disconnectTimer);
        peer.disconnectTimer = setTimeout(() => {
          if (pc.connectionState === 'disconnected') void restartPeer(id, peer);
        }, 3500);
      } else if (pc.connectionState === 'failed') {
        void restartPeer(id, peer);
      }
    };
    return peer;
  }, [restartPeer, signalPeer]);

  useEffect(() => {
    mounted.current = true;
    let signalJobs = Promise.resolve();
    const roster = (rows) => run(async () => {
      if (!stream.current) return;
      const ids = new Set(rows.map((player) => player.id));
      for (const id of peers.current.keys()) if (!ids.has(id)) dropPeer(id);
      const iceServers = await send('voice:ice', {});
      for (const { id } of rows) {
        if (id === socket.id || peers.current.has(id) || socket.id > id) continue;
        const peer = makePeer(id, iceServers);
        await peer.pc.setLocalDescription(await peer.pc.createOffer());
        await signalPeer(id, { type: 'offer', description: peer.pc.localDescription });
      }
    });
    const onSignal = (packet) => {
      signalJobs = signalJobs.then(async () => {
        if (!stream.current || !packet?.from || !packet.data) return;
        const iceServers = await send('voice:ice', {});
        const peer = makePeer(packet.from, iceServers);
        const { pc } = peer;
        const data = packet.data;
        if (data.type === 'ice') {
          if (pc.remoteDescription) await pc.addIceCandidate(data.candidate);
          else peer.ice.push(data.candidate);
          return;
        }
        if (!['offer', 'answer'].includes(data.type)) return;
        await pc.setRemoteDescription(data.description);
        for (const candidate of peer.ice.splice(0)) await pc.addIceCandidate(candidate);
        if (data.type === 'offer') {
          await pc.setLocalDescription(await pc.createAnswer());
          await signalPeer(packet.from, { type: 'answer', description: pc.localDescription });
        }
      }).catch(() => setStatus('Voice signal interrupted — retrying…'));
    };
    const onRosterTalking = ({ id, label, speaking }) =>
      setSpeakers((old) => ({ ...old, [id]: speaking ? label : null }));
    const onIncoming = (data) => setPending(data);
    const onAccepted = ({ id }) => { setPending(null); setActive(id); setOutgoing(''); };
    const onEnded = () => {
      setActive('');
      setOutgoing('');
      setPending(null);
      stopVoice(true);
    };
    const onDisconnect = () => {
      for (const id of [...peers.current.keys()]) dropPeer(id);
      if (stream.current) setStatus('Network changed — restoring voice…');
    };
    const onConnect = () => run(async () => {
      if (!stream.current) return;
      try {
        await send('voice:join', { callId: activeRef.current });
        setStatus('Reconnected — finding your voice partner…');
      } catch {
        if (activeRef.current) {
          setActive('');
          setStatus('Call ended during network reconnect. Start a new call.');
        } else setStatus('Voice could not rejoin. Tap rejoin voice.');
        stopVoice(true);
      }
    });
    const listeners = {
      'voice:roster': roster,
      'voice:signal': onSignal,
      'voice:talking': onRosterTalking,
      'voice:ended': onEnded,
      'call:incoming': onIncoming,
      'call:accepted': onAccepted,
      'call:ended': onEnded,
      disconnect: onDisconnect,
      connect: onConnect,
    };
    Object.entries(listeners).forEach(([event, handler]) => socket?.on(event, handler));
    return () => {
      mounted.current = false;
      Object.entries(listeners).forEach(([event, handler]) => socket?.off(event, handler));
      stopVoice(true);
    };
  }, [socket, run, send, makePeer, signalPeer, dropPeer, stopVoice]);

  const join = () => run(async () => {
    setBusy(true);
    setStatus('Checking voice network…');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone is unavailable in this browser.');
      const iceServers = await send('voice:ice', {});
      const media = await navigator.mediaDevices.getUserMedia({
        audio: AUDIO_CONSTRAINTS,
        video: false,
      });
      stream.current = media;
      await send('voice:join', { callId: activeRef.current });
      setEnabled(true);
      setMuted(false);
      setStatus(iceServers.some((server) => String(server.urls).startsWith('turn')) ? 'Voice ready — relay fallback available' : 'Voice ready — direct connection only');
    } catch (error) {
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
      setStatus(error.message || 'Could not start voice. Check microphone permission.');
      throw error;
    } finally {
      setBusy(false);
    }
  });

  const leave = () => run(async () => {
    try { await send('voice:leave', {}); } finally { stopVoice(true); }
  });

  if (!room && !pending && !active && !targetUid) return null;
  return (
    <section className="voice-panel" aria-label="Voice chat">
      <h2>{active ? 'Private voice call' : 'Voice chat'}</h2>
      {pending && (
        <p role="status">Incoming voice call
          <button onClick={() => run(() => send('call:accept', { id: pending.id }))}>Accept</button>
          <button onClick={() => run(() => send('call:end', { id: pending.id }))}>Decline</button>
        </p>
      )}
      {!pending && targetUid && !active && !outgoing && !enabled && (
        <button disabled={busy} onClick={() => run(async () => {
          setBusy(true);
          try { const id = await send('call:start', { target: targetUid }); setOutgoing(id); }
          finally { setBusy(false); }
        })}>{busy ? 'Calling…' : 'Call opponent'}</button>
      )}
      {outgoing && !active && (
        <p role="status">Calling opponent…
          <button onClick={() => run(() => send('call:end', { id: outgoing }))}>Cancel</button>
        </p>
      )}
      {!pending && (
        enabled ? (
          <div className="party-actions">
            <button onClick={() => {
              stream.current?.getAudioTracks().forEach((track) => { track.enabled = muted; });
              setMuted((value) => !value);
            }}>{muted ? 'Unmute' : 'Mute'}</button>
            <button onClick={leave}>Leave voice</button>
          </div>
        ) : (
          <button disabled={busy || !socket?.connected} onClick={join}>
            {busy ? 'Connecting voice…' : active ? 'Join private call' : 'Join voice chat'}
          </button>
        )
      )}
      <small role="status" aria-live="polite">{status}</small>
      <small aria-live="polite">
        {Object.values(speakers).filter(Boolean).join(', ')}
        {Object.values(speakers).some(Boolean) ? ' speaking' : ''}
      </small>
      {active && <button onClick={() => run(() => send('call:end', { id: active }))}>End call</button>}
    </section>
  );
}
