const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const home='http://127.0.0.1:5173';
const user='MiXeD'+randomUUID().slice(0,8),email=user+'@example.test',pass=randomUUID();
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'game-test-'))
let ctx;
async function open(dir){
 ctx=await chromium.launchPersistentContext(dir,{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const p=ctx.pages()[0];p.setDefaultTimeout(12000)
 p.on('pageerror',e=>console.log(e.message.slice(0,100)))
 return p
}
async function login(p,account,signup=false){
 await p.goto(home+(signup?'/signup':'/login'));
 if(signup){
  await p.locator('[name=username]').fill(user);
  await p.locator('[name=confirm]').fill(pass)
 }
 await p.locator('[name=email]').fill(account)
 await p.locator('[name=password]').fill(pass)
 await p.click('.auth-submit')
 try{await p.waitForURL(home+'/');await p.getByText('Signed in',{exact:true}).waitFor()}
 catch(e){console.log((await p.locator('.auth-error').allTextContents()));throw e}
}
(async()=>{
 try{
  let p=await open(profile)
  await login(p,email,true)
  await p.goto(home+'/tictactoe?mode=local')
  const posted=p.waitForResponse(r=>r.url().endsWith('/player/progress')&&r.request().method()==='POST'&&r.status()===204)
  await p.locator('.cell').first().click()
  await p.reload()
  await p.waitForSelector('.cell.x')
  for(const n of [3,1,4,2])await p.locator('.cell').nth(n).click()
  await posted
  await ctx.close()
  p=await open(profile)
  await p.goto(home+'/login')
  await p.getByText('Signed in',{exact:true}).waitFor()
  console.log('Full browser restart retained login')
  await ctx.close()
  p=await open('')
  await login(p,"@"+user.toLowerCase())
  await p.goto(home+'/tictactoe?mode=local')
  await p.getByText('1 – 0',{exact:true}).waitFor()
  await p.goto(home+'/tictactoe?mode=history')
  await p.waitForSelector('section button')
  console.log('Username sign-in and second-browser score and replay passed')
  await ctx.close()
  p=await open('')
  await login(p,email)
  console.log('Email sign-in passed')
 }finally{await ctx?.close();fs.rmSync(profile,{recursive:true,force:true})}
})()
