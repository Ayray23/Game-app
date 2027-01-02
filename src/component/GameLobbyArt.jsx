import React from 'react';

export default function GameLobbyArt({ type = 'ttt' }) {
  const isFour = type === 'connect4';
  return (
    <div className={'gh-game-art ' + (isFour ? 'gh-art-four' : 'gh-art-ttt')} role="img" aria-label={isFour ? 'Connect Four game board preview' : 'Tic-Tac-Toe board preview'}>
      <div className="gh-art-label"><span>GAMEHUB / ARCADE</span><b>{isFour ? 'DROP · MATCH · WIN' : 'THINK · PLAY · WIN'}</b></div>
      {isFour ? (
        <svg viewBox="0 0 620 440" aria-hidden="true">
          <defs><linearGradient id="ghBoard" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#397d70"/><stop offset="1" stopColor="#17483f"/></linearGradient><radialGradient id="ghRed" cx=".3" cy=".2"><stop stopColor="#ffc1a2"/><stop offset=".55" stopColor="#ed725c"/><stop offset="1" stopColor="#a83e39"/></radialGradient><radialGradient id="ghGold" cx=".3" cy=".2"><stop stopColor="#fff0b9"/><stop offset=".58" stopColor="#e8bb61"/><stop offset="1" stopColor="#9b6b2d"/></radialGradient></defs>
          <rect x="72" y="38" width="476" height="364" rx="34" fill="#071d1b" opacity=".7"/>
          <rect x="85" y="25" width="450" height="350" rx="30" fill="url(#ghBoard)" stroke="#d8bc7c" strokeWidth="5"/>
          {Array.from({length:42},(_,i)=>{const c=i%7,r=Math.floor(i/7);const filled=[[0,0],[1,0],[2,0],[3,1],[4,1],[5,1],[6,0],[10,0],[14,1],[18,1],[22,0],[27,0],[31,1],[34,1],[38,0]][i];return <circle key={i} cx={125+c*61.5} cy={66+r*53} r="19" fill={filled?(i%3===0?'url(#ghGold)':'url(#ghRed)'):'#09221f'} stroke="#a8d5c4" strokeOpacity=".22" strokeWidth="3"/>;})}
          <path d="M85 392h450" stroke="#d8bc7c" strokeWidth="5" strokeLinecap="round"/>
        </svg>
      ) : (
        <svg viewBox="0 0 620 440" aria-hidden="true">
          <defs><linearGradient id="ghTtt" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#245c50"/><stop offset="1" stopColor="#0c2926"/></linearGradient></defs>
          <rect x="65" y="24" width="490" height="390" rx="34" fill="#071d1b" opacity=".7"/>
          <rect x="78" y="12" width="464" height="390" rx="30" fill="url(#ghTtt)" stroke="#d8bc7c" strokeWidth="4"/>
          <g stroke="#d5c18d" strokeWidth="9" strokeLinecap="round"><path d="M232 58v298M388 58v298M122 142h376M122 272h376"/></g>
          <g fill="none" stroke="#e6c27e" strokeWidth="15" strokeLinecap="round"><path d="m137 70 70 65m0-65-70 65M410 286l70 65m0-65-70 65"/></g>
          <g fill="none" stroke="#a9dfd0" strokeWidth="15"><circle cx="310" cy="102" r="43"/><circle cx="155" cy="207" r="43"/><circle cx="465" cy="207" r="43"/></g>
          <path d="m282 300 56 56m0-56-56 56" stroke="#e6c27e" strokeWidth="15" strokeLinecap="round"/>
        </svg>
      )}
      <div className="gh-art-caption"><span>{isFour ? 'RED VS GOLD' : 'X VS O'}</span><b>YOUR NEXT MATCH STARTS HERE</b></div>
    </div>
  );
}
