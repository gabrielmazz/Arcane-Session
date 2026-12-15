const {test}=require('node:test');
const assert=require('node:assert/strict');
const {WebSocket}=require('ws');
const {relay}=require('./server.cjs');
const valid='chrome-extension://'+'a'.repeat(32);
const media='a'.repeat(64);
const stopped={paused:true,rate:1,time:42};
function next(ws,type,match=()=>true){
 return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{ws.off('message',read);reject(new Error('Missing '+type));},1500);
   function read(data){const m=JSON.parse(data.toString());if(m.type!==type||!match(m))return;clearTimeout(timer);ws.off('message',read);resolve(m);}
   ws.on('message',read);
 });
}
function send(ws,msg){ws.send(JSON.stringify(msg));}
async function open(port,origin=valid){
 const ws=new WebSocket('ws://127.0.0.1:'+port+'/salas',{origin});
 await new Promise((yes,no)=>{ws.once('open',yes);ws.once('error',no);});
 return ws;
}
test('duas conexões: participantes, mesmo vídeo, autoridade, posição, pausa e encerramento',async()=>{
 const app=relay();
 await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 const port=app.server.address().port;
 try{
   await assert.rejects(open(port,'https://example.com'),/403/);
   const host=await open(port), peer=await open(port), wrong=await open(port);
   let event=next(host,'welcome');
   send(host,{type:'create',media,name:'Gabriel',avatar:'ghostfilm',state:stopped});
   const welcome=await event;
   assert.equal(welcome.host,true);
   assert.match(welcome.code,/^[A-F0-9]{18}$/);
   event=next(wrong,'error');
   send(wrong,{type:'join',media:'b'.repeat(64),code:welcome.code});
   assert.match((await event).message,/vídeo diferente/);
   event=next(peer,'welcome');
   const roster=next(host,'roster');
   send(peer,{type:'join',media,code:welcome.code,name:'Amigo',avatar:'foxbrew'});
   const joined=await event;
   assert.equal(joined.host,false);
   assert.equal(joined.state.time,42);
   assert.deepEqual((await roster).people,[{name:'Gabriel',avatar:'ghostfilm',host:true,online:true,buffering:false},{name:'Amigo',avatar:'foxbrew',host:false,online:true,buffering:false}]);
   event=next(peer,'state');
   send(peer,{type:'sync',paused:false,rate:1,time:3});
   send(host,{type:'sync',paused:true,rate:1,time:55});
   assert.equal((await event).state.time,55);
   event=next(peer,'state');
   send(host,{type:'sync',paused:false,rate:1.25,time:72});
   const updated=(await event).state;
   assert.equal(updated.paused,false);assert.equal(updated.rate,1.25);assert.ok(updated.time>=72);
   event=next(host,'chat');
   send(peer,{type:'chat',name:'Falso',text:'  Olá da sala  '});
   const chat=await event;
   assert.equal(chat.name,'Amigo');assert.equal(chat.avatar,'foxbrew');assert.equal(chat.text,'Olá da sala');
   event=next(peer,'reaction');
   send(host,{type:'reaction',reaction:'invalid'});
   send(host,{type:'reaction',reaction:'heart'});
   assert.equal((await event).reaction,'heart');
   const late=await open(port);
   event=next(late,'welcome');
   send(late,{type:'join',media,code:welcome.code,name:'Visitante'});
   assert.equal((await event).history.at(-1).text,'Olá da sala');
   event=next(peer,'roster',message=>message.people.some(p=>p.name==='Gabi'&&p.avatar==='wizardcat'&&p.host));
   send(host,{type:'profile',name:'Gabi',avatar:'wizardcat'});
   assert.ok((await event).people.some(p=>p.name==='Gabi'&&p.avatar==='wizardcat'&&p.host));
   late.close();
   event=next(host,'roster',m=>m.people.some(p=>p.name==='Amigo'&&p.buffering));
   send(peer,{type:'buffering',active:true});
   await event;
   event=next(host,'marker');
   send(peer,{type:'marker',time:-3,text:'bad'});
   send(peer,{type:'marker',time:18,text:'scene'});
   assert.deepEqual(((a)=>[a.time,a.text,a.name])(await event),[18,'scene','Amigo']);
   event=next(host,'roster',m=>m.people.some(p=>p.name==='Amigo'&&!p.online));peer.close();
   await event;
   const peerAgain=await open(port);
   event=next(peerAgain,'welcome');
   send(peerAgain,{type:'resume',code:welcome.code,token:joined.token});
   assert.equal((await event).resumed,true);
   event=next(peerAgain,'roster',m=>m.people.some(p=>p.host&&!p.online));host.close();
   await event;
   const hostAgain=await open(port);
   event=next(hostAgain,'welcome');
   send(hostAgain,{type:'resume',code:welcome.code,token:welcome.token});
   assert.equal((await event).host,true);
   event=next(peerAgain,'ended');send(hostAgain,{type:'leave'});
   assert.match((await event).message,/encerrou/);
 }finally{await app.close();}
});
test('unclaimed seat expires and ends the room if the host never reconnects',async()=>{
 const app=relay({graceMs:40});
 await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 const port=app.server.address().port;
 try{
   const host=await open(port),peer=await open(port);
   let e=next(host,'welcome');
   send(host,{type:'create',media,state:stopped});
   const {code,token}=await e;
   e=next(peer,'welcome');send(peer,{type:'join',media,code});
   await e;
   e=next(peer,'ended');host.close();await e;
   const stale=await open(port);
   e=next(stale,'error');send(stale,{type:'resume',code,token});
   assert.match((await e).message,/expirou/);
 }finally{await app.close();}
});
test('controle compartilhado, votos únicos e maioria para pausar',async()=>{
 const app=relay();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));const port=app.server.address().port;
 try{
  const host=await open(port), p1=await open(port), p2=await open(port);
  let evt=next(host,'welcome');
  send(host,{type:'create',media,state:{paused:false,rate:1,time:11}});
  const room=await evt;assert.equal(room.policy,'everyone');
  for (const guest of [p1,p2]){evt=next(guest,'welcome');send(guest,{type:'join',media,code:room.code});await evt;}
  evt=next(host,'state',x=>x.origin==='room-control');
  send(p1,{type:'control',action:'seek',time:47});
  const seek=await evt;assert.equal(seek.state.time,47);assert.equal(seek.epoch,1);
  evt=next(p1,'policy',x=>x.policy==='vote');
  send(host,{type:'sync',paused:true,rate:1,time:4,epoch:0});
  send(host,{type:'policy',policy:'vote'});await evt;
  evt=next(p1,'pause-vote',x=>x.vote?.votes===1);
  send(p1,{type:'control',action:'pause'});const first=await evt;
  assert.equal(first.vote.needed,2);assert.equal(first.vote.hasVoted,true);
  evt=next(p2,'pause-vote',x=>x.vote?.votes===1);
  send(p1,{type:'vote-pause'});assert.equal((await evt).vote.hasVoted,false);
  evt=next(host,'state',x=>x.origin==='room-control'&&x.state.paused);
  send(p2,{type:'vote-pause'});const result=await evt;
  assert.ok(result.state.time>=47);assert.equal(result.epoch,2);
  evt=next(p1,'policy',x=>x.policy==='host');
  send(p1,{type:'policy',policy:'everyone'});send(host,{type:'policy',policy:'host'});await evt;
  const observed=[];const record=raw=>{const x=JSON.parse(raw);if(x.type==='state')observed.push(x);};
  p1.on('message',record);
  send(p2,{type:'control',action:'play'});
  await new Promise(resolve=>setTimeout(resolve,35));
  assert.equal(observed.length,0);
  p1.off('message',record);
 }finally{await app.close();}
});