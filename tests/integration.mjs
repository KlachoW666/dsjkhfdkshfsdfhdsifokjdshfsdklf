import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import {createBackend} from '../backend.mjs';
const directory=await mkdtemp(fileURLToPath(new URL('./backend-test-',import.meta.url)));
const backend=createBackend(directory);const server=http.createServer(async(q,r)=>{if(!await backend.handle(q,r)){r.writeHead(404);r.end()}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;let checks=0;
function client(){let cookie='',csrf='';return async(p,body,status=200,headers={})=>{const response=await fetch(base+'/api/'+p,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json','X-CSRF-Token':csrf}:{}),Cookie:cookie,...headers},body:body?JSON.stringify(body):undefined});const data=await response.json();assert.equal(response.status,status,p+' '+JSON.stringify(data));checks++;if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];if(data.csrf)csrf=data.csrf;return data}}
const admin=client(),player=client(),other=client(),guest=client();
try{
 assert.equal((await guest('me')).setupRequired,true);
 await guest('auth/register',{username:'tooearly',password:'LongValidPassword12'},409);
 await admin('setup',{username:'admin',password:'short'},400);
 await admin('setup',{username:'admin',password:'LongValidPassword12'},201);
 await admin('setup',{username:'second',password:'LongValidPassword12'},409);
 await admin('auth/login',{username:'admin',password:'LongValidPassword12'});
 await player('auth/register',{username:'player',password:'PlayerPassword123'},201);
 await other('auth/register',{username:'operator',password:'OperatorPassword123'},201);
 await player('auth/login',{username:'player',password:'PlayerPassword123'});
 await player('admin/users',undefined,403);
 await player('requests',{type:'deposit',amount:1},400);
 await player('requests',{type:'deposit',amount:100},403,{'X-CSRF-Token':'wrong'});
 await player('requests',{type:'deposit',amount:100},403,{Origin:'https://attacker.invalid'});
 const r=await player('requests',{type:'deposit',amount:100},201);
 await admin('admin/request',{id:r.id,status:'approved',note:'Local credit'});
 await admin('admin/request',{id:r.id,status:'approved',note:'duplicate'},409);
 let profile=await player('profile');assert.equal(profile.user.balance,10000);assert.equal(profile.grants.length,1);assert.equal(profile.grants[0].amount,17000);checks+=3;
 const welcome=(await player('bonuses')).find(b=>b.code==='welcome');assert.equal(welcome.eligible,true);await player('bonuses/claim',{id:welcome.id});await player('bonuses/claim',{id:welcome.id},409);
 assert.equal((await player('profile')).user.balance,27000);checks++;
 assert.equal((await player('profile')).user.spins,50);checks++;
 for(const [ordinal,expectedSpins,expectedAmount] of [[2,75,18000],[3,100,20000]]){const deposit=await player('requests',{type:'deposit',amount:100},201);await admin('admin/request',{id:deposit.id,status:'approved',note:'Ordinal '+ordinal});const profile=await player('profile');const grant=profile.grants.find(g=>g.amount===expectedAmount);assert.ok(grant);assert.equal(grant.spins,expectedSpins);checks+=2;}
 await admin('admin/bonus',{code:'spin-only',title:'Spin-only grant',kind:'fixed',amount:0,rate:0,minRank:1,cooldown:86400,minWager:0,enabled:true,description:'Manual FS integration',depositNumber:1,spins:0});
 const spinRule=(await player('bonuses')).find(b=>b.code==='spin-only');await player('bonuses/claim',{id:spinRule.id});await admin('admin/grant',{userId:2,bonusId:spinRule.id,amount:0,spins:7,note:'Manual FS only'});assert.equal((await player('bonuses')).find(b=>b.id===spinRule.id).eligible,true);checks++;
 await player('bonuses/claim',{id:spinRule.id});assert.equal((await player('profile')).user.spins,57);checks++;
 const withdrawal=await player('requests',{type:'withdrawal',amount:10},201);assert.equal((await player('profile')).user.balance,46000);checks++;
 await admin('admin/request',{id:withdrawal.id,status:'rejected',note:'rejected'});await admin('admin/request',{id:withdrawal.id,status:'rejected',note:'duplicate'},409);assert.equal((await player('profile')).user.balance,47000);checks++;
 await admin('admin/activity',{userId:2,wager:200,loss:20,note:'Manual integration activity'});
 const bonuses=await player('bonuses');assert.equal(bonuses.find(b=>b.code==='cashback').available,500);assert.equal(bonuses.find(b=>b.code==='rakeback').available,200);assert.equal(bonuses.find(b=>b.code==='weekly').eligible,true);checks+=3;
 await player('bonuses/claim',{id:bonuses.find(b=>b.code==='weekly').id});await player('bonuses/claim',{id:bonuses.find(b=>b.code==='weekly').id},409);
 await admin('admin/grant',{userId:2,bonusId:1,amount:5,note:'Direct reward'});await player('bonuses/claim',{id:welcome.id});
 await admin('admin/promo',{code:'TEST',amount:2,maxUses:1,expires:'2030-01-01T00:00:00Z',enabled:true});await player('promos/redeem',{code:'test'});await player('promos/redeem',{code:'TEST'},409);
 const t=await player('tickets',{subject:'Support test',body:'A valid support ticket'},201);await admin('admin/ticket',{id:t.id,reply:'Saved answer',status:'answered'});assert.equal((await player('profile')).tickets[0].reply,'Saved answer');checks++;
 await admin('admin/content',{slug:'welcome-news',title:'Hello',body:'Published local content',image:'assets/bonuses.png',published:true});assert.equal((await guest('content'))[0].slug,'welcome-news');checks++;
 await admin('admin/settings',{registration:false,notice:'Saved notice'});await guest('auth/register',{username:'blockedregister',password:'LongValidPassword12'},403);
 await admin('admin/user',{id:3,role:'operator',status:'active',rank:1});await other('auth/login',{username:'operator',password:'OperatorPassword123'});await other('admin/settings',undefined,403);await other('admin/ticket',{id:t.id,reply:'Operator answer',status:'answered'});
 assert.equal((await other('profile')).grants.length,0);checks++;
 await admin('admin/user',{id:1,role:'player',status:'blocked',rank:1},409);
 await admin('admin/adjust',{userId:2,amount:-999999,note:'Insufficient balance'},409);
 const before=(await admin('admin/audit')).length;assert.ok(before>=15);checks++;
 await player('chat',{body:'Saved public chat'},201);assert.equal((await guest('chat'))[0].body,'Saved public chat');checks++;
 await admin('admin/user',{id:2,role:'player',status:'blocked',rank:1});await player('profile',undefined,401);
 await other('admin/audit',undefined,403);
 assert.ok((await admin('admin/media')).some(f=>f.name==='bonuses.png'));checks++;
 await admin('admin/grant',{userId:3,bonusId:1,amount:7,note:'Cancel grant test'});
 const available=(await admin('admin/grants')).find(g=>g.user_id===3&&g.status==='available');
 await admin('admin/cancel-grant',{id:available.id});await admin('admin/cancel-grant',{id:available.id},409);
 await admin('admin/revoke-sessions',{userId:3});await other('profile',undefined,401);
 await admin('admin/password',{userId:3,password:'ChangedOperatorPassword12'});
 await other('auth/login',{username:'operator',password:'OperatorPassword123'},401);
 await other('auth/login',{username:'operator',password:'ChangedOperatorPassword12'});
 const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'LongValidPassword12'})});assert.equal(login.status,200);
 const copy=await fetch(base+'/api/admin/backup',{headers:{Cookie:login.headers.get('set-cookie').split(';')[0]}});assert.equal(copy.status,200);assert.equal(Buffer.from(await copy.arrayBuffer()).subarray(0,15).toString(),'SQLite format 3');checks+=3;
 const ledger=await admin('admin/ledger');assert.equal(ledger.filter(l=>l.reference==='request:'+r.id).length,1);checks++;
 const last=backend.db.prepare('SELECT balance FROM users WHERE id=2').get().balance;const sum=backend.db.prepare('SELECT sum(amount) value FROM ledger WHERE user_id=2').get().value;assert.equal(last,sum);checks++;

}finally{await new Promise(resolve=>server.close(resolve));backend.db.close()}

const reopened=new DatabaseSync(path.join(directory,'casino.sqlite'));try{assert.equal(reopened.prepare('SELECT count(*) n FROM users').get().n,3);assert.ok(reopened.prepare('SELECT count(*) n FROM bonus_grants').get().n>0);checks+=2}finally{reopened.close()}
console.log(JSON.stringify({checks,directory,result:'PASS',journalConsistent:true,duplicateCreditsBlocked:true,rolesAndCsrfVerified:true,bonusesLinkedToProfiles:true,persistenceVerified:true}));
