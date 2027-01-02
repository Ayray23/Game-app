import React from 'react';
import { Link } from 'react-router-dom';
import { Rules } from './ArenaBoard';
import { levels } from '../lib/strategy';
import { save } from '../lib/arenaRecords';
import GameLobbyArt from '../component/GameLobbyArt';

const icons={
 online:'M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M9 17a5 5 0 0 1 6 0M12 20h.1',
 local:'M8 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21v-2a6 5 0 0 1 12 0v2M16 5a4 4 0 0 1 0 7M17 15q5 0 5 6',
 bot:'M12 3v3m-7 3h14v10H5zM9 13h.1M15 13h.1M9 16q3 2 6 0',
 arrow:'M5 12h14m-6-6 6 6-6 6',
};
function Icon({id}){return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icons[id]}/></svg>}

export default function MatchMenu({mode,setMode,level,setLevel}){
 return <main className="match-menu xo-simple">
  <div className="match-wrap">
   <header className="xo-simple-header">
    <Link to="/">← GameHub</Link>
    <nav><Link to="?mode=ranks">Rankings</Link><Link to="?mode=history">Replays</Link></nav>
   </header>
   <section className="xo-welcome">
    <div className="xo-title-mark"><span>X</span><span>O</span></div>
    <div><p className="xo-eyebrow">QUICK MATCH</p><h1>How do you want to play?</h1><p>Pick a game mode and jump straight in.</p></div>
   </section>
   <section className="xo-mode-grid" aria-label="Choose how to play">
    <Link className="xo-mode-card xo-online" to={'/tictactoeonline?rules='+mode}>
     <span className="xo-card-icon"><Icon id="online"/></span>
     <span className="xo-card-copy"><strong>Play online</strong><small>Challenge friends or join a room</small></span>
     <span className="xo-card-arrow"><Icon id="arrow"/></span>
     <span className="xo-card-tag">PLAY WITH FRIENDS</span>
    </Link>
    <Link className="xo-mode-card xo-local" to={'?mode=local&rules='+mode}>
     <span className="xo-card-icon"><Icon id="local"/></span>
     <span className="xo-card-copy"><strong>Play together</strong><small>Two players, one device</small></span>
     <span className="xo-card-arrow"><Icon id="arrow"/></span>
     <span className="xo-card-tag">LOCAL MULTIPLAYER</span>
    </Link>
    <div className="xo-mode-card xo-computer">
     <span className="xo-card-icon"><Icon id="bot"/></span>
     <span className="xo-card-copy"><strong>Play the computer</strong><small>Practice at your own pace</small></span>
     <label className="xo-level-select"><span>Difficulty</span><select aria-label="Computer difficulty" value={level} onChange={e=>{const n=Number(e.target.value);setLevel(n);save('level',n)}}>{levels.map((name,i)=><option key={name} value={i}>{name}</option>)}</select></label>
     <Link className="xo-play-button" to={'?mode=solo&rules='+mode}>Play now <Icon id="arrow"/></Link>
    </div>
   </section>
   <details className="xo-more-options">
    <summary>More options <span>Rules and game modes</span></summary>
    <div className="xo-more-content">
     <div className="xo-rules-setting"><b>Game rules</b><Rules mode={mode} setMode={setMode}/></div>
     <div className="xo-extra-modes"><b>Try a challenge</b><div><Link to={'?mode=survival&rules='+mode}>Survival</Link><Link to={'?mode=cup&rules='+mode}>Knockout cup</Link></div></div>
    </div>
   </details>
   <footer className="xo-footer">Simple to learn. Fun to master.</footer>
  </div>
 </main>;
}
