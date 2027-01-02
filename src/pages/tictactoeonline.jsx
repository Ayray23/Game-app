import {VIP,Gifts} from "../Market";
import {read, record} from '../lib/arenaRecords'
import Board, { Clock, Rules } from './ArenaBoard';
import { fresh, modes } from '../lib/arena.mjs';
import InviteFriend from '../hub/InviteFriend';
import QuickMatch from '../hub/QuickMatch';
import { useAuth } from '../context/AuthContext';
import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { getNetworkProfile } from '../lib/networkProfile';
import { createReliableMoveSender } from '../lib/reliableMove';
import { createMatchSession, moveStore } from '../lib/seatSession';
import { SeatNotice, HoldNotice } from '../component/MatchNotices';
import { useNavigate } from 'react-router-dom';
import { sounds } from '../lib/audio';
import VoiceChat from '../component/VoiceChat';
import GameHUD from '../component/GameHUD';
import { auth } from '../firebase';

const SOCKET_URL = import.meta.env.DEV
  ? 'http://localhost:5000'
  : import.meta.env.VITE_SOCKET_URL ||
    'https://game-server-1-sxiw.onrender.com';
const socket = io(SOCKET_URL, { autoConnect: false, reconnectionDelay: getNetworkProfile().reconnectDelay, reconnectionDelayMax: 15000, timeout: getNetworkProfile().requestTimeoutMs });
const makeCode = () => Math.random().toString(36).slice(2, 8).toUpperCase(),
  getQueryRoom = () =>
    new URLSearchParams(window.location.search)
      .get('room')
      ?.trim()
      .toUpperCase() || '';

import './onlineArena.css';

function Invite({ roomId }) {
  const [feedback, setFeedback] = useState('');
  const url = new URL('/tictactoeonline', location.origin);
  url.searchParams.set('room', roomId);
  const text =
    'Play X and O with me on GameHub! Room ' + roomId + '\n' + url.href;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url.href);
      setFeedback('Link copied');
    } catch {
      setFeedback(url.href);
    }
  }
  return (
    <div className="invite">
      <InviteFriend roomId={roomId} />
      <a
        href={'https://wa.me/?text=' + encodeURIComponent(text)}
        target="_blank"
        rel="noopener noreferrer"
      >
        WhatsApp
      </a>
      <button onClick={copy}>Copy link</button>
      {feedback && <small role="status">{feedback}</small>}
    </div>
  );
}

export default function TictactoeOnline() {
  const queryRoom = getQueryRoom();
  const [vip,setVip]=useState(false);
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [phase, setPhase] = useState('setup'),
    [name, setName] = useState(null),
    [roomInput, setRoomInput] = useState(queryRoom),
    [roomId, setRoomId] = useState(''),
    [symbol, setSymbol] = useState(null),
    [board, setBoard] = useState(Array(9).fill(null)),
    [players, setPlayers] = useState([]),
    [turn, setTurn] = useState('X'),
    [status, setStatus] = useState('waiting'),
    [winner, setWinner] = useState(null),
    [draw, setDraw] = useState(false),
    [scores, setScores] = useState([]),
    [round, setRound] = useState(1),
    [error, setError] = useState(''),
    [messages, setMessages] = useState([]),
    [message, setMessage] = useState(''),
    [moveStatus, setMoveStatus] = useState(''),
    [offline, setOffline] = useState(!socket.connected),
    [seatNotice, setSeatNotice] = useState(null);
  const session = useRef(null);
  const [open, setOpen] = useState(false),
    [unread, setUnread] = useState(0);
  const initial = new URLSearchParams(location.search).get('rules');
  const [variant, setVariant] = useState(
    Object.hasOwn(modes, initial) ? initial : 'classic',
  );
  const [watch, allowWatch] = useState(false),
    [view, setView] = useState(null),
    [watching, observe] = useState(null);
  const history = useRef({ key: '', frames: [] });
  const trigger = useRef(null),
    closeButton = useRef(null);
  const closeChat = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  useEffect(() => {
    const media = matchMedia('(max-width:960px)');
    const reset = () => {
      setOpen(false);
      setUnread(0);
    };
    media.addEventListener('change', reset);
    return () => media.removeEventListener('change', reset);
  }, []);
  useEffect(() => {
    if (!open) return;
    setUnread(0);
    closeButton.current?.focus();
    const viewport = window.visualViewport;
    const resize = () =>
      document.documentElement.style.setProperty(
        '--chat-height',
        (viewport?.height || innerHeight) + 'px',
      );
    resize();
    viewport?.addEventListener('resize', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      document.documentElement.style.removeProperty('--chat-height');
    };
  }, [open]);
  const chatRef = useRef(null),
    symbolRef = useRef(null),
    moveSender = useRef(null);

  useEffect(() => {
    let active = true;
    moveSender.current = createReliableMoveSender(socket, {
      timeoutMs: getNetworkProfile().requestTimeoutMs,
      store: moveStore('ttt'),
      joinEvents: ['roomCreated', 'roomJoined'],
      onStatus: ({ state, detail }) => {
        if (!active) return;
        if (state === 'confirmed') setMoveStatus('');
        else if (state === 'rejected') {
          setMoveStatus('');
          setError(detail === 'NOT_IN_ROOM' ? 'Your room session ended. Please rejoin.' : 'That move was not accepted. The board has been refreshed.');
        } else setMoveStatus(state === 'sending' ? 'Sending move…' : 'Waiting for the server to confirm your move…');
      },
    });
    const onCreated = ({ roomId: id, symbol: assigned }) => {
      setRoomId(id);
      symbolRef.current = assigned;
      setSymbol(assigned);
      setPhase('waiting');
      setStatus('waiting');
      setError('');
      read('sound', true) && sounds.join();
    };
    const onJoined = ({ roomId: id, symbol: assigned }) => {
      setRoomId(id);
      symbolRef.current = assigned;
      setSymbol(assigned);
      setPhase('game');
      setError('');
      read('sound', true) && sounds.join();
    };
    const onState = (state) => {
      const arena = state.arena || {
        ...fresh(),
        board: state.board,
        turn: state.currentTurn,
      };
      setView({vip:state.vip,
        ...state,
        arena,
        end: state.remaining == null ? null : Date.now() + state.remaining,
      });
      const seat = state.players.find((p) => p.id === socket.id);
      if (seat) {
        setSymbol(seat.symbol);
        symbolRef.current = seat.symbol;
      }
      const key = state.roomId + ':' + state.round;
      if (state.status === 'waiting' || history.current.key !== key)
        history.current = { key, frames: [] };
      const frames = history.current.frames,
        prev = frames.at(-1);
      if (!prev || prev.moves !== arena.moves || prev.result !== arena.result) {
        frames.push(arena);
        if (arena.result && seat)
          record(
            frames,
            state.players.map((p) => p.name),
            seat.symbol,
            'online',
          );
      }
      setRoomId(state.roomId || '');
      setBoard(
        Array.isArray(state.board) && [9, 81].includes(state.board.length)
          ? state.board
          : Array(9).fill(null),
      );
      setTurn(state.currentTurn || 'X');
      setPlayers(Array.isArray(state.players) ? state.players : []);
      setScores(Array.isArray(state.scores) ? state.scores : []);
      setRound(state.round || 1);
      setWinner(Number.isInteger(state.winner) ? state.winner : null);
      setDraw(!!state.draw);
      setStatus(state.status || 'waiting');
      setPhase(
        state.status === 'waiting'
          ? 'waiting'
          : state.status === 'finished'
            ? 'finished'
            : 'game',
      );
    };
    const onChat = (msg) => {
      if (!chatRef.current?.clientHeight) setUnread((n) => n + 1);
      setMessages((v) => [...v.slice(-49), msg]);
      read('sound', true) && sounds.message();
    };
    const onError = (msg) => {
      if (msg === 'Spectating unavailable.') ended();
      setError(msg);
    };
    const onLeft = () => {
      setPhase('waiting');
      setStatus('waiting');
      setPlayers([]);
      setBoard(Array(9).fill(null));
    };
    session.current = createMatchSession(socket, {
      kind: 'ttt',
      wantedRoom: getQueryRoom(),
      getToken: (force) => auth?.currentUser?.getIdToken?.(force),
      onNotice: (next) => {
        if (next === 'taken') { moveSender.current?.release(); setMoveStatus(''); }
        setSeatNotice(next);
      },
    });
    const dropped = () => setOffline(true);
    const restored = () => setOffline(false);
    socket.on('disconnect', dropped);
    socket.on('connect', restored);
    const expired = () => {
      const lost = moveSender.current?.clear();
      setMoveStatus('');
      setOpen(false);
      setPhase('setup');
      setError(lost ? 'Room session expired before your last move could be delivered.' : 'Room session expired. Please rejoin.');
    };
    socket.on('seatExpired', expired);
    socket.on('roomHistory', setMessages);
    let watchId;
    const watched = (data) => {
      watchId = data.roomId;
      observe(data);
      setError('');
    };
    const rewatch = () => {
      if (watchId) socket.emit('watch-room', { roomId: watchId });
    };
    socket.on('connect', rewatch);
    const ended = () => {
      watchId = null;
      observe(null);
      setError('Viewing ended.');
    };
    socket.on('watch-state', watched);
    socket.on('watch-ended', ended);
    socket.on('roomCreated', onCreated);
    socket.on('roomJoined', onJoined);
    socket.on('game-state', onState);
    socket.on('chat-message', onChat);
    socket.on('errorMessage', onError);
    socket.on('playerLeft', onLeft);
    const connectionError = () => {
      if (active) setError('Could not connect to multiplayer. Check your connection or sign in again.');
    };
    socket.on('connect_error', connectionError);
    const connect = async () => {
      try {
        await auth?.authStateReady();
      } catch {
        connectionError();
        return;
      }
      if (!active) return;
      socket.connect();
    };
    connect();
    return () => {
      socket.off('connect_error', connectionError);
      socket.off('disconnect', dropped);
      socket.off('connect', restored);
      // Leaving the page on purpose frees the seat; a refresh never runs this.
      moveSender.current?.clear();
      session.current?.leave();
      session.current?.dispose();
      socket.off('seatExpired', expired);
      socket.off('roomHistory', setMessages);
      active = false;
      moveSender.current?.dispose();
      moveSender.current = null;
      socket.off('connect', rewatch);
      socket.off('watch-state', watched);
      socket.off('watch-ended', ended);
      socket.off('roomCreated', onCreated);
      socket.off('roomJoined', onJoined);
      socket.off('game-state', onState);
      socket.off('chat-message', onChat);
      socket.off('errorMessage', onError);
      socket.off('playerLeft', onLeft);
      socket.disconnect();
    };
  }, []);
  useEffect(() => {
    chatRef.current?.scrollTo({
      top: chatRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, open]);

  const displayName =
    name ??
    (
      (localStorage.getItem('gamehub_remember_name') !== '0' &&
        localStorage.getItem('gamehub_name')) ||
      user?.displayName ||
      ''
    ).slice(0, 20);
  const enterName = displayName.trim().slice(0, 20),
    meSlot = players.findIndex((p) => p.id === socket.id),
    myTurn =
      phase === 'game' && !offline && turn === symbol && !winner && !board.every(Boolean) && !moveStatus;
  const createRoom = () => {
    if (!enterName) return setError('Enter your name first.');
    setError('');
    socket.emit('createRoom', {
      roomId: makeCode(),vip,
      variant,
      watch,
      name: enterName,
      game: 'ttt',
    });
  };
  const joinRoom = () => {
    if (!enterName) return setError('Enter your name first.');
    if (!roomInput.trim()) return setError('Enter a room code.');
    setError('');
    socket.emit('joinRoom', {
      roomId: roomInput.trim().toUpperCase(),
      name: enterName,
      game: 'ttt',
    });
  };
  const move = (index, action, from) => {
    if (!myTurn) return;
    if (read('sound', true)) sounds.move();
    if (read('vibrate', false)) navigator.vibrate?.(18);
    moveSender.current?.send('make-move', { roomId, index, action, from, round, ply: view?.arena?.moves || 0 });
  };
  const sendMessage = (e) => {
    e.preventDefault();
    if (!message.trim() || !roomId) return;
    socket.emit('chat-message', { roomId, text: message });
    setMessage('');
  };

  if (watching)
    return (
      <main className="ax-shell">
        <section className="ax-panel">
          <div className="ax-row">
            <button onClick={() => navigate('/tictactoe')}>← Exit</button>
            <b>Spectating · {modes[watching.arena.mode][0]}</b>
          </div>
          <div className="ax-score">
            <span>{watching.players[0]?.name}</span>
            <strong>
              {watching.scores[0]} – {watching.scores[1] || 0}
            </strong>
            <span>{watching.players[1]?.name || 'Waiting'}</span>
          </div>
          <Board s={watching.arena} />
          <strong>
            {watching.arena.result || watching.status === 'waiting'
              ? watching.arena.result || 'Waiting for opponent'
              : watching.currentTurn + ' to move'}
          </strong>
        </section>
      </main>
    );
  if (phase === 'setup')
    return (
      <main className="game-shell">
        <section className="setup-card xo-setup">
          <button className="back-link" onClick={() => navigate('/tictactoe')}>
            ← Game modes
          </button>
          <div className="eyebrow">X AND O · ONLINE</div>
          <h1>{queryRoom ? 'Join a room' : 'Play online'}</h1>
          <p className="muted">
            {queryRoom
              ? 'Choose the name your opponent will see.'
              : 'Create a room or join a friend using their code.'}
          </p>
          {!queryRoom && !loading && !user && (
            <p>
              <button
                className="back-link"
                onClick={() =>
                  navigate('/login', { state: { from: '/tictactoeonline' } })
                }
              >
                Sign in
              </button>{' '}
              to invite GameHub friends.
            </p>
          )}
          <form
            className="setup-actions"
            onSubmit={(e) => {
              e.preventDefault();
              if (queryRoom || roomInput.trim()) joinRoom();
              else createRoom();
            }}
          >
            <label>
              Your name
              <input
                autoComplete="nickname"
                value={displayName}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                placeholder="Your display name"
                maxLength={20}
                required
              />
            </label>
            {!queryRoom && (
              <>
                <Rules mode={variant} setMode={setVariant} />
                <VIP value={vip} change={v=>{setVip(v);if(v)allowWatch(false)}}/>
                <QuickMatch game="ttt" user={user} />
                <label style={{ display: 'flex', alignItems: 'center' }}>
                  <input
                    style={{ width: 'auto' }}
                    type="checkbox"
                    disabled={vip} checked={watch}
                    onChange={(e) => allowWatch(e.target.checked)}
                  />{' '}
                  Allow spectators with this code
                </label>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={createRoom}
                >
                  Create Room
                </button>
                <span className="muted">or join a room</span>
              </>
            )}
            <label>
              Room code
              <input
                value={roomInput}
                onChange={(e) => {
                  setRoomInput(e.target.value.toUpperCase());
                  setError('');
                }}
                placeholder="ROOM CODE"
                maxLength={8}
              />
            </label>
            <button
              className={queryRoom ? 'primary-btn' : 'secondary-btn'}
              type="submit"
              disabled={!queryRoom && !roomInput.trim()}
            >
              Join room
            </button>
            {roomInput.trim() && (
              <button
                type="button"
                className="back-link"
                onClick={() =>
                  socket.emit('watch-room', { roomId: roomInput.trim() })
                }
              >
                Watch as spectator
              </button>
            )}
            <SeatNotice notice={seatNotice} onTakeOver={() => session.current?.takeOver()} onFresh={() => { session.current?.startFresh(); setSeatNotice(null); }} />
            {offline && <div role="status">Connecting to multiplayer…</div>}
            {error && (
              <div role="alert" className="error-box">
                {error}
              </div>
            )}
          </form>
          {queryRoom && (
            <button
              className="back-link"
              onClick={() => {
                setRoomInput('');
                setError('');
                navigate('/tictactoeonline', { replace: true });
              }}
            >
              Create a different room
            </button>
          )}
        </section>
      </main>
    );

  return (
    <main className="game-shell online-xo">
      <div className="online-layout">
        <section className="game-card" inert={open}>
          <GameHUD
            title={modes[view?.arena.mode || variant][0]}
            rematch={() => socket.emit('rematch', { roomId })}
            votes={view?.votes}
            roomId={roomId}
            players={players}
            scores={scores}
            round={round}
            meSlot={meSlot}
            status={status}
            winner={winner}
            draw={draw}
            notice={
              status === 'waiting'
                ? 'Waiting for opponent…'
                : status === 'finished'
                  ? draw
                    ? 'Round draw'
                    : winner === meSlot
                      ? 'Round won!'
                      : 'Round lost'
                  : turn === symbol
                    ? 'Your turn'
                    : 'Opponent’s turn'
            }
            onExit={() => navigate('/tictactoe')}
          >
            <div className="status" role="status">
              <Clock end={view?.end} /> {symbol} ·{' '}
              {status === 'waiting'
                ? 'Waiting for opponent…'
                : status === 'finished'
                  ? draw
                    ? 'Draw game'
                    : winner === meSlot
                      ? 'Round won!'
                      : 'Opponent won'
                  : turn === symbol
                    ? 'Your turn'
                    : 'Opponent’s turn'}
            </div>
            {status === 'waiting' && <Invite key={roomId} roomId={roomId} />}
            <Board
              key={round + '-' + view?.arena.moves}
              s={view?.arena || fresh(variant)}
              move={move}
              disabled={!myTurn}
            />
            <VoiceChat socket={socket} roomId={roomId} players={players} />
            <SeatNotice notice={seatNotice} onTakeOver={() => session.current?.takeOver()} onFresh={() => { session.current?.startFresh(); setSeatNotice(null); }} />
            <HoldNotice ms={players.find((p) => p.id !== socket.id)?.awayMs ?? null} />
            {offline && <div className="status" role="status">Connection lost. Reconnecting…</div>}
            {moveStatus && <div className="status" role="status">{moveStatus}</div>}
            {error && <div className="error-box">{error}</div>}
          </GameHUD>
        </section>
        <button
          className="chat-launch"
          ref={trigger}
          aria-label="Open game chat"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-6 4V5a2 2 0 0 1 2-2Z M7 9h10M7 13h6" />
          </svg>
          {unread > 0 && <b>{unread}</b>}
        </button>
        {open && <div className="chat-shade" onClick={closeChat} />}
        <aside
          className={'chat-card' + (open ? ' expanded' : '')}
          aria-label="Game chat"
          onKeyDown={(e) => {
            if (open && e.key === 'Escape') closeChat();
          }}
        >
          <div className="chat-header">
            <b>{view?.vip?"VIP":"Game"} Chat</b>{players.length===2&&<Gifts socket={socket} roomId={roomId}/>}
            <span>{players.length}/2 online</span>
            <button
              className="chat-close"
              ref={closeButton}
              aria-label="Close chat"
              onClick={closeChat}
            >
              ×
            </button>
          </div>
          <div className="ax-power">
            {['👏', '🔥', '😄', '🤝'].map((icon) => (
              <button
                key={icon}
                onClick={() =>
                  socket.emit('chat-message', { roomId, text: icon })
                }
              >
                {icon}
              </button>
            ))}
          </div>
          <div className="chat-messages" ref={chatRef}>
            {messages.length === 0 && (
              <div className="muted chat-empty">Keep the match friendly 👋</div>
            )}
            {messages.map((m) => (
              <div className="chat-message" key={m.id}>
                <strong>{m.name}</strong>
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <form className="chat-form" onSubmit={sendMessage}>
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type a message…"
              maxLength={300}
            />
            <button aria-label="Send message" type="submit">
              ➤
            </button>
          </form>
        </aside>
      </div>
    </main>
  );
}
