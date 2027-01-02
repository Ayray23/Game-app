import {useMarket} from "../Market";
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { db, loadFirebaseModule } from '../firebase';
import { useHub } from '../hub/useHub';
import Players from '../hub/Players';
import { Community } from '../hub/Community';
import '../hub/HomeRedesign.css';
import NetworkStatus from '../component/NetworkStatus';
import { getNetworkProfile } from '../lib/networkProfile';
import { getProgression } from '../lib/progression';

async function loadFirestore() {
  return loadFirebaseModule('firebase/firestore');
}

const API = import.meta.env.DEV
  ? 'http://localhost:5000'
  : import.meta.env.VITE_SOCKET_URL || 'https://game-server-1-sxiw.onrender.com';

const GAME_META = {
  pool: { title: '8-Ball Pool', subtitle: '3D · Online · Offline · Computer', tone: 'blue', art: 'pool', path: '/pool' },
  'air-hockey': { title: 'Air Hockey', subtitle: 'Online · Computer · 2 players', tone: 'blue', art: 'air-hockey', path: '/play/air-hockey' },
  connect4: { title: 'Connect Four', subtitle: 'Online · Offline · Computer', tone: 'blue', art: 'connect4', path: '/connect-four' },
  ttt: { title: 'Tic-Tac-Toe', subtitle: 'Online · Offline · Computer', tone: 'purple', art: 'ttt', path: '/tictactoe', roomPath: '/tictactoeonline' },
};

const formatGame = (g) => GAME_META[g]?.title || g;

const ago = (iso) => {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 5) return 'now';
  if (s < 60) return s + 's ago';
  return Math.floor(s / 60) + 'm ago';
};

function GameArt({ type }) {
  if (type === 'air-hockey') return <div className="hub-art" style={{background:'radial-gradient(ellipse at 50% 45%,#17665e,#082b35)',display:'grid',placeItems:'center',position:'relative',overflow:'hidden'}}><div style={{width:'78%',height:'68%',border:'3px solid #a8eee0',borderRadius:12,display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 12px',boxSizing:'border-box'}}><i style={{width:28,height:28,borderRadius:'50%',background:'#61b8ff',boxShadow:'0 4px 12px #0008'}}/><b style={{width:14,height:14,borderRadius:'50%',background:'#fff8df',boxShadow:'0 0 12px #fff'}}/><i style={{width:28,height:28,borderRadius:'50%',background:'#f97362',boxShadow:'0 4px 12px #0008'}}/></div><span style={{position:'absolute',height:'68%',borderLeft:'2px dashed #a8eee088'}}/></div>;
  if(type==='pool')return <div className="hub-art" style={{background:'radial-gradient(ellipse at 40% 40%,#1a987f,#063c37)',display:'grid',placeItems:'center'}}><span style={{width:94,height:94,display:'grid',placeItems:'center',borderRadius:'50%',background:'radial-gradient(circle at 32% 18%,#b5bcc7,#252c39 18%,#03050b 64%,#364053)',boxShadow:'6px 15px 16px #001b1ad9',transform:'rotate(-20deg)'}}><b style={{background:'ivory',color:'#0c1324',borderRadius:'50%',font:'900 35px/46px system-ui',width:46,textAlign:'center'}}>8</b></span></div>
  if (type === 'connect4') {
    return (
      <div className="hub-art hub-art-connect4">
        <div className="connect-art-grid">
          {Array.from({ length: 42 }, (_, i) => (
            <i key={i} className={i % 9 === 0 ? 'yellow' : i % 7 === 0 ? 'red' : ''} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="hub-art hub-art-ttt">
      {['×', '○', '×', '○', '×', '○', '×', '○', '×'].map((x, i) => (
        <span key={i}>{x}</span>
      ))}
    </div>
  );
}

function BoardPreview({ game }) {
  if (game === 'ttt') {
    return (
      <div className="preview-ttt">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className={i % 2 ? '' : 'x'}>{i % 2 ? '○' : '×'}</span>
        ))}
      </div>
    );
  }

  if (game === 'connect4') {
    return (
      <div className="preview-connect">
        {Array.from({ length: 42 }, (_, i) => (
          <i key={i} className={i % 9 === 0 ? 'yellow' : i % 7 === 0 ? 'red' : ''} />
        ))}
      </div>
    );
  }

  return null;
}

function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="hub-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className={'hub-modal ' + (wide ? 'wide' : '')}>
        <header>
          <div>
            <span className="eyebrow">GAMEHUB</span>
            <h2>{title}</h2>
          </div>
          <button onClick={onClose} aria-label="Close">×</button>
        </header>
        {children}
      </section>
    </div>
  );
}

function SocialModal({ initialTab, onClose, user }) {
  const hub = useHub(user);
  const [tab, setTab] = useState(initialTab || 'Players');
  const [actionError, setActionError] = useState('');
  const run = useCallback(async (action) => {
    try {
      setActionError('');
      await action();
    } catch (error) {
      setActionError(error?.message || 'Something went wrong. Please try again.');
    }
  }, []);

  return (
    <Modal title="Play with people" onClose={onClose} wide>
      <div className="social-modal-tabs" role="tablist" aria-label="Community">
        {['Players', 'Friends', 'Messages', 'Notifications'].map((item) => (
          <button
            type="button"
            key={item}
            role="tab"
            aria-selected={tab === item}
            className={tab === item ? 'active' : ''}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </div>
      {hub.status !== 'Connected' ? (
        <p role="status">{hub.status === 'Connecting' ? 'Connecting to GameHub…' : 'Connection interrupted. Please try again in a moment.'}</p>
      ) : (
        <div className="social-modal-content">
          {tab === 'Players' ? <Players hub={hub} run={run} /> : <Community hub={hub} user={user} run={run} tab={tab} />}
        </div>
      )}
      {(actionError || hub.error) && <p role="alert">{actionError || hub.error}</p>}
    </Modal>
  );
}

function RoomsModal({ rooms, onClose, name, setName }) {
  const [game, setGame] = useState('all');
  const filtered = game === 'all' ? rooms : rooms.filter((r) => r.game === game);

  const join = (r) => {
    if (!name.trim()) {
      setName('');
      return;
    }
    localStorage.setItem('gamehub_name', name.trim().slice(0, 20));
    window.location.href = (GAME_META[r.game]?.roomPath || GAME_META[r.game]?.path || '/') + '?room=' + encodeURIComponent(r.id);
  };

  return (
    <Modal title="Live Rooms" onClose={onClose} wide>
      <div className="hub-modal-toolbar">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your display name" maxLength={20} />
        <select value={game} onChange={(e) => setGame(e.target.value)}>
          <option value="all">All games</option>
          {Object.entries(GAME_META).map(([k, v]) => (
            <option key={k} value={k}>{v.title}</option>
          ))}
        </select>
      </div>

      <div className="room-list">
        {filtered.length ? (
          filtered.map((r) => (
            <div className="room-row" key={r.id}>
              <div>
                <b>{formatGame(r.game)}</b>
                <small>
                  Room {r.id} · Round {r.round} · {r.status}
                </small>
              </div>
              <div className="room-players">
                {r.players.map((p) => (
                  <span key={p.id}>{p.name}</span>
                ))}
              </div>
              <strong>
                {r.players.length}/{r.maxPlayers}
              </strong>
              <button className="primary-btn" onClick={() => join(r)}>
                Join
              </button>
            </div>
          ))
        ) : (
          <div className="empty-state">No active rooms right now. Create the first one.</div>
        )}
      </div>
    </Modal>
  );
}

function LeaderboardModal({ leaders, onClose }) {
  return (
    <Modal title="Leaderboard" onClose={onClose}>
      <div className="leader-list">
        {leaders.length ? (
          leaders.map((p, i) => (
            <div className="leader-row" key={p.name}>
              <span className="rank">#{i + 1}</span>
              <span className="leader-avatar">{p.name.slice(0, 1).toUpperCase()}</span>
              <b>{p.name}</b>
              <strong>{p.score} pts</strong>
            </div>
          ))
        ) : (
          <div className="empty-state">No completed rounds yet. Win a round to appear here.</div>
        )}
      </div>
    </Modal>
  );
}

function SettingsModal({ onClose, user, profile, logout }) {
  const [reduce, setReduce] = useState(localStorage.getItem('gamehub_reduce_motion') === '1');
  const [remember, setRemember] = useState(localStorage.getItem('gamehub_remember_name') !== '0');

  const save = (key, value) => {
    localStorage.setItem(key, value ? '1' : '0');
    if (key === 'gamehub_reduce_motion') {
      document.documentElement.classList.toggle('reduce-motion', value);
    }
  };

  return (
    <Modal title="Settings" onClose={onClose}>
      <div className="settings-list">
        <label>
          <span>
            <b>Reduce animations</b>
            <small>Use a calmer interface during matches.</small>
          </span>
          <input
            type="checkbox"
            checked={reduce}
            onChange={(e) => {
              setReduce(e.target.checked);
              save('gamehub_reduce_motion', e.target.checked);
            }}
          />
        </label>

        <label>
          <span>
            <b>Remember display name</b>
            <small>Keep your name ready for room joins.</small>
          </span>
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => {
              setRemember(e.target.checked);
              save('gamehub_remember_name', e.target.checked);
              if (!e.target.checked) localStorage.removeItem('gamehub_name');
            }}
          />
        </label>

        <div className="account-settings">
          <b>{profile?.username || user?.displayName || 'Guest'}</b>
          <small>{user?.email || 'Guest mode — create an account to save progress.'}</small>
        </div>

        <div className="settings-account-actions">
          {user ? (
            <button
              className="secondary-btn"
              onClick={async () => {
                await logout();
                onClose();
                window.location.href = '/';
              }}
            >
              Log out
            </button>
          ) : (
            <>
              <Link className="secondary-btn" to="/login" onClick={onClose}>
                Log in
              </Link>
              <Link className="primary-btn" to="/signup" onClick={onClose}>
                Create account
              </Link>
            </>
          )}
        </div>

        <button
          className="secondary-btn"
          onClick={() => {
            localStorage.removeItem('gamehub_name');
            alert('Saved display name cleared.');
          }}
        >
          Clear saved name
        </button>
      </div>
    </Modal>
  );
}

function ProfileModal({ onClose, user, profile }) {
  const {avatar}=useMarket();
  const progression = getProgression(profile || {});
  const [matches, setMatches] = useState([]);
  const [historyError,setHistoryError]=useState('');

  useEffect(() => {
    if (!user || !db) return;
    const uid = user.uid;

    (async () => {
      const firestoreMod = await loadFirestore();
      const { collection, getDocs, query, where,orderBy,limit } = firestoreMod;
      const q = query(collection(db, 'matches'), where('playerUids', 'array-contains', uid),orderBy('createdAt','desc'),limit(10));
      const s = await getDocs(q);
      setMatches(
        s.docs
          .map((d) => ({ id: d.id, ...d.data() }))

      );
    })().catch(()=>setHistoryError('Match history is temporarily unavailable.'));
  }, [user]);

  return (
    <Modal title="Player Profile" onClose={onClose} wide>
      <div className="profile-mini-hero">
        <div className="profile-big-avatar">{avatar||(profile?.username || user?.displayName || 'P')[0].toUpperCase()}</div>
        <div>
          <span className="eyebrow">PLAYER PROFILE</span>
          <h2>{profile?.username || user?.displayName || 'Player'}</h2>
          <small>{user?.email}</small>
        </div>
        <strong>
          {profile?.points || 0}
          <small> pts</small>
        </strong>
      </div>

      <div className="profile-stats">
        {[
          ['Games', profile?.totalGames || 0],
          ['Wins', profile?.wins || 0],
          ['Losses', profile?.losses || 0],
          ['Draws', profile?.draws || 0],
          ['Win rate', profile?.totalGames ? Math.round(((profile.wins || 0) / profile.totalGames) * 100) + '%' : '0%'],
        ].map(([label, value]) => (
          <div className="profile-stat" key={label}>
            <small>{label}</small>
            <b>{value}</b>
          </div>
        ))}
      </div>

      <section className="profile-progression" aria-label="Player progression">
        <div className="profile-progression-head">
          <div>
            <span className="eyebrow">PLAYER PROGRESSION</span>
            <b>Level {progression.level}</b>
          </div>
          <strong>{progression.points} pts</strong>
        </div>
        <div
          className="profile-progress-track"
          role="progressbar"
          aria-label="Progress to next player level"
          aria-valuemin={0}
          aria-valuemax={15}
          aria-valuenow={progression.levelPoints}
        >
          <i style={{ width: progression.levelProgress * 100 + '%' }} />
        </div>
        <small>15 match points per level · {progression.pointsToNextLevel} points to Level {progression.level + 1}</small>
        <div className="profile-milestone-list">
          {progression.milestones.filter((item) => item.unlocked).slice(-3).map((item) => (
            <span className="profile-milestone unlocked" key={item.id}>✓ {item.title}</span>
          ))}
          {progression.nextMilestone ? (
            <div className="profile-next-milestone">
              <div>
                <b>Next milestone</b>
                <span>{progression.nextMilestone.title}</span>
              </div>
              <small>{progression.nextMilestone.remaining} more {progression.nextMilestone.unit}</small>
            </div>
          ) : (
            <div className="profile-next-milestone">
              <div>
                <b>All milestones reached</b>
                <span>Keep playing to build your record.</span>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="profile-history">
        <span className="eyebrow">RECENT MATCHES</span>
        {matches.length ? (
          matches.map((m) => (
            <div className="match-row" key={m.id}>
              <div>
                <b>{m.game}</b>
                <small>
                  Round {m.round} · Room {m.roomId}
                </small>
              </div>
              <strong>{m.result === 'draw' ? 'DRAW' : m.winnerUid === user.uid ? 'WIN' : 'LOSS'}</strong>
            </div>
          ))
        ) : (
          <div className="profile-empty">{historyError || 'No completed matches yet.'}</div>
        )}
      </div>
    </Modal>
  );
}

function VoiceModal({ onClose }) {
  return (
    <Modal title="Voice Chat" onClose={onClose}>
      <div className="voice-modal">
        <div className="voice-orb">♩</div>
        <h3>Voice is ready inside a live room</h3>
        <p>Join any multiplayer room and enable the microphone from the in-game Voice panel. No paid voice service is required.</p>
        <div className="voice-actions">
<Link className="secondary-btn" to="/connect-four" onClick={onClose}>
            Play Connect Four
          </Link>
        </div>
      </div>
    </Modal>
  );
}

function ActivityList({ activity }) {
  return (
    <div className="activity-stack">
      {activity.length ? (
        activity.map((a, i) => (
          <div className={'activity ' + ['green', 'blue', 'purple', 'gold'][i % 4]} key={a.id}>
            <b>{a.text}</b>
            <small>
              {formatGame(a.game)} <span>{ago(a.at)}</span>
            </small>
          </div>
        ))
      ) : (
        <div className="activity-empty">Live activity will appear here when players create and play rooms.</div>
      )}
    </div>
  );
}

function PreviewCard({ game, room, onJoin }) {
  const meta = GAME_META[game];

  return (
    <article className={'preview-card preview-' + meta.tone}>
      <div className="preview-heading">
        <div>
          <b>{meta.title} Online</b>
          <small>{meta.subtitle}</small>
        </div>
        <span className="preview-live">● {room ? 'LIVE' : 'OPEN'}</span>
      </div>

      {room ? (
        <div className="preview-score">
          <span>
            <i className="avatar avatar-red">{room.players[0]?.name?.[0] || 'P'}</i>
            {room.players[0]?.name || 'Player 1'} <strong>{room.scores?.[0] || 0}</strong>
          </span>
          <em>Round {room.round}</em>
          <span>
            {room.players[1]?.name || 'Waiting…'} <strong>{room.scores?.[1] || 0}</strong>
          </span>
        </div>
      ) : (
        <div className="preview-empty">
          <b>No live match</b>
          <small>Create or join a room to make this panel live.</small>
        </div>
      )}

      <BoardPreview game={game} />

      {room ? (
        <button className="preview-turn live-action" onClick={() => onJoin(room)}>
          Join Room <b>›</b>
        </button>
      ) : (
        <Link className="preview-turn live-action" to={meta.path || '/'}>
          Open Game <b>›</b>
        </Link>
      )}

      <div className="preview-chat">
        <span>◌</span>
        <div>Live chat available in room</div>
        <b>➤</b>
      </div>
    </article>
  );
}

export default function Mainmenu() {
  const navigate = useNavigate();
  const { user, profile, logout } = useAuth();
  const {wallet,avatar}=useMarket();
  const [hub, setHub] = useState({ onlinePlayers: null, activeRooms: null, rooms: [], leaderboard: [], activity: [] });
  const [modal, setModal] = useState(null);
  const [name, setName] = useState(() => localStorage.getItem('gamehub_name') || '');
  const [error, setError] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [socialTab, setSocialTab] = useState(() => new URLSearchParams(window.location.search).get('social') || '');

  const load = useCallback(async () => {
    try {
      const res = await fetch(API + '/api/hub', { cache: 'no-store' });
      if (!res.ok) throw new Error('Hub unavailable');
      setHub(await res.json());
      setError('');
    } catch {
      setError('Live server data is temporarily unavailable. Games can still be opened normally.');
    }
  }, []);

  useEffect(() => {
    load();
    const refreshEvery = getNetworkProfile().tier === 'constrained' ? 60000 : getNetworkProfile().tier === 'limited' ? 30000 : 15000;
    const t = setInterval(()=>{if(!document.hidden)load();}, refreshEvery);
    return () => clearInterval(t);
  }, [load]);


  const rememberName = (v) => {
    setName(v);
    if (localStorage.getItem('gamehub_remember_name') !== '0') {
      localStorage.setItem('gamehub_name', v.trim().slice(0, 20));
    }
  };

  const openGame = (path) => {
    if (name.trim()) localStorage.setItem('gamehub_name', name.trim().slice(0, 20));
    navigate(path);
  };

  const joinRoom = (r) => {
    if (!name.trim()) {
      setModal('rooms');
      setError('Enter your display name before joining a room.');
      return;
    }
    localStorage.setItem('gamehub_name', name.trim().slice(0, 20));
    navigate((GAME_META[r.game]?.roomPath || GAME_META[r.game]?.path || '/') + '?room=' + encodeURIComponent(r.id));
  };

  const rooms = hub.rooms || [];
  const leaders = hub.leaderboard || [];
  const activity = hub.activity || [];
  const displayName = profile?.username || user?.displayName || name || 'Guest';

  return (
    <main className="gh-home">
      <header className="gh-topbar">
        <a className="gh-brand" href="/" aria-label="GameHub home">
          <span className="gh-brand-mark">G</span>
          <span><b>GameHub</b><small>PLAY · CONNECT · COMPETE</small></span>
        </a>
        <div className="gh-account-actions">
          <NetworkStatus />
          <div className="gh-coins" aria-label={(wallet?.balance ?? 0) + " coins"}>
            <span>🪙</span><b>{wallet?.balance ?? 0}</b><small>COINS</small>
          </div>
          {user && <button className="gh-icon-btn" type="button" aria-label="Notifications" onClick={() => setSocialTab('Notifications')}>♧<i /></button>}
          <button className="gh-player-button" type="button" onClick={() => user ? setProfileOpen(true) : setModal('settings')}>
            <span className="gh-player-avatar">{avatar || displayName.slice(0, 1).toUpperCase()}</span>
            <span className="gh-player-name"><b>{displayName}</b><small>{user ? 'Your profile' : 'Guest player'}</small></span>
            <span className="gh-chevron">⌄</span>
          </button>
        </div>
      </header>

      <div className="gh-content">
        <section className="gh-welcome">
          <div className="gh-welcome-copy">
            <span className="gh-kicker">YOUR NEXT FAVOURITE GAME IS HERE</span>
            <h1>{user ? 'Hey, ' + displayName + '!' : 'Welcome to GameHub!'}</h1>
            <p>What do you want to play today?</p>
            <div className="gh-welcome-actions">
              <button className="gh-button gh-button-dark" type="button" onClick={() => openGame('/connect-four?mode=solo&level=Standard')}>Quick play Connect Four <span>→</span></button>
              <button className="gh-button gh-button-light" type="button" onClick={() => openGame(['/pool', '/connect-four', '/tictactoe', '/play/air-hockey'][Math.floor(Math.random() * 5)])}>Surprise me ✨</button>
            </div>
          </div>
          <div className="gh-welcome-art" aria-hidden="true">
            <span className="gh-spark gh-spark-one">✦</span>
            <span className="gh-spark gh-spark-two">✧</span>
            <div className="gh-orbit gh-orbit-one"><i /></div>
            <div className="gh-orbit gh-orbit-two"><i /></div>
            <div className="gh-die gh-die-one">5</div>
            <div className="gh-die gh-die-two">2</div>
            <div className="gh-game-piece">G</div>
            <span className="gh-art-caption">LET'S PLAY!</span>
          </div>
        </section>

        <section className="gh-section" id="gh-games">
          <div className="gh-section-heading">
            <div><span className="gh-kicker">FIND YOUR GAME</span><h2>Pick a game</h2></div>
            <span className="gh-section-note">A little fun goes a long way.</span>
          </div>
          <div className="gh-game-grid">
            <button className="gh-game-card gh-pool" type="button" onClick={() => openGame('/pool')}>
              <span className="gh-game-tag">3D · MULTIPLAYER</span><span className="gh-game-visual gh-pool-visual"><i>8</i><b>●</b></span>
              <span className="gh-game-info"><b>8-Ball Pool</b><small>Line up your shot.</small></span><span className="gh-card-arrow">↗</span>
            </button>
            <button className="gh-game-card gh-connect" type="button" onClick={() => openGame('/connect-four')}>
              <span className="gh-game-tag">QUICK MATCH</span><span className="gh-game-visual gh-connect-visual">{Array.from({length:21},(_,i)=><i key={i} className={i===3||i===8||i===13?'is-red':i===16||i===17?'is-yellow':''}/>)}</span>
              <span className="gh-game-info"><b>Connect Four</b><small>Four in a row wins.</small></span><span className="gh-card-arrow">↗</span>
            </button>
            <button className="gh-game-card gh-ttt" type="button" onClick={() => openGame('/tictactoe')}>
              <span className="gh-game-tag">CLASSIC FAVOURITE</span><span className="gh-game-visual gh-ttt-visual"><i>×</i><i>○</i><i>×</i><i>○</i><i>×</i><i>○</i><i>○</i><i>×</i><i>○</i></span>
              <span className="gh-game-info"><b>X and O</b><small>Simple. Sneaky. Fun.</small></span><span className="gh-card-arrow">↗</span>
            </button>
            <button className="gh-game-card gh-connect" type="button" onClick={() => openGame('/play/air-hockey')}>
              <span className="gh-game-tag">ONLINE · 2 PLAYERS</span>
              <span className="gh-game-visual" style={{display:'grid',placeItems:'center',padding:12}}>
                <span style={{width:'88%',height:'72%',border:'3px solid #a8eee0',borderRadius:12,background:'radial-gradient(ellipse at center,#17665e,#082b35)',display:'flex',alignItems:'center',justifyContent:'space-around',position:'relative'}}>
                  <i style={{width:25,height:25,borderRadius:'50%',background:'#61b8ff',boxShadow:'0 3px 12px #0008'}}/>
                  <b style={{width:13,height:13,borderRadius:'50%',background:'#fff8df',boxShadow:'0 0 12px #fff'}}/>
                  <i style={{width:25,height:25,borderRadius:'50%',background:'#f97362',boxShadow:'0 3px 12px #0008'}}/>
                  <span style={{position:'absolute',height:'100%',borderLeft:'2px dashed #a8eee088'}}/>
                </span>
              </span>
              <span className="gh-game-info"><b>Air Hockey</b><small>Fast matches. Smooth shots.</small></span><span className="gh-card-arrow">↗</span>
            </button>
          </div>
        </section>

        <section className="gh-community-row" id="gh-social">
          <article className="gh-social-panel">
            <div className="gh-section-heading">
              <div><span className="gh-kicker">BETTER TOGETHER</span><h2>Play with people</h2></div>
              <span className="gh-online-pill"><i /> {hub.onlinePlayers ?? '—'} online</span>
            </div>
            <p>Bring your friends, meet new players and make your next match a good one.</p>
            <div className="gh-social-actions">
              {user
                ? <button className="gh-button gh-button-dark" type="button" onClick={() => setSocialTab('Players')}>Play with friends <span>→</span></button>
                : <Link className="gh-button gh-button-dark" to="/login">Play with friends <span>→</span></Link>}
              <button className="gh-button gh-button-outline" type="button" onClick={() => setModal('rooms')}>Join a room</button>
            </div>
            <div className="gh-social-foot"><span>🎮</span><span>Room codes make it easy to play together.</span><button type="button" onClick={() => setModal('rooms')}>See live rooms ({hub.activeRooms ?? rooms.length})</button></div>
          </article>

          <article className="gh-leader-panel">
            <div className="gh-section-heading"><div><span className="gh-kicker">THE WEEKLY RACE</span><h2>Top players</h2></div><button type="button" onClick={() => setModal('leaderboard')}>View all ↗</button></div>
            {leaders.length ? <div className="gh-leader-list">{leaders.slice(0, 3).map((p, i) => <div className="gh-leader-row" key={p.name}><span className={'gh-rank rank-' + i}>{['🥇','🥈','🥉'][i]}</span><span className="gh-leader-avatar">{p.name.slice(0,1).toUpperCase()}</span><b>{p.name}</b><strong>{p.score} <small>pts</small></strong></div>)}</div> : <div className="gh-leader-empty"><span>🏆</span><b>Your name could be here!</b><small>Play matches and climb the leaderboard.</small></div>}
          </article>
        </section>

        <section className="gh-coming">
          <div><span className="gh-kicker">MORE FUN IS ON THE WAY</span><h2>More games are coming!</h2><p>We're making room for even more ways to play.</p></div>
          <div className="gh-coming-games"><span><b>🎲</b>Ludo <small>SOON</small></span><span><b>🃏</b>Whot <small>SOON</small></span><span><b>🌾</b>Ayo <small>SOON</small></span></div>
        </section>

        {error && <div className="gh-live-error" role="status">{error}<button type="button" onClick={() => setError('')} aria-label="Dismiss">×</button></div>}
        <footer className="gh-footer"><b>GameHub</b><span>Play fair. Be kind.</span><div><button type="button" onClick={() => setModal('settings')}>Settings</button></div></footer>
      </div>

      {socialTab && user && <SocialModal initialTab={socialTab} user={user} onClose={() => { setSocialTab(''); navigate('/'); }} />}
      {modal === 'rooms' && <RoomsModal rooms={rooms} onClose={() => setModal(null)} onJoin={joinRoom} name={name} setName={rememberName} />}
      {modal === 'leaderboard' && <LeaderboardModal leaders={leaders} onClose={() => setModal(null)} />}
      {modal === 'settings' && <SettingsModal onClose={() => setModal(null)} user={user} profile={profile} logout={logout} />}
      {modal === 'voice' && <VoiceModal onClose={() => setModal(null)} />}
      {profileOpen && user && <ProfileModal onClose={() => setProfileOpen(false)} user={user} profile={profile} />}
      {modal === 'activity' && <Modal title="Live Activity" onClose={() => setModal(null)}><ActivityList activity={activity} /></Modal>}
    </main>
  );
}
