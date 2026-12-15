const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'), fs=require('node:fs');
const {webcrypto}=require('node:crypto');
const links=require('../extension/session-links.js'), avatars=require('../extension/avatars.js');
const source=fs.readFileSync(require.resolve('../extension/party.js'),'utf8');
const code='123456789ABCDEFABC';
function fixture({invite=true,prefs={'legendaPiP.profile':{name:'Lorde',avatar:'frog'}}}={}) {
 const ports=[],tasks=new Map(),saved=[];
 let sequence=0, ui;
 const signal=()=>({listen:null,addListener(fn){this.listen=fn;},fire(v){this.listen?.(v);}});
 const video={currentTime:0,playbackRate:1,paused:true,readyState:4,duration:170,isConnected:true,
   addEventListener(){},removeEventListener(){},pause(){this.paused=true;},play(){this.paused=false;return Promise.resolve();}};
 const win={RTCPeerConnection:function(){}};
  const direct=[];
  const lanApi={create(opts){
    const link={opts,out:[],closed:false,send(payload){this.out.push(payload);},close(){this.closed=true;},
      async offer(){return 'ARCANE-TEST-INVITE';},async acceptInvite(){return 'ARCANE-TEST-ANSWER';},
      async acceptAnswer(value){assert.equal(value,'ARCANE-TEST-ANSWER');opts.onEvent({type:'welcome',code:'LOCAL',host:true,people:[],state:{time:0,rate:1,paused:true}});}
    };
    direct.push(link);return link;
  }};

 const ctx=vm.createContext({
  URL,TextEncoder,crypto:webcrypto,Date,location:{href:invite?links.invite('https://www.youtube.com/watch?v=eRsGyueVLvQ',code,'wss://rooms.example.org/salas'):'https://www.youtube.com/watch?v=eRsGyueVLvQ'},window:win,
  setTimeout(fn,delay){tasks.set(++sequence,{fn,delay});return sequence;},clearTimeout(id){tasks.delete(id);},
  setInterval(){return 9999;},clearInterval(){},
  ArcaneLan:lanApi,ArcaneLinks:links,LegendaPiPAvatars:avatars,LegendaPiPCaptions:{serviceFor:()=> 'youtube'},
  LegendaPiPDrawer:{mount(doc,getVideo,button,api){ui=api;return {host:{},render(){},react(){},notice(){}};}},
  chrome:{storage:{local:{get:async()=>({...prefs}),set:async r=>{Object.assign(prefs,r);saved.push(r);}}},
   runtime:{connect(){
     const p={out:[],onMessage:signal(),onDisconnect:signal(),postMessage(x){this.out.push(x);},disconnect(){this.onDisconnect.fire();}};
     ports.push(p);return p;
   }}}
 });
 vm.runInContext(source,ctx);
 ctx.LegendaPiPParty.mount({defaultView:win},()=>video,{});
 return {ports,tasks,saved,video,ui,direct,party:ctx.LegendaPiPParty};
}
test('cliente preenche convite, migra avatar antigo, retoma vaga e sai explicitamente',async()=>{
 const f=fixture();
 await Promise.resolve();await Promise.resolve();
 const initial=f.ui.get();assert.equal(initial.endpoint,'wss://rooms.example.org/salas');assert.equal(initial.code,code);
 assert.equal(initial.name,'Lorde');assert.equal(initial.avatar,'ghostfilm');
 assert.equal(f.saved[0]['legendaPiP.profile'].name,'Lorde');
 await f.ui.enter('join',f.video,{endpoint:initial.endpoint,code,name:initial.name});
 const first=f.ports[0];
 assert.equal(first.out[0].command,'connect');
 first.onMessage.fire({type:'connected'});
 assert.equal(first.out[1].payload.type,'join');
 assert.equal(first.out[1].payload.media.length,64);
 first.onMessage.fire({type:'welcome',host:false,code,token:'room-secret',people:[],state:{time:40,rate:1,paused:true}});
 assert.equal(f.video.currentTime,40);
 first.onMessage.fire({type:'disconnected'});
 assert.equal(f.ui.get().reconnecting,true);
 const retry=[...f.tasks.values()].find(job=>job.delay===500);
 assert.ok(retry);retry.fn();
 const second=f.ports[1];
 second.onMessage.fire({type:'connected'});
 assert.equal(second.out[1].payload.type,'resume');
 assert.equal(second.out[1].payload.token,'room-secret');
 second.onMessage.fire({type:'welcome',resumed:true,host:false,code,token:'room-secret',people:[],state:{time:33,rate:1,paused:true}});
 assert.equal(f.ui.get().reconnecting,false);
 assert.equal(f.video.currentTime,33);
 assert.equal(f.party.shareMarker({time:34,note:'Cena legal'}),true);
 assert.equal(second.out.at(-1).payload.type,'marker');
 f.ui.leave();
 assert.equal(second.out.at(-1).payload.type,'leave');
 assert.equal(f.ui.get().room,null);
});
test('cliente abre sala local e aceita resposta sem chamar WebSocket ou relay',async()=>{
 const f=fixture();
 await Promise.resolve();await Promise.resolve();
 await f.ui.openLan(true,f.video);
 assert.equal(f.ports.length,0);
 assert.equal(f.direct.length,1);
 assert.equal(f.direct[0].opts.media.length,64);
 assert.equal(f.ui.get().lanFlow.output,'ARCANE-TEST-INVITE');
 assert.equal(f.direct[0].out[0].type,'sync');
 await f.ui.answerLan('ARCANE-TEST-ANSWER');
 assert.equal(f.ui.get().room.local,true);
 assert.equal(f.ui.get().lanFlow,null);
 assert.equal(f.ui.invite(),'');
 f.ui.leave();
 assert.equal(f.direct[0].out.at(-1).type,'leave');
 assert.equal(f.direct[0].closed,true);
});
test('perfil e servidor são restaurados sem trocar servidor do convite',async()=>{
 const prefs={};
 const f=fixture({prefs});
 await f.ui.profile('  Lorde Bruxão  ','wizardcat');
 await f.ui.saveRelay('wss://salas.example.org/salas');
 assert.equal(prefs['legendaPiP.profile'].name,'Lorde Bruxão');
 assert.equal(prefs['legendaPiP.profile'].avatar,'wizardcat');
 await assert.rejects(f.ui.saveRelay('ws://salas.example.org/salas'));
 const invited=fixture({prefs});
 const fresh=fixture({prefs,invite:false});
 await Promise.resolve();await Promise.resolve();
 assert.equal(invited.ui.get().endpoint,'wss://rooms.example.org/salas');
 assert.equal(invited.ui.get().savedRelay,'wss://salas.example.org/salas');
 assert.equal(fresh.ui.get().endpoint,'wss://salas.example.org/salas');
 assert.equal(fresh.ui.get().name,'Lorde Bruxão');
 assert.equal(fresh.ui.get().avatar,'wizardcat');
});
