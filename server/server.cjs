'use strict';
const http = require('node:http');
const {randomBytes} = require('node:crypto');
const {WebSocketServer, WebSocket} = require('ws');
const {safe: avatarId} = require('../extension/avatars.js');

function relay({allowOrigins, graceMs=30000} = {}) {
  const rooms = new Map();
  const server = http.createServer((req,res)=>{
    res.writeHead(req.url === '/health' ? 200 : 404,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});
    res.end(req.url === '/health' ? 'OK' : 'Not found');
  });
  const wss = new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
  const extensionOrigin = /^chrome-extension:\/\/[a-p]{32}$/;
  server.on('upgrade',(req,socket,head)=>{
    const origin = req.headers.origin;
    if (req.url !== '/salas' || !extensionOrigin.test(origin ?? '') || (allowOrigins?.length && !allowOrigins.includes(origin)) || wss.clients.size >= 200) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      return;
    }
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws));
  });

  function emit(ws,msg) {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > 262144) {ws.terminate();return;}
    ws.send(JSON.stringify(msg));
  }
  function broadcast(room,msg) {for(const ws of room.members.keys()) emit(ws,msg);}
  function profileOf(msg,fallback) {
    const name=(typeof msg.name==='string'?msg.name.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,28):'')||fallback;
    const avatar=avatarId(msg.avatar);
    return {name,avatar};
  }
  function roster(room) {
    return [...room.members.entries()].map(([socket,profile])=>({...profile,host:socket===room.host,online:socket.readyState===WebSocket.OPEN,buffering:!!socket.buffering}));
  }
  const policies=new Set(['host','everyone','vote']);
  function announceVote(room){
    const v=room.vote;
    const active=[...room.members.keys()].filter(x=>x.readyState===WebSocket.OPEN);
    const votes=v?active.filter(x=>v.voters.has(x.token)).length:0;
    const needed=Math.floor(active.length/2)+1;
    for(const ws of active)emit(ws,{type:'pause-vote',vote:v?{votes,needed,expiresAt:v.expiresAt,hasVoted:v.voters.has(ws.token)}:null});
    return {votes,needed};
  }
  function clearVote(room){
    if(!room.vote)return;
    clearTimeout(room.vote.timer);
    room.vote=null;
    announceVote(room);
  }
  function roomControl(room,action,time){
    const now=stateNow(room.state);
    room.state={paused:action==='pause'?true:action==='play'?false:now.paused,
      time:action==='seek'?time:Math.min(172800,now.time),rate:now.rate,updated:Date.now()};
    room.epoch++;
    if(room.state.paused)clearVote(room);
    broadcast(room,{type:'state',state:stateNow(room.state),origin:'room-control',epoch:room.epoch});
  }
  function tally(room){
    const {votes,needed}=announceVote(room);
    if(room.vote&&votes>=needed&&!room.state.paused)roomControl(room,'pause');
  }
  function voteToPause(room,ws){
    if(room.state.paused||room.policy!=='vote')return;
    if(!room.vote){
      const vote={voters:new Set(),expiresAt:Date.now()+20000,timer:null};
      vote.timer=setTimeout(()=>{if(room.vote===vote)clearVote(room);},20000);
      vote.timer.unref();
      room.vote=vote;
    }
    room.vote.voters.add(ws.token);
    tally(room);
  }
  function leave(ws) {
    const room = ws.room;
    if (!room) return;
    clearTimeout(ws.departure);ws.room = null;
    room.members.delete(ws);
    if (room.host===ws) {
      clearVote(room);
      rooms.delete(room.code);
      for (const peer of room.members.keys()) {
        clearTimeout(peer.departure);peer.room = null;
        emit(peer,{type:'ended',message:'O anfitrião encerrou a sala.'});
      }
      room.members.clear();
    } else {broadcast(room,{type:'roster',people:roster(room)});if(room.vote)tally(room);}
  }
  function error(ws,message) { emit(ws,{type:'error',message}); }
  function stateNow(state) {
    return {...state,time:state.time + (state.paused ? 0 : Math.max(0,(Date.now()-state.updated)/1000)*state.rate)};
  }
  function parseState(msg) {
    if (typeof msg.paused !== 'boolean' || !Number.isFinite(msg.time) || !Number.isFinite(msg.rate) || msg.time<0 || msg.time>172800 || msg.rate<0.25 || msg.rate>4) return null;
    return {paused:msg.paused,time:msg.time,rate:msg.rate,updated:Date.now()};
  }
  wss.on('connection',ws=>{
    ws.room=null;ws.alive=true;ws.socialAt=0;ws.socialCount=0;
    let bucketAt=Date.now(),received=0;
    const enterTimer = setTimeout(()=>ws.close(1008,'room required'),12000);
    ws.on('error',()=>ws.terminate());
    ws.on('pong',()=>{ws.alive=true;});
    ws.on('close',()=>{
      clearTimeout(enterTimer);
      if (!ws.room) return;
      ws.departure=setTimeout(()=>leave(ws),graceMs);
      ws.departure.unref();
      broadcast(ws.room,{type:'roster',people:roster(ws.room)});if(ws.room.vote)tally(ws.room);
    });
    ws.on('message',(data,isBinary)=>{
      if (Date.now()-bucketAt>10000){bucketAt=Date.now();received=0;}
      if (++received>100 || isBinary) {ws.close(1008,'rate/type');return;}
      let msg;
      try{msg=JSON.parse(data.toString());}catch{return;}
      if (!msg || typeof msg !== 'object') return;
      if (msg.type==='ping') {emit(ws,{type:'pong'});return;}
      if (msg.type==='leave') {leave(ws);ws.close();return;}
      if (msg.type==='resume' && !ws.room) {
        const room=rooms.get(typeof msg.code==='string' ? msg.code.toUpperCase() : '');
        const old=room && typeof msg.token==='string' && msg.token.length===48 &&
          [...room.members.keys()].find(p=>p.departure && p.readyState===WebSocket.CLOSED && p.token===msg.token);
        if(!old) return error(ws,'A vaga expirou ou a sala foi encerrada.');
        clearTimeout(old.departure);clearTimeout(enterTimer);
        const profile=room.members.get(old);
        room.members.delete(old);room.members.set(ws,profile);
        if(room.host===old)room.host=ws;
        old.room=null;old.token=null;ws.room=room;ws.token=msg.token;ws.buffering=false;
        welcome(ws,room,true);
        return;
      }
      if (msg.type==='buffering' && ws.room && typeof msg.active==='boolean') {
        if(!!ws.buffering!==msg.active){
          ws.buffering=msg.active;
          broadcast(ws.room,{type:'roster',people:roster(ws.room)});if(ws.room.vote)tally(ws.room);
        }
        return;
      }
      if (msg.type==='profile' && ws.room) {
        const next=profileOf(msg,'Convidado');
        if (!next.name) return;
        ws.room.members.set(ws,next);
        broadcast(ws.room,{type:'roster',people:roster(ws.room)});if(ws.room.vote)tally(ws.room);
        return;
      }
      if (['chat','reaction','marker'].includes(msg.type)) {
        const room=ws.room;
        if (!room) return;
        const text=typeof msg.text==='string' ? msg.text.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,240) : '';
        if (msg.type==='reaction' ? !['heart','laugh','wow','clap','fire'].includes(msg.reaction) : !text) return; if(msg.type==='marker' && (!Number.isFinite(msg.time)||msg.time<0||msg.time>172800))return;
        const now=Date.now();
        if (now-ws.socialAt>4000){ws.socialAt=now;ws.socialCount=0;}
        if (++ws.socialCount>6) return;
        const event={type:msg.type,...room.members.get(ws),id:++room.sequence};
        if(msg.type==='chat'||msg.type==='marker'){ if(msg.type==='marker') event.time=msg.time;
          event.text=text;
          room.history.push(event);
          if(room.history.length>30)room.history.shift();
        } else event.reaction=msg.reaction;
        broadcast(room,event);
        return;
      }
      if (msg.type==='policy' && ws.room?.host===ws && policies.has(msg.policy)) {
        const room=ws.room;
        if(room.policy===msg.policy)return;
        room.policy=msg.policy;clearVote(room);
        broadcast(room,{type:'policy',policy:room.policy});return;
      }
      if (msg.type==='vote-pause' && ws.room) {voteToPause(ws.room,ws);return;}
      if (msg.type==='control' && ws.room) {
        const room=ws.room;
        const {action,time}=msg;
        if(!['play','pause','seek'].includes(action) || (action==='seek' && (!Number.isFinite(time)||time<0||time>172800)))return;
        if(room.host===ws||room.policy==='everyone'){roomControl(room,action,time);return;}
        if(room.policy==='vote'&&action==='pause')voteToPause(room,ws);
        return;
      }
      if (msg.type==='sync') {
        const room=ws.room;
        if (!room || room.host!==ws || (room.epoch>0&&msg.epoch!==room.epoch)) return;
        const state=parseState(msg);
        if (!state) return;
        room.state=state;
        if(state.paused)clearVote(room);broadcast(room,{type:'state',state:stateNow(state),epoch:room.epoch});
        return;
      }
      if (ws.room || !['create','join'].includes(msg.type)) return;
      if (typeof msg.media!=='string' || !/^[a-f0-9]{64}$/.test(msg.media)) return error(ws,'Abra o vídeo antes de entrar na sala.');
      const name=(typeof msg.name==='string' ? msg.name.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,28) : '') || (msg.type==='create'?'Anfitrião':'Convidado');
      let room;
      if (msg.type==='create') {
        if (rooms.size>=100) return error(ws,'O servidor está cheio.');
        const state=parseState(msg.state??{});
        if (!state) return error(ws,'O vídeo ainda não está pronto.');
        const code=randomBytes(9).toString('hex').toUpperCase();
        room={code,host:ws,media:msg.media,members:new Map(),state,history:[],sequence:0,policy:policies.has(msg.policy)?msg.policy:'everyone',epoch:0,vote:null};
        rooms.set(code,room);
      } else {
        const code=typeof msg.code==='string' ? msg.code.trim().toUpperCase() : '';
        room=rooms.get(code);
        if (!room || room.media!==msg.media) return error(ws,'Sala não encontrada ou vídeo diferente do anfitrião.');
        if (room.members.size>=8) return error(ws,'A sala já tem oito pessoas.');
      }
      clearTimeout(enterTimer);
      room.members.set(ws,profileOf(msg,name));ws.room=room;ws.token=randomBytes(24).toString('hex');
      welcome(ws,room,false);
    });
  });
  function welcome(ws,room,resumed) {
    emit(ws,{type:'welcome',code:room.code,token:ws.token,resumed,host:room.host===ws,policy:room.policy,epoch:room.epoch,state:stateNow(room.state),people:roster(room),history:room.history});
    if(room.vote)tally(room);
    broadcast(room,{type:'roster',people:roster(room)});
  }
  const pulse=setInterval(()=>{
    for(const ws of wss.clients) {
      if (!ws.alive) {ws.terminate();continue;}
      ws.alive=false;ws.ping();
    }
  },20000);
  pulse.unref();
  wss.once('close',()=>clearInterval(pulse));
  return {server,wss,close(){clearInterval(pulse);for(const room of rooms.values()){if(room.vote)clearTimeout(room.vote.timer);for(const ws of room.members.keys()){clearTimeout(ws.departure);ws.room=null;}}rooms.clear();for(const ws of wss.clients)ws.terminate();wss.close();return new Promise(resolve=>server.close(resolve));}};
}
if(require.main===module) {
  const allowed=(process.env.PIP_ORIGINS??'').split(',').map(v=>v.trim()).filter(Boolean);
  const {server}=relay({allowOrigins:allowed});
  const host=process.env.PIP_HOST || '127.0.0.1';
  const port=Number(process.env.PORT || 8787);
  server.listen(port,host,()=>console.log('Legenda PiP: '+host+':'+port+'  rota WebSocket: /salas'));
}
module.exports = {relay};
