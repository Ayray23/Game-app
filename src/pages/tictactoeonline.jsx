import InviteFriend from '../hub/InviteFriend';
import {useAuth} from '../context/AuthContext';
import React,{useEffect,useRef,useState}from'react';
import{io}from'socket.io-client';
import{useNavigate}from'react-router-dom';
import{sounds}from'../lib/audio';
import VoiceChat from'../component/VoiceChat';
import GameHUD from'../component/GameHUD';import{auth}from'../firebase';

const SOCKET_URL=import.meta.env.DEV?'http://localhost:5000':(import.meta.env.VITE_SOCKET_URL||'https://game-server-1-sxiw.onrender.com');
const socket=io(SOCKET_URL,{autoConnect:false});
const makeCode=()=>Math.random().toString(36).slice(2,8).toUpperCase(),getQueryRoom=()=>new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase()||'';

import './onlineArena.css';

function Invite({roomId}){
 const [feedback,setFeedback]=useState('');
 const url=new URL('/tictactoeonline',location.origin);
 url.searchParams.set('room',roomId);
 const text='Play X and O with me on GameHub! Room '+roomId+'\n'+url.href;
 async function copy(){
  try{await navigator.clipboard.writeText(url.href);setFeedback('Link copied')}
  catch{setFeedback(url.href)}
 }
 return <div className="invite">
  <InviteFriend roomId={roomId}/>
  <a href={'https://wa.me/?text='+encodeURIComponent(text)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
  <button onClick={copy}>Copy link</button>
  {feedback&&<small role="status">{feedback}</small>}
 </div>
}

export default function TictactoeOnline(){const queryRoom=getQueryRoom();
 const navigate=useNavigate(); const {user,loading}=useAuth();
 const[phase,setPhase]=useState('setup'),[name,setName]=useState(null),[roomInput,setRoomInput]=useState(queryRoom),[roomId,setRoomId]=useState(''),[symbol,setSymbol]=useState(null),[board,setBoard]=useState(Array(9).fill(null)),[players,setPlayers]=useState([]),[turn,setTurn]=useState('X'),[status,setStatus]=useState('waiting'),[winner,setWinner]=useState(null),[draw,setDraw]=useState(false),[scores,setScores]=useState([]),[round,setRound]=useState(1),[error,setError]=useState(''),[messages,setMessages]=useState([]),[message,setMessage]=useState('');
 const [open,setOpen]=useState(false),[unread,setUnread]=useState(0);
 const trigger=useRef(null),closeButton=useRef(null);
 const closeChat=()=>{setOpen(false);trigger.current?.focus()};
 useEffect(()=>{
  const media=matchMedia('(max-width:960px)');
  const reset=()=>{setOpen(false);setUnread(0)};
  media.addEventListener('change',reset);
  return ()=>media.removeEventListener('change',reset);
 },[]);
 useEffect(()=>{
  if(!open)return;
  setUnread(0);
  closeButton.current?.focus();
  const viewport=window.visualViewport;
  const resize=()=>document.documentElement.style.setProperty('--chat-height',(viewport?.height||innerHeight)+'px');
  resize();
  viewport?.addEventListener('resize',resize);
  return ()=>{viewport?.removeEventListener('resize',resize);document.documentElement.style.removeProperty('--chat-height')};
 },[open]);
 const chatRef=useRef(null),symbolRef=useRef(null);

 useEffect(()=>{
  const onCreated=({roomId:id,symbol:assigned})=>{setRoomId(id);symbolRef.current=assigned;setSymbol(assigned);setPhase('waiting');setStatus('waiting');setError('');sounds.join()};
  const onJoined=({roomId:id,symbol:assigned})=>{setRoomId(id);symbolRef.current=assigned;setSymbol(assigned);setPhase('game');setError('');sounds.join()};
  const onState=state=>{setRoomId(state.roomId||'');setBoard(Array.isArray(state.board)&&state.board.length===9?state.board:Array(9).fill(null));setTurn(state.currentTurn||'X');setPlayers(Array.isArray(state.players)?state.players:[]);setScores(Array.isArray(state.scores)?state.scores:[]);setRound(state.round||1);setWinner(Number.isInteger(state.winner)?state.winner:null);setDraw(!!state.draw);setStatus(state.status||'waiting');setPhase(state.status==='waiting'?'waiting':state.status==='finished'?'finished':'game')};
  const onChat=msg=>{if(!chatRef.current?.clientHeight)setUnread(n=>n+1);setMessages(v=>[...v.slice(-49),msg]);sounds.message()};
  const onError=msg=>setError(msg);
  const onLeft=()=>{setPhase('waiting');setStatus('waiting');setPlayers([]);setBoard(Array(9).fill(null))};
  const saveSeat=key=>{socket.auth.seat=key};
 const expired=()=>{delete socket.auth.seat;setOpen(false);setPhase('setup');setError('Room session expired. Please rejoin.')};
 socket.on('seatKey',saveSeat);socket.on('seatExpired',expired);socket.on('roomHistory',setMessages);
 let active=true;socket.on('roomCreated',onCreated);socket.on('roomJoined',onJoined);socket.on('game-state',onState);socket.on('chat-message',onChat);socket.on('errorMessage',onError);socket.on('playerLeft',onLeft);const connect=async()=>{let token=null;try{token=await auth?.currentUser?.getIdToken?.()||null}catch{/* Guest play remains available. */}if(!active)return;socket.auth={recoverSeat:true,token};socket.connect()};connect();
  return()=>{socket.off('seatKey',saveSeat);socket.off('seatExpired',expired);socket.off('roomHistory',setMessages);active=false;socket.off('roomCreated',onCreated);socket.off('roomJoined',onJoined);socket.off('game-state',onState);socket.off('chat-message',onChat);socket.off('errorMessage',onError);socket.off('playerLeft',onLeft);socket.disconnect()};
 },[]);
 useEffect(()=>{chatRef.current?.scrollTo({top:chatRef.current.scrollHeight,behavior:'smooth'});},[messages,open]);

 const displayName=name ?? ((localStorage.getItem('gamehub_remember_name')!=='0' && localStorage.getItem('gamehub_name')) || user?.displayName || '').slice(0,20);
 const enterName=displayName.trim().slice(0,20),meSlot=players.findIndex(p=>p.id===socket.id),myTurn=phase==='game'&&turn===symbol&&!winner&&!board.every(Boolean);
 const createRoom=()=>{if(!enterName)return setError('Enter your name first.');setError('');socket.emit('createRoom',{roomId:makeCode(),name:enterName,game:'ttt'})};
 const joinRoom=()=>{if(!enterName)return setError('Enter your name first.');if(!roomInput.trim())return setError('Enter a room code.');setError('');socket.emit('joinRoom',{roomId:roomInput.trim().toUpperCase(),name:enterName,game:'ttt'})};
 const move=index=>{if(!myTurn||board[index])return;sounds.move();socket.emit('make-move',{roomId,index})};
 const sendMessage=e=>{e.preventDefault();if(!message.trim()||!roomId)return;socket.emit('chat-message',{roomId,text:message});setMessage('')};

 if(phase==='setup')return <main className="game-shell">
  <section className="setup-card xo-setup">
   <button className="back-link" onClick={()=>navigate('/tictactoe')}>← Game modes</button>
   <div className="eyebrow">X AND O · ONLINE</div>
   <h1>{queryRoom?'Join a room':'Play online'}</h1>
   <p className="muted">{queryRoom?'Choose the name your opponent will see.':'Create a room or join a friend using their code.'}</p>
   {!queryRoom&&!loading&&!user&&<p><button className="back-link" onClick={()=>navigate('/login',{state:{from:'/tictactoeonline'}})}>Sign in</button> to invite GameHub friends.</p>}
   <form className="setup-actions" onSubmit={e=>{
     e.preventDefault();
     if(queryRoom||roomInput.trim())joinRoom();else createRoom();
   }}>
    <label>Your name<input autoComplete="nickname" value={displayName} onChange={e=>{setName(e.target.value);setError('')}} placeholder="Your display name" maxLength={20} required/></label>
    {!queryRoom&&<><button type="button" className="primary-btn" onClick={createRoom}>Create Room</button><span className="muted">or join a room</span></>}
    <label>Room code<input value={roomInput} onChange={e=>{setRoomInput(e.target.value.toUpperCase());setError('')}} placeholder="ROOM CODE" maxLength={8}/></label>
    <button className={queryRoom?'primary-btn':'secondary-btn'} type="submit" disabled={!queryRoom&&!roomInput.trim()}>Join room</button>
    {error&&<div role="alert" className="error-box">{error}</div>}
   </form>
   {queryRoom&&<button className="back-link" onClick={()=>{setRoomInput('');setError('');navigate('/tictactoeonline',{replace:true})}}>Create a different room</button>}
  </section>
 </main>;

 return <main className="game-shell online-xo"><div className="online-layout"><section className="game-card" inert={open}>
  <GameHUD title="Tic-Tac-Toe" roomId={roomId} players={players} scores={scores} round={round} meSlot={meSlot} status={status} winner={winner} draw={draw} notice={status==="waiting"?"Waiting for opponent…":status==="finished"?(draw?"Round draw":winner===meSlot?"Round won!":"Round lost"):turn===symbol?"Your turn":"Opponent’s turn"} onExit={()=>navigate('/tictactoe')}>
   <div className="status" role="status">{symbol} · {status==='waiting'?'Waiting for opponent…':status==='finished'?(draw?'Draw game':winner===meSlot?'Round won!':'Opponent won'):turn===symbol?'Your turn':'Opponent’s turn'}</div>
   {status==='waiting'&&<Invite key={roomId} roomId={roomId}/>}
   <div className="game-board-surface"><div className="online-board">{board.map((square,i)=><button key={i} aria-label={`Square ${i+1}, ${square||"empty"}`} className={square==='X'?'cell x':square==='O'?'cell o':'cell'} onClick={()=>move(i)} disabled={!myTurn||!!square}>{square==='X'?'✕':square==='O'?'○':''}</button>)}</div></div>
   <VoiceChat socket={socket} roomId={roomId} players={players}/>
   {error&&<div className="error-box">{error}</div>}
  </GameHUD>
 </section>
 <button className="chat-launch" ref={trigger} aria-label="Open game chat" aria-expanded={open} onClick={()=>setOpen(true)}>
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-6 4V5a2 2 0 0 1 2-2Z M7 9h10M7 13h6"/></svg>
  {unread>0&&<b>{unread}</b>}
 </button>
 {open&&<div className="chat-shade" onClick={closeChat}/>}
 <aside className={'chat-card'+(open?' expanded':'')} aria-label="Game chat" onKeyDown={e=>{if(open&&e.key==='Escape')closeChat()}}><div className="chat-header"><b>Game Chat</b><span>{players.length}/2 online</span><button className="chat-close" ref={closeButton} aria-label="Close chat" onClick={closeChat}>×</button></div><div className="chat-messages" ref={chatRef}>{messages.length===0&&<div className="muted chat-empty">Keep the match friendly 👋</div>}{messages.map(m=><div className="chat-message" key={m.id}><strong>{m.name}</strong><span>{m.text}</span></div>)}</div><form className="chat-form" onSubmit={sendMessage}><input value={message} onChange={e=>setMessage(e.target.value)} placeholder="Type a message…" maxLength={300}/><button aria-label="Send message" type="submit">➤</button></form></aside></div></main>;
}