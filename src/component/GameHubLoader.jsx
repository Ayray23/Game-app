import React from 'react';
const TITLES={hub:'Getting your games ready',pool:'Setting up the table',ttt:'Preparing the board',connect4:'Lining up the discs','air-hockey':'Warming up the rink'};
export default function GameHubLoader({game='hub',label}){
 const type=TITLES[game]?game:'hub';
 return <main className="gamehub-loader" data-game={type} role="status" aria-label={label||TITLES[type]}>
  <div className="gh-loader-stage" aria-hidden="true">
   {type==='pool'?<div className="gh-pool-table"><i className="gh-pool-cue"/><i className="gh-pool-ball gh-ball-white"/><i className="gh-pool-ball gh-ball-eight">8</i><i className="gh-pool-ball gh-ball-gold"/><i className="gh-pool-ball gh-ball-red"/>{['a','b','c','d'].map(x=><i key={x} className={'gh-pool-pocket gh-pocket-'+x}/>)}</div>
   :type==='ttt'?<div className="gh-ttt-board">{['X','O','','O','X','','','O','X'].map((m,i)=><i key={i} className={m?'filled':''}>{m}</i>)}</div>
   :type==='connect4'?<div className="gh-connect-board">{Array.from({length:42},(_,i)=><i key={i} className={[10,17,24].includes(i)?'gold':[12,19].includes(i)?'coral':''}/>)}<b className="gh-falling-disc"/></div>
   :type==='air-hockey'?<div className="gamehub-loading-scene"><div className="gh-loading-orbit"><i/><i/><i/></div><div className="gh-loading-puck"/><div className="gh-loading-paddle gh-loading-left"/><div className="gh-loading-paddle gh-loading-right"/><div className="gh-loading-line"/></div>
   :<div className="gh-hub-games"><i className="gh-hub-tile gh-hub-pool"><b>8</b></i><i className="gh-hub-tile gh-hub-ttt"><b>×</b><b>○</b></i><i className="gh-hub-tile gh-hub-four"><b/><b/><b/></i><i className="gh-hub-tile gh-hub-hockey"><b/></i></div>}
  </div>
  <div className="gamehub-loading-wordmark"><b>{type==='hub'?'GAMEHUB':type==='ttt'?'TIC-TAC-TOE':type==='connect4'?'CONNECT FOUR':type==='pool'?'8-BALL POOL':'AIR HOCKEY'}</b><span>{label||TITLES[type]}</span></div>
  <div className="gh-loader-progress" aria-hidden="true"><i/></div>
 </main>;
}