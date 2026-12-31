import React, { useEffect, useRef, useState } from 'react';
export default function Voice({ hub, run, targetUid = null }) {
  const { socket, call } = hub;
  const ice = useRef([]);
  const [speakers, setSpeakers] = useState({});
  const stream = useRef(null),
    peers = useRef(new Map()),
    mounted = useRef(true);
  const [enabled, setEnabled] = useState(false),
    [muted, setMuted] = useState(false),
    [pending, setPending] = useState(null),
    [active, setActive] = useState(''),
    [outgoing, setOutgoing] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    mounted.current = true;
    const list = peers.current;
    function drop(id) {
      const p = list.get(id);
      if (p) {
        list.delete(id);
        p.pc.onconnectionstatechange = null;
        p.pc.close();
        p.audio.srcObject = null;
      }
    }
    function stop() {
      for (const id of list.keys()) drop(id);
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      setEnabled(false);
      setMuted(false);
      setSpeakers({});
    }
    function peer(id) {
      if (list.has(id)) return list.get(id);
      const pc = new RTCPeerConnection({ iceServers: ice.current });
      const audio = new Audio(),
        p = { pc, audio, ice: [] };
      list.set(id, p);
      stream.current
        ?.getTracks()
        .forEach((t) => pc.addTrack(t, stream.current));
      pc.ontrack = (e) => {
        audio.srcObject = e.streams[0];
        run(() => audio.play());
      };
      pc.onicecandidate = (e) => {
        if (e.candidate)
          run(() =>
            call('voice:signal', {
              to: id,
              data: { type: 'ice', candidate: e.candidate },
            }),
          );
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') {
          drop(id);
          hub.setError('Voice connection failed. Leave and rejoin to retry.');
        }
      };
      return p;
    }
    const roster = (rows) =>
      run(async () => {
        if (!stream.current) return;
        setSpeakers((values) =>
          Object.fromEntries(
            Object.entries(values).filter(([id]) =>
              rows.some((p) => p.id === id),
            ),
          ),
        );
        for (const id of list.keys())
          if (!rows.some((p) => p.id === id)) drop(id);
        for (const { id } of rows)
          if (id !== socket.id && socket.id < id && !list.has(id)) {
            const { pc } = peer(id);
            await pc.setLocalDescription(await pc.createOffer());
            await call('voice:signal', {
              to: id,
              data: { type: 'offer', description: pc.localDescription },
            });
          }
      });
    const signal = ({ from, data }) =>
      run(async () => {
        if (!stream.current) return;
        const p = peer(from),
          pc = p.pc;
        if (data.type === 'ice') {
          if (pc.remoteDescription) await pc.addIceCandidate(data.candidate);
          else p.ice.push(data.candidate);
          return;
        }
        await pc.setRemoteDescription(data.description);
        for (const candidate of p.ice.splice(0))
          await pc.addIceCandidate(candidate);
        if (data.type === 'offer') {
          await pc.setLocalDescription(await pc.createAnswer());
          await call('voice:signal', {
            to: from,
            data: { type: 'answer', description: pc.localDescription },
          });
        }
      });
    const incoming = (data) => setPending(data),
      accepted = ({ id }) => {
        setPending(null);
        setActive(id);
        setOutgoing('');
      },
      ended = () => {
        setActive('');
        setOutgoing('');
        setPending(null);
        stop();
      };
    const listeners = {
      'voice:talking': ({ id, label, speaking }) =>
        setSpeakers((old) => ({ ...old, [id]: speaking ? label : null })),
      'voice:roster': roster,
      'voice:signal': signal,
      'voice:ended': stop,
      'call:incoming': incoming,
      'call:accepted': accepted,
      'call:ended': ended,
      disconnect: ended,
    };
    Object.entries(listeners).forEach(([key, f]) => socket.on(key, f));
    return () => {
      mounted.current = false;
      Object.entries(listeners).forEach(([key, f]) => socket.off(key, f));
      stop();
    };
  }, [socket, call, run, hub.setError]);
  const join = () =>
    run(async () => {
      setBusy(true);
      try {
        ice.current = await call('voice:ice');
        const media = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        if (!mounted.current) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = media;
        try {
          await call('voice:join', { callId: active });
          setEnabled(true);
        } catch (e) {
          media.getTracks().forEach((t) => t.stop());
          stream.current = null;
          throw e;
        }
      } finally {
        setBusy(false);
      }
    });
  useEffect(() => {
    if (!enabled || !stream.current || !window.AudioContext) return;
    const ctx = new AudioContext(),
      source = ctx.createMediaStreamSource(stream.current),
      analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    let previous = false;
    const timer = setInterval(() => {
      analyser.getByteTimeDomainData(data);
      const speaking = !muted && data.some((x) => Math.abs(x - 128) > 12);
      if (speaking !== previous) {
        previous = speaking;
        call('voice:talking', { speaking }).catch(() => {});
      }
    }, 250);
    return () => {
      clearInterval(timer);
      source.disconnect();
      analyser.disconnect();
      void ctx.close();
      if (previous) call('voice:talking', { speaking: false }).catch(() => {});
    };
  }, [enabled, muted, call]);
  if (!hub.room && !pending && !active && !targetUid) return null;
  return (
    <section>
      <h2>{active ? 'Private call' : 'Voice'}</h2>
      {pending && (
        <p>
          Incoming voice call{' '}
          <button
            onClick={() => run(() => call('call:accept', { id: pending.id }))}
          >
            Accept
          </button>{' '}
          <button
            onClick={() => run(() => call('call:end', { id: pending.id }))}
          >
            Decline
          </button>
        </p>
      )}
      {!pending && targetUid && !active && !outgoing && !enabled && (
        <button disabled={busy} onClick={() => run(async () => setOutgoing(await call('call:start', { target: targetUid })))}>
          {busy ? 'Starting call…' : 'Call opponent'}
        </button>
      )}
      {outgoing && !active && (
        <p role="status">Calling opponent… <button onClick={() => run(() => call('call:end', { id: outgoing }))}>Cancel call</button></p>
      )}
      {!pending &&
        (!enabled ? (
          <button disabled={busy} onClick={join}>
            Join {active ? 'call' : 'party voice'}
          </button>
        ) : (
          <div className="party-actions">
            <button
              onClick={() => {
                for (const t of stream.current?.getAudioTracks() || [])
                  t.enabled = muted;
                setMuted(!muted);
              }}
            >
              {muted ? 'Unmute' : 'Mute'}
            </button>
            <button onClick={() => run(() => call('voice:leave'))}>
              Leave voice
            </button>
          </div>
        ))}
      <small aria-live="polite">
        {Object.values(speakers).filter(Boolean).join(', ')}
        {Object.values(speakers).some(Boolean) ? ' speaking' : ''}
      </small>
      {active && (
        <button onClick={() => run(() => call('call:end', { id: active }))}>
          End call
        </button>
      )}
    </section>
  );
}
