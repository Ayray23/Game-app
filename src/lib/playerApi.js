import {auth} from '../firebase';

const base=(import.meta.env.VITE_SOCKET_URL || (import.meta.env.DEV?'http://localhost:5000':'https://game-server-1-sxiw.onrender.com')).replace(/\/$/,'');
export async function refreshLoginName(user){
  const token=await user.getIdToken();
  const response=await fetch(base+'/player/refresh-name',{
    method:'POST',headers:{Authorization:'Bearer '+token},
    redirect:'error',signal:AbortSignal.timeout(45000)
  });
  if(!response.ok)throw Error('Could not refresh username');
}
export async function usernameLogin(username,password){
  const response=await fetch(base+'/player/login',{
    method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
    body:JSON.stringify({username,password,key:auth.app.options.apiKey}),
    signal:AbortSignal.timeout(60000)
  });
  if(!response.ok)throw Object.assign(new Error('Login failed'),{code:response.status===401?'auth/invalid-credential':response.status===429?'auth/too-many-requests':'username-unavailable'});
  return (await response.json()).token;
}

const prefix=uid=>'xo:user:'+uid+':';
export function storageKey(key){
  if(auth?.currentUser)return prefix(auth.currentUser.uid)+key;
  return key.startsWith('ticTacToe')?key:'xo:'+key;
}
let current;
let status='Device only';
export const syncStatus=()=>status;
export function subscribeSync(fn){
  window.addEventListener('xo-sync',fn);
  return ()=>window.removeEventListener('xo-sync',fn);
}
function report(value){
  status=value;
  window.dispatchEvent(new Event('xo-sync'));
}
export function write(key,value){
  const user=auth?.currentUser;
  const raw=JSON.stringify(value);
  localStorage.setItem(storageKey(key),raw);
  if(!user)return;
  report("Saving…");
  localStorage.setItem(prefix(user.uid)+'dirty:'+key,'1');
  if(current?.uid===user.uid)current.schedule();
}
export function syncPlayer(user,onReady){
  if(!user){report("Device only");onReady();return ()=>{}}
  report("Syncing…");
  const id=prefix(user.uid);
  let stopped=false,running=false,timer,loaded=false;
  const ready=()=>{if(!stopped)onReady()};
  const fallback=setTimeout(ready,3500);
  const schedule=(delay=350)=>{
    clearTimeout(timer);
    if(!stopped)timer=setTimeout(sync,delay);
  };
  async function request(data){
    const token=await user.getIdToken();
    if(stopped||user.uid!==auth.currentUser?.uid)throw Error('Session changed');
    const r=await fetch(base+'/player/progress',{
      method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      cache:'no-store',redirect:'error',signal:AbortSignal.timeout(45000),
      body:data?JSON.stringify(data):undefined,
    });
    if(!r.ok)throw Error('Sync unavailable');
    return r;
  }
  async function sync(){
    if(stopped)return;
    if(running){schedule(800);return}
    running=true;
    try{
      if(!loaded){
        const remote=await (await request()).json();
        if(stopped)return;
        for(const [key,raw] of Object.entries(remote)){
          if(!localStorage.getItem(id+'dirty:'+key))localStorage.setItem(id+key,raw);
        }
        loaded=true;
        clearTimeout(fallback);ready();
      }
      const data={};
      for(const k of Object.keys(localStorage)){
        if(k.startsWith(id+'dirty:')){
          const key=k.slice((id+'dirty:').length);
          const raw=localStorage.getItem(id+key);
          if(raw!==null)data[key]=raw;
        }
      }
      if(Object.keys(data).length){
        await request(data);
        for(const [key,value] of Object.entries(data)){
          if(localStorage.getItem(id+key)===value)localStorage.removeItem(id+'dirty:'+key);
        }
      }
      if(!stopped&&!Object.keys(localStorage).some(k=>k.startsWith(id+'dirty:')))report('Synced');
    }catch{if(!stopped)report('Saved locally · sync pending');schedule(15000)}
    finally{running=false}
  }
  current={uid:user.uid,schedule};
  const resume=()=>schedule(0);
  window.addEventListener('online',resume);
  document.addEventListener('visibilitychange',resume);
  sync();
  return ()=>{stopped=true;clearTimeout(timer);clearTimeout(fallback);window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume);current=null};
}
