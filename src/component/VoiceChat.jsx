import React, { useEffect, useRef, useState } from 'react';

import { createVoiceRelay } from './voiceRelay';

export default function VoiceChat({ socket, roomId, players = [] }) {
  const [mic, setMic] = useState(null);
  const [muted, setMuted] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const context = useRef(null);
  const [revision, setRevision] = useState(0);
  const generation = useRef(0);
  const peerId = players.find(player => player.id !== socket.id)?.id;
  useEffect(() => () => { generation.current++; context.current?.close().catch(() => {}); }, []);
  useEffect(() => () => mic?.getTracks().forEach(track => track.stop()), [mic]);

  useEffect(() => {
    if (!mic || !peerId || !socket.connected) return;
    let disposed = false, pc, audio, peerReady = false, offering = false;
    let relay, relayStarting = false, relayTimer;
    const candidates = [];
    const send = data => socket.emit('voice-signal', { roomId, targetId: peerId, data });
    const startRelay = async () => {
      if (relayStarting || disposed) return;
      relayStarting = true;
      clearTimeout(relayTimer);
      if (audio) audio.pause();
      send({ type: 'relay' });
      if (!await socket.timeout(8000).emitWithAck('voice-relay-join', { roomId, targetId: peerId })) throw Error('Room changed');
      if (disposed) return;
      const transport = await createVoiceRelay(context.current, mic, frame => {
        if (!disposed && socket.connected) socket.volatile.emit('voice-frame', {roomId,targetId:peerId,frame});
      });
      if (disposed) transport.close();
      else relay = transport;
    };
    const scheduleRelay = () => {
      if (!relayTimer && !relayStarting) relayTimer = setTimeout(() => {
        if (pc?.connectionState !== 'connected') startRelay().catch(failed);
      }, 5000);
    };
    const offer = async () => {
      if (!peerReady || !pc || socket.id >= peerId || offering) return;
      offering = true;
      await pc.setLocalDescription(await pc.createOffer());
      if (!disposed) send({ type: 'offer', description: pc.localDescription });
    };
    const handle = async ({ fromId, data }) => {
      if (disposed || fromId !== peerId || !data) return;
      if (data.type === 'ready' || data.type === 'ready-ack') {
        peerReady = true;
        scheduleRelay();
        if (data.type === 'ready' && pc) send({ type: 'ready-ack' });
        await offer();
      } else if (data.type === 'relay') {
        await startRelay();
      } else if (data.type === 'off') {
        setRevision(n => n + 1);
      } else if (data.type === 'ice') {
        if (pc?.remoteDescription) await pc.addIceCandidate(data.candidate);
        else candidates.push(data.candidate);
      } else if (pc && ['offer','answer'].includes(data.type)) {
        await pc.setRemoteDescription(data.description);
        for (const ice of candidates.splice(0)) await pc.addIceCandidate(ice);
        if (data.type === 'offer') {
          await pc.setLocalDescription(await pc.createAnswer());
          if (!disposed) send({ type: 'answer', description: pc.localDescription });
        }
      }
    };
    let jobs = Promise.resolve();
    const failed = () => { if (!disposed) setError('Voice could not connect. Turn voice off and try again.'); };
    const onSignal = packet => { jobs = jobs.then(() => handle(packet)).catch(failed); };
    const receiveFrame = ({fromId,frame}) => {
      if (fromId === peerId && relay) {
        relay.play(frame);
        setConnected(true);
        setError('');
      }
    };
    socket.on('voice-frame', receiveFrame);
    socket.on('voice-signal', onSignal);
    async function startPeer() {
      const reply = await socket.timeout(8000).emitWithAck('voice-ice', { roomId });
      if (disposed) return;
      if (!Array.isArray(reply?.servers)) throw Error('Voice configuration unavailable');
      pc = new RTCPeerConnection({ iceServers: reply.servers });
      mic.getTracks().forEach(track => pc.addTrack(track, mic));
      audio = new Audio();
      audio.autoplay = true;
      pc.ontrack = event => {
        audio.srcObject = event.streams[0];
        if (relayStarting) return;
        audio.play().catch(() => { if (!disposed) setError('Audio playback was blocked. Turn voice off and enable it again.'); });
      };
      pc.onicecandidate = event => {
        if (event.candidate) send({ type: 'ice', candidate: event.candidate.toJSON() });
      };
      pc.onconnectionstatechange = () => {
        if (relayStarting) return;
        setConnected(pc.connectionState === 'connected');
        if (pc.connectionState === 'connected') setError('');
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') startRelay().catch(failed);
      };
      send({ type: 'ready' });
      await offer();
    }
    startPeer().catch(failed);
    return () => {
      disposed = true;
      clearTimeout(relayTimer);
      relay?.close();
      socket.off('voice-frame', receiveFrame);
      if (relayStarting && socket.connected) socket.emit('voice-relay-leave', {});
      socket.off('voice-signal', onSignal);
      if (pc) { pc.onconnectionstatechange = null; pc.ontrack = null; pc.onicecandidate = null; pc.close(); }
      if (audio) { audio.pause(); audio.srcObject = null; }
      setConnected(false);
    };
  }, [socket, socket.id, peerId, roomId, mic, revision]);

  async function start() {
    const attempt = generation.current;
    setStarting(true);
    setError('');
    try {
      context.current ??= new AudioContext({sampleRate:16000});
      await context.current.resume();
      const stream = await navigator.mediaDevices.getUserMedia({audio:true,video:false});
      if (generation.current === attempt) { setMuted(false); setMic(stream); }
      else stream.getTracks().forEach(track => track.stop());
    } catch { setError('Microphone permission was denied or unavailable.'); }
    finally { if (generation.current === attempt) setStarting(false); }
  }
  function mute() {
    mic.getAudioTracks().forEach(track => { track.enabled = muted; });
    setMuted(!muted);
  }
  return <div className="voice-box"><div><b>Voice</b><span className="voice-status" role="status">
    {mic ? connected ? '1 peer connected' : 'Waiting for voice connection' : 'Off'}
  </span></div>{mic ? <>
    <button className="secondary-btn" onClick={mute}>{muted ? 'Unmute' : 'Mute'}</button>
    <button className="secondary-btn" onClick={() => {socket.emit('voice-signal',{roomId,targetId:peerId,data:{type:'off'}});setMic(null);setError('');}}>Turn voice off</button>
  </> : <button className="secondary-btn" disabled={starting} onClick={start}>{starting ? 'Opening microphone…' : 'Enable Voice'}</button>}
  {error && <small role="alert">{error}</small>}</div>;
}
