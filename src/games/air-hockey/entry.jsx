import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Voice from '../../hub/Voice';
import './air-hockey.css';

const W = 1000, H = 600, PR = 17, MR = 48;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
function fresh() {
  return { paddles: [300, 300], puck: { x: 500, y: 300, vx: 390, vy: 155 }, scores: [0, 0], finished: false, winnerUid: null };
}
function step(s, dt) {
  if (s.finished) return;
  const p = s.puck;
  p.x += p.vx * dt; p.y += p.vy * dt;
  if (p.y < PR || p.y > H - PR) { p.y = clamp(p.y, PR, H - PR); p.vy *= -1; }
  for (let slot = 0; slot < 2; slot++) {
    const dx = p.x - (slot ? W - 95 : 95), dy = p.y - s.paddles[slot], d = Math.hypot(dx, dy);
    if (d > 0 && d < MR + PR && (slot ? p.vx > 0 : p.vx < 0)) {
      const nx = dx / d, ny = dy / d, dot = p.vx * nx + p.vy * ny;
      p.x += nx * (MR + PR - d); p.y += ny * (MR + PR - d);
      p.vx = (p.vx - 2 * dot * nx) * 1.035; p.vy = (p.vy - 2 * dot * ny) * 1.035;
    }
  }
  if ((p.x < PR || p.x > W - PR) && (p.y < 205 || p.y > 395)) { p.x = clamp(p.x, PR, W - PR); p.vx *= -1; }
  const scorer = p.x < -PR ? 1 : p.x > W + PR ? 0 : -1;
  if (scorer >= 0) {
    s.scores[scorer]++;
    if (s.scores[scorer] >= 7) { s.finished = true; s.winnerUid = scorer; }
    else s.puck = { x: 500, y: 300, vx: scorer ? 390 : -390, vy: 155 };
  }
}
function draw(canvas, state) {
  if (!canvas || !state) return;
  const ctx = canvas.getContext('2d'), { width, height } = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
  }
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  ctx.fillStyle = '#073f3c'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#a8eee0'; ctx.lineWidth = 5; ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.beginPath(); ctx.moveTo(W / 2, 12); ctx.lineTo(W / 2, H - 12); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 85, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#061f27'; ctx.fillRect(0, 205, 20, 190); ctx.fillRect(W - 20, 205, 20, 190);
  state.paddles.forEach((y, i) => {
    ctx.beginPath(); ctx.arc(i ? W - 95 : 95, y, MR, 0, Math.PI * 2);
    ctx.fillStyle = i ? '#f97362' : '#61b8ff'; ctx.fill();
    ctx.lineWidth = 8; ctx.strokeStyle = '#ffffffaa'; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(state.puck.x, state.puck.y, PR, 0, Math.PI * 2);
  ctx.fillStyle = '#fff8df'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#9db5b1'; ctx.stroke();
}
export default function AirHockey({ platform }) {
  const navigate = useNavigate(), canvas = useRef(null), stateRef = useRef(fresh()), session = useRef(null);
  const [mode, setMode] = useState('menu'), [offer, setOffer] = useState(null);
  const [message, setMessage] = useState('Choose how you want to play.'), [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState(null);
  const [room, setRoom] = useState(null), [joinCode, setJoinCode] = useState(''), [roomBusy, setRoomBusy] = useState(false), [roomError, setRoomError] = useState('');
  const voiceError = useCallback((error) => setMessage(error), []);
  const voiceHub = React.useMemo(() => ({ socket: platform.socket, call: platform.call, room: null, setError: voiceError }), [platform.socket, platform.call, voiceError]);
  const run = useCallback(async (action) => {
    try { await action(); } catch (error) { setMessage(error?.message || 'Voice call could not start.'); }
  }, []);
  const update = useCallback((s) => { stateRef.current = s; setSnapshot({ ...s, puck: { ...s.puck }, paddles: [...s.paddles], scores: [...s.scores] }); }, []);
  useEffect(() => {
    const offered = (p) => { setOffer(p); setMessage('A match is ready. Accept to play.'); };
    const started = (m) => { if (m.game === 'air-hockey') navigate('/play/air-hockey?session=' + encodeURIComponent(m.id)); };
    const ended = () => { setOffer(null); setMode('menu'); setMessage('Match ended.'); };
    const roomChanged = (next) => setRoom(next || null);
    platform.socket.on('match:offer', offered); platform.socket.on('match:start', started); platform.socket.on('match:end', ended); platform.socket.on('hub:v1:room:state', roomChanged);
    platform.call('hub:v1:snapshot').then((value) => setRoom(value?.room || null)).catch(() => {});
    return () => { platform.socket.off('match:offer', offered); platform.socket.off('match:start', started); platform.socket.off('match:end', ended); platform.socket.off('hub:v1:room:state', roomChanged); session.current?.dispose(); };
  }, [platform.socket, navigate]);
  useEffect(() => {
    if (!platform.sessionId) return;
    let active = true;
    const game = platform.openSession({ onState: (s) => { if (active) { update(s); setMode('online'); } }, onEnd: () => { setMessage('Match finished.'); setMode('finished'); } });
    session.current = game;
    game.ready.catch((e) => setMessage(e.message || 'Could not reconnect to match.'));
    return () => { active = false; game.dispose(); session.current = null; };
  }, [platform.sessionId, platform.openSession, update]);
  useEffect(() => {
    if (mode !== 'computer' && mode !== 'local') return;
    let raf, previous = performance.now(), aiAt = 0;
    const animate = (now) => {
      const dt = Math.min(.035, (now - previous) / 1000); previous = now;
      const s = stateRef.current;
      step(s, dt);
      if (mode === 'computer' && now - aiAt > 28) {
        aiAt = now;
        const target = s.puck.x > 500 ? s.puck.y + Math.sin(now / 400) * 12 : 300;
        s.paddles[1] += clamp(target - s.paddles[1], -460 * dt, 460 * dt);
        s.paddles[1] = clamp(s.paddles[1], MR, H - MR);
      }
      update(s); draw(canvas.current, s);
      if (s.finished) { setMode('finished'); setMessage(s.winnerUid === 0 ? 'You won!' : mode === 'computer' ? 'Computer won this round.' : 'Player 2 won!'); return; }
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [mode, update]);
  useEffect(() => { if (snapshot && canvas.current) draw(canvas.current, snapshot); }, [snapshot, revision]);
  useEffect(() => {
    if (mode !== 'online' || !session.current) return;
    const timer = setInterval(() => {
      const slot = snapshot?.you ?? 0;
      session.current?.input({ y: stateRef.current.paddles[slot] }).catch(() => setMessage('Connection interrupted. Reconnecting…'));
    }, 60);
    return () => clearInterval(timer);
  }, [mode, snapshot?.you]);
  const move = (event) => {
    const rect = canvas.current.getBoundingClientRect();
    const y = clamp((event.clientY - rect.top) / rect.height * H, MR, H - MR);
    if (mode === 'online' && session.current) {
      const slot = snapshot?.you ?? 0;
      const next = { ...stateRef.current, paddles: [...stateRef.current.paddles] };
      next.paddles[slot] = y; update(next);
    } else if (mode === 'computer' || mode === 'local') {
      const slot = mode === 'local' && event.clientX > rect.left + rect.width / 2 ? 1 : 0;
      stateRef.current.paddles[slot] = y; update(stateRef.current);
    }
  };
  const createRoom = async () => {
    setRoomBusy(true); setRoomError('');
    try { await platform.call('hub:v1:room:create', { name: 'Air Hockey', capacity: 2, private: true }); const value = await platform.call('hub:v1:snapshot'); setRoom(value?.room || null); if (!value?.room) setRoomError('Room created, but its invite code has not arrived yet.'); }
    catch (e) { setRoomError(e.message || 'Could not create a room.'); } finally { setRoomBusy(false); }
  };
  const joinRoom = async (event) => {
    event?.preventDefault(); setRoomBusy(true); setRoomError('');
    try { await platform.call('hub:v1:room:join', { code: joinCode.trim().toUpperCase() }); const value = await platform.call('hub:v1:snapshot'); setRoom(value?.room || null); setJoinCode(''); }
    catch (e) { setRoomError(e.message || 'Could not join that room. Check the code.'); } finally { setRoomBusy(false); }
  };
  const leaveRoom = async () => { try { await platform.call('hub:v1:room:leave'); setRoom(null); } catch (e) { setRoomError(e.message || 'Could not leave the room.'); } };
  const toggleReady = async () => { const me = room?.members?.find((m) => m.uid === platform.user?.uid); try { await platform.call('hub:v1:room:ready', { ready: !me?.ready }); } catch (e) { setRoomError(e.message || 'Could not update ready status.'); } };
  const startRoomMatch = async () => { setRoomError(''); try { await platform.call('match:queue', { game: 'air-hockey', mode: 'casual', party: true }); setMessage('Finding your opponent…'); setMode('search'); } catch (e) { setRoomError(e.message || 'Both players must be ready before starting.'); } };
  const findMatch = async () => {
    try { setMode('search'); setMessage('Finding another player…'); await platform.call('match:queue', { game: 'air-hockey', mode: 'casual' }); }
    catch (e) { setMode('menu'); setMessage(e.message || 'Could not start matchmaking.'); }
  };
  const accept = async () => {
    try { await platform.call('match:accept', { id: offer.id }); setMessage('Waiting for the other player…'); setOffer(null); }
    catch (e) { setMessage(e.message || 'This offer is no longer available.'); }
  };
  const cancel = async () => { try { await platform.call('match:cancel'); setMessage('Search cancelled.'); } catch (error) { setMessage(error?.message || 'Could not cancel search.'); } setOffer(null); setMode('menu'); };
  const restart = () => { if (session.current) void session.current.exit().catch(() => {}); update(fresh()); setMode('menu'); setMessage('Choose how you want to play.'); setRevision(x => x + 1); };
  const exitMatch = () => { if (window.confirm('Leave this match?')) { if (session.current) void session.current.exit().catch(() => {}); update(fresh()); setMode('menu'); setMessage('Choose how you want to play.'); } };
  useEffect(() => {
    if ((mode === 'menu' || mode === 'online-lobby') && canvas.current) draw(canvas.current, stateRef.current);
  }, [mode]);

  return mode === 'menu' || mode === 'online-lobby' ? (
    <main className="air-page air-lobby-page">
      <header className="air-head">
        <Link to="/">← GameHub</Link>
        <div><span>GAMEHUB ORIGINAL</span><h1>Air Hockey</h1></div>
        <Link to="/hub?tab=Messages">Messages ↗</Link>
      </header>
      <section className="air-lobby">
        <div className="air-lobby-copy">
          <small className="air-kicker">GAMEHUB / ARCADE SPORTS</small>
          <h2>Air <em>Hockey</em></h2>
          <p>Fast rallies. Clean shots. First to seven takes the match.</p>
          <div className="air-mode-list">
            <button className="air-mode-card air-mode-featured" onClick={() => setMode('online-lobby')}>
              <span><b>Play online</b><small>Find an opponent and compete live</small></span><i>↗</i>
            </button>
            <button className="air-mode-card" onClick={() => { update(fresh()); setMode('computer'); setMessage('Move your blue paddle. First to seven goals wins.'); }}>
              <span><b>Play computer</b><small>Practise against the house</small></span><i>→</i>
            </button>
            <button className="air-mode-card" onClick={() => { update(fresh()); setMode('local'); setMessage('Two players: use the left and right halves of the table.'); }}>
              <span><b>Two players · same device</b><small>Challenge a friend beside you</small></span><i>→</i>
            </button>
          </div>
          {mode === 'online-lobby' && <section className="air-online-panel" aria-label="Online match options">
            <div className="air-online-heading"><div><small>ONLINE ARCADE</small><h3>Choose your match</h3></div><button type="button" className="air-close-lobby" onClick={() => setMode('menu')} aria-label="Close online options">×</button></div>
            <button className="air-online-action air-online-primary" onClick={findMatch} disabled={roomBusy}><span><b>Quick match</b><small>Find an available opponent automatically</small></span><i>↗</i></button>
            {!room ? <><button className="air-online-action" onClick={createRoom} disabled={roomBusy}><span><b>{roomBusy ? 'Please wait…' : 'Create private room'}</b><small>Get a code and invite a friend</small></span><i>＋</i></button>
            <form className="air-join-form" onSubmit={joinRoom}><label htmlFor="air-room-code">Join with a room code</label><div><input id="air-room-code" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} maxLength={12} placeholder="ENTER CODE" autoComplete="off"/><button disabled={roomBusy || joinCode.trim().length < 4}>Join</button></div></form></> : <div className="air-room-card"><div className="air-room-code"><span>YOUR ROOM CODE</span><strong>{room.code}</strong><button onClick={() => { navigator.clipboard?.writeText(room.code).catch(() => {}); }}>Copy code</button></div><div className="air-room-players">{room.members.map((m) => <span key={m.uid}>{m.label}{m.uid === platform.user?.uid ? ' (you)' : ''} · {m.ready ? 'Ready' : 'Not ready'}</span>)}</div><p>{room.members.length < 2 ? 'Waiting for your friend to join…' : 'Both players ready? Start your match.'}</p><div className="air-room-buttons"><button onClick={toggleReady}>{room.members.find((m) => m.uid === platform.user?.uid)?.ready ? 'Cancel ready' : 'I’m ready'}</button>{room.host === platform.user?.uid && <button onClick={startRoomMatch} disabled={room.members.length !== 2 || !room.members.every((m) => m.ready)}>Start match</button>}<button className="air-room-leave" onClick={leaveRoom}>Leave room</button></div></div>}
            {roomError && <p className="air-room-error" role="alert">{roomError}</p>}
          </section>}
          <p className="air-lobby-note">Drag your paddle to defend your goal and send the puck past your opponent.</p>
        </div>
        <div className="air-lobby-art">
          <div className="air-art-top"><span>EXHIBITION TABLE</span><b>FIRST TO 7</b></div>
          <canvas ref={canvas} className="air-table air-table-preview" aria-label="Air hockey table preview" />
          <div className="air-art-bottom"><span>BLUE <b>0</b></span><i>VS</i><span>RED <b>0</b></span></div>
        </div>
      </section>
    </main>
  ) : (
    <main className="air-page">
      <header className="air-head"><Link to="/">← GameHub</Link><div><span>GAMEHUB ORIGINAL</span><h1>Air Hockey</h1></div><button className="air-exit" onClick={exitMatch} aria-label="Leave match" title="Leave match">↗</button></header>
      <section className="air-panel">
        <div className="air-score"><div><small>BLUE</small><strong>{snapshot?.scores?.[0] ?? 0}</strong></div><span>FIRST TO 7</span><div><small>RED</small><strong>{snapshot?.scores?.[1] ?? 0}</strong></div></div>
        <canvas ref={canvas} className="air-table" onPointerMove={move} onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} aria-label="Air hockey table. Move your pointer or finger to control your paddle." />
        <p className="air-status" role="status">{message}</p>
        {mode === 'search' ? <div className="air-actions"><button onClick={cancel}>Cancel search</button>{offer && <button onClick={accept}>Accept match</button>}</div> : mode === 'finished' ? <div className="air-actions"><button onClick={restart}>Play again</button><button onClick={() => { if (session.current) void session.current.exit().catch(() => {}); setMode('menu'); setMessage('Choose how you want to play.'); }}>Back to lobby</button></div>  : null}
        {offer && <div className="air-offer"><b>Opponent found!</b><button onClick={accept}>Accept match</button><button onClick={cancel}>Decline</button></div>}
        {mode === 'online' && snapshot?.players?.length === 2 && <Voice hub={voiceHub} run={run} targetUid={snapshot.players[snapshot.you === 0 ? 1 : 0]} />}
        <p className="air-help">Drag anywhere on your half of the table to move your paddle. On a phone, touch and slide.</p>
      </section>
    </main>
  );
}
