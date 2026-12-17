(() => {
  'use strict';
  const webext = globalThis.browser ?? globalThis.chrome;
  const views=new Set();
  let port=null, room=null, video=null, pending=null, timer=null, deadline=null;
  let history=[]; let status='', name='', code='', endpoint='ws://127.0.0.1:8787/salas', fingerprint='', initialKey='', nextSync=0;
  let savedRelay=endpoint;
  const inviteSeed=globalThis.ArcaneLinks.fromInvite(location.href);
  if(inviteSeed){endpoint=inviteSeed.endpoint;code=inviteSeed.code;status='Convite detectado. Abra o vídeo e clique em Entrar na sala.';}
  let playPending=false, remote=null, needsGesture=false, publishedListener=null;
  const events=['play','pause','seeked','ratechange'];
  function mediaKey(location) {
    const url=new URL(location.href);
    const item=globalThis.ArcaneLinks.stream(url);
    if(item)return item.service+':'+item.id;
    const service=globalThis.LegendaPiPCaptions.serviceFor(url.hostname);
    if (service==='youtube') return url.searchParams.get('v') ? 'youtube:'+url.searchParams.get('v') : '';
    if (service==='crunchyroll') {
      const id=url.pathname.match(/\/watch\/([a-z0-9]+)/i)?.[1];
      return id ? 'crunchyroll:'+id : '';
    }
    if (service==='prime') {
      const segments=url.pathname.split('/').filter(Boolean);
      const marker=segments.findIndex(s=>s==='detail');
      const id=marker>=0 ? segments[marker+1] : '';
      return 'prime:'+(id || url.pathname.replace(/\/$/,''));
    }
    return '';
  }
  let controlEpoch=0,applyingUntil=0;function stateOf(v){return {type:'sync',time:v.currentTime,rate:v.playbackRate,paused:v.paused,epoch:controlEpoch};}
  function send(payload){try{if(lan){lan.send(payload);return;}port?.postMessage({command:'send',payload});}catch{}}
  const chatObservers=new Set();
  function chatState(){return {code:room?.code??null,history,reconnecting};}
  function watchChat(fn){chatObservers.add(fn);fn(chatState());return ()=>chatObservers.delete(fn);}
  function sendChat(text){
    if(!room||reconnecting||(!lan&&!port)||typeof text!=='string'||!text.trim())return false;
    send({type:'chat',text:text.trim().slice(0,240)});return true;
  }
  function redraw(){
    for(const view of views)view.render();
    for(const observer of chatObservers)observer(chatState());
  }
  function notice(value){status=value;redraw();}
  function prune(){
    const oldLan=lan;lan=null;lanFlow=null;lanPendingId++;
    try{oldLan?.close();}catch{}

    if(timer!==null)clearInterval(timer);
    if(deadline!==null)clearTimeout(deadline);
    timer=deadline=null;
    if(video && publishedListener) for(const e of events) video.removeEventListener(e,publishedListener);
    publishedListener=null;
    clearRetry();controlEpoch=0;applyingUntil=0;
    if(video){ for(const e of ["waiting","stalled"])video.removeEventListener(e,bufferOn); for(const e of ["playing","canplay","seeked","pause"])video.removeEventListener(e,bufferOff); }
    waitingMode=false;markers=[];
    const p=port;port=null;
    try{p?.disconnect();}catch{}
    room=null;pending=null;history=[];video=null;remote=null;needsGesture=false;playPending=false;fingerprint='';initialKey='';nextSync=0;
  }
  function leave(value='Você saiu da sala.', explicit=true) { if(explicit&&room)send({type:"leave"});prune();notice(value);
  }
  function publish(force=false){
    if(Date.now()<applyingUntil || reconnecting || !room?.host || !video || !Number.isFinite(video.currentTime))return;
    if(!force && Date.now()<nextSync)return;
    nextSync=Date.now()+150;
    send(stateOf(video));
  }
  function validState(s){return s && typeof s.paused==='boolean' && Number.isFinite(s.time) && s.time>=0 && Number.isFinite(s.rate) && s.rate>=.25 && s.rate<=4;}
  function playback(force=false,allowHost=false){
    if(!room||(room.host&&!allowHost)||!video||!validState(remote)||video.readyState<1 || (needsGesture&&!force)) return;
    const v=video;
    const desired=Math.max(0,Math.min(Number.isFinite(v.duration)?v.duration:Infinity,remote.time));
    if (v.playbackRate!==remote.rate) v.playbackRate=remote.rate;
    if (!v.seeking && Math.abs(v.currentTime-desired)>((force || remote.paused) ? 0.25 : 1.15)) v.currentTime=desired;
    if (remote.paused){v.pause();return;}
    if (v.paused&&!playPending){
      playPending=true;
      v.play().catch(()=>{
        if(video!==v)return;
        needsGesture=true;notice('Clique em Sincronizar para liberar a reprodução.');
      }).finally(()=>{if(video===v)playPending=false;});
    }
  }
  let retryTimer=null, reconnectUntil=0, attempts=0, reconnecting=false;
  let waitingMode=false, markers=[];
  const markerObservers=new Set();
  function dropPort(){
    const old=port;port=null;
    try{old?.disconnect();}catch{}
  }
  function clearRetry(){
    if(retryTimer!==null)clearTimeout(retryTimer);
    retryTimer=null;
    reconnectUntil=0;attempts=0;reconnecting=false;
  }
  function transport(){
    if(!pending&&!room)return;
    dropPort();
    if(deadline!==null)clearTimeout(deadline);
    try{
      const p=webext.runtime.connect({name:'legenda-pip-party'});
      port=p;
      p.onMessage.addListener(msg=>{if(port===p)incoming(msg);});
      p.onDisconnect.addListener(()=>{if(port===p)transportLost();});
      deadline=setTimeout(()=>{if(port===p&&(pending||reconnecting))transportLost();},5500);
      p.postMessage({command:'connect',url:endpoint.trim()});
    }catch{transportLost();}
  }
  function transportLost(){
    dropPort();
    if(deadline!==null)clearTimeout(deadline);
    deadline=null;
    if(!room?.token){const local=endpoint.startsWith("ws://");leave(local?"Servidor local desligado. Abra Iniciar-Salas.cmd e tente de novo.":"Servidor de salas inacessivel. Confira o endereco WSS e tente de novo.");return;}
    if(!reconnectUntil)reconnectUntil=Date.now()+27000;
    if(Date.now()+300>=reconnectUntil){leave('A vaga expirou. Entre na sala novamente.');return;}
    reconnecting=true;
    if(retryTimer!==null)clearTimeout(retryTimer);
    retryTimer=setTimeout(transport,Math.min(2500,500+attempts++*450));
    notice('Conexão interrompida. Tentando reconectar à sua vaga…');
  }
  function notifyBuffer(value){if(room&&!room.host&&!reconnecting)send({type:'buffering',active:Boolean(value)});}
  const bufferOn=()=>notifyBuffer(Boolean(video&&!video.paused));
  const bufferOff=()=>notifyBuffer(false);
  function syncWait(){
    if(!waitingMode||!room?.host||!video||reconnecting)return false;
    if(room.people.some(x=>!x.host&&(x.buffering||x.online===false))){
      if(!video.paused){video.pause();notice('Pausado: aguardando os participantes.');}
      return true;
    }
    return false;
  }
  function markerFrom(msg) {
    if(!Number.isFinite(msg.time)||msg.time<0||typeof msg.text!=='string')return null;
    return {time:msg.time,note:msg.text.slice(0,240),name:String(msg.name??'').slice(0,28)};
  }
  function incoming(msg) {
    if(!msg || typeof msg.type!=='string')return;
    if(msg.type==='connected'){
      if(pending)send(pending);
      else if(reconnecting&&room)send({type:'resume',code:room.code,token:room.token});
    }
    if(msg.type==='welcome'&&(pending||reconnecting)){
      const resumed=reconnecting;
      clearTimeout(deadline);deadline=null;pending=null;clearRetry();
      room={code:msg.code,token:msg.token,host:!!msg.host,local:!!lan,policy:lan?'host':(['host','everyone','vote'].includes(msg.policy)?msg.policy:'host'),vote:null,paused:!!msg.state?.paused,people:Array.isArray(msg.people)?msg.people:[]};controlEpoch=Number.isSafeInteger(msg.epoch)?msg.epoch:0;lanFlow=null;
      status=resumed?'Reconectado à sala.':'';
      remote=msg.state;
      const tail=Array.isArray(msg.history)?msg.history.slice(-30):[];
      history=tail.filter(v=>v.type==='chat');
      markers=tail.filter(v=>v.type==='marker').map(markerFrom).filter(Boolean);
      if(!publishedListener){
        publishedListener=()=>{if(video.paused||!syncWait())publish(true);};
        if(room.host)for(const e of events)video.addEventListener(e,publishedListener);
        else {
          for(const e of ['waiting','stalled'])video.addEventListener(e,bufferOn);
          for(const e of ['playing','canplay','seeked','pause'])video.addEventListener(e,bufferOff);
        }
      }
      if(room.host&&resumed){applyingUntil=Date.now()+850;playback(true,true);}
      else playback(true);
      if(timer===null)timer=setInterval(()=>{
        if(mediaKey(location)!==initialKey || !video?.isConnected){leave('O vídeo mudou. Abra outra sala para o novo título.');return;}
        if(room.host)publish(true);
      },1600);
      redraw();
    }
    if(msg.type==='roster'&&room&&Array.isArray(msg.people)){room.people=msg.people.slice(0,8);syncWait();redraw();}
    if(msg.type==='policy'&&room&&['host','everyone','vote'].includes(msg.policy)){
      room.policy=msg.policy;room.vote=null;redraw();
    }
    if(msg.type==='pause-vote'&&room){room.vote=msg.vote;redraw();}
    if(msg.type==='state'&&room&&validState(msg.state)){
      if(Number.isSafeInteger(msg.epoch)){
        if(msg.epoch<controlEpoch)return;
        controlEpoch=msg.epoch;
      }
      const update=room.paused!==msg.state.paused;
      room.paused=msg.state.paused;
      remote=msg.state;
      if(!room.host)playback();
      else if(msg.origin==='room-control'){
        applyingUntil=Date.now()+850;
        playback(true,true);
      }
      if(update)redraw();
    }

    if(msg.type==='chat'&&room&&typeof msg.text==='string'&&typeof msg.name==='string'&&Number.isSafeInteger(msg.id)){
      history=[...history,{id:msg.id,text:msg.text.slice(0,240),name:msg.name.slice(0,28),avatar:globalThis.LegendaPiPAvatars.safe(msg.avatar)}].slice(-30);redraw();
    }
    if(msg.type==='marker'&&room){
      const marker=markerFrom(msg);
      if(marker){
        markers=[...markers,marker].slice(-30);
        for(const fn of markerObservers)fn(marker);
      }
    }
    if(msg.type==='reaction'&&room) for(const view of views)view.react(msg);
    if(msg.type==='ended')leave(msg.message||'A sala encerrou.',false);
    if(msg.type==='disconnected'||msg.type==='network-error'){if(lan)leave(msg.message||'A sala local foi desconectada. Troquem um novo convite.',false);else transportLost();}
    if(msg.type==='error')leave(typeof msg.message==='string'?msg.message:'Não foi possível abrir a sala.',false);
  }
  async function enter(type,v,fields) {
    await settingsReady;
    if(room||pending)return;
    if(!v || v.readyState<1){notice('Dê play no título antes de abrir uma sala.');return;}
    const key=mediaKey(location);
    if(!key){notice('Abra a página de um vídeo, não a lista do serviço.');return;}
    const relay=globalThis.ArcaneLinks.endpoint(fields.endpoint.trim());
    if(!relay){notice('Confira o endereço do servidor: use WSS ou localhost.');return;}
    if(type==='join'&&!/^[a-f0-9]{18}$/i.test(fields.code.trim())){notice('Confira o código de 18 caracteres.');return;}
    prune();
    code=fields.code;
    endpoint=relay;initialKey=key;video=v;
    pending={type,code,name,avatar:savedAvatar,state:stateOf(v),policy:'everyone'};
    const request=pending;
    notice('Conectando à sala.');
    try{
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
      if(pending!==request)return;
      fingerprint=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      pending.media=fingerprint;
      transport();
    }catch{if(pending===request)leave('Não foi possível iniciar a sala.');}
  }
  let lan=null,lanFlow=null,lanPendingId=0;
  async function openLan(host,v,value=''){
    await settingsReady;
    if(!v || v.readyState<1){notice('Dê play no título antes de abrir uma sala local.');return;}
    const key=mediaKey(location);
    if(!key){notice('Abra a página do vídeo que os dois vão assistir.');return;}
    if(!host&&!String(value).trim()){notice('Cole o convite que você recebeu.');return;}
    if(!globalThis.ArcaneLan || !window.RTCPeerConnection){notice('Este navegador não disponibiliza conexão direta para a sala.');return;}
    if(room||pending)return;
    prune();
    const job=++lanPendingId;
    initialKey=key;video=v;pending={type:'local'};
    lanFlow={host,phase:'gathering',output:''};
    notice('Preparando a sala local…');
    try{
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
      if(job!==lanPendingId)return;
      const media=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      const link=globalThis.ArcaneLan.create({
        host,media,name,avatar:savedAvatar,
        onEvent:(event)=>{if(job===lanPendingId)incoming(event);},
        onStatus:(phase,message)=>{
          if(job!==lanPendingId)return;
          if(lanFlow)lanFlow.phase=phase;
          if(message && typeof message==='string')notice(message);
          else redraw();
        }
      });
      lan=link;
      if(host)link.send(stateOf(v));
      const output=host?await link.offer():await link.acceptInvite(String(value).trim());
      if(job!==lanPendingId||!lanFlow)return;
      lanFlow.output=output;
      lanFlow.phase=host?'invite-ready':'answer-ready';
      notice(host?'Envie o convite ao convidado.':'Envie sua resposta ao anfitrião.');
    }catch(err){
      if(job===lanPendingId)leave(err?.message||'Não foi possível preparar a conexão direta.',false);
    }
  }
  async function answerLan(value){
    if(!lan||!lanFlow?.host||!lanFlow.output || laneConnecting())return;
    if(!String(value).trim()){notice('Cole a resposta do convidado.');return;}
    const job=lanPendingId;
    try{
      lanFlow.phase='connecting';notice('Conectando o convidado…');
      if(video)lan.send(stateOf(video));
      await lan.acceptAnswer(String(value).trim());
    }catch(err){
      if(job===lanPendingId&&lanFlow){
        lanFlow.phase='invite-ready';notice(err?.message||'Não consegui aceitar a resposta.');
      }
    }
  }
  function laneConnecting(){return lanFlow?.phase==='connecting'||lanFlow?.phase==='connected';}
  let savedAvatar='ghostfilm';
  async function updateProfile(label,avatar){
    await settingsReady;
    const record={name:String(label??'').trim().slice(0,28),avatar:globalThis.LegendaPiPAvatars.safe(avatar)};
    await webext.storage.local.set({'legendaPiP.profile':record});
    ({name,avatar:savedAvatar}=record);
    if(room)send({type:'profile',name,avatar:savedAvatar});
    redraw();
  }
  async function saveRelay(value){
    await settingsReady;
    const next=globalThis.ArcaneLinks.endpoint(value.trim());
    if(!next)throw new Error('Use um endereço wss:// com /salas no final.');
    await webext.storage.local.set({'arcane.relay':next});
    savedRelay=endpoint=next;
    redraw();
  }
  const settingsReady=webext.storage.local.get(['legendaPiP.profile','arcane.relay']).then(data=>{
    const relay=globalThis.ArcaneLinks.endpoint(data['arcane.relay']);
    if(relay){savedRelay=relay;if(!inviteSeed)endpoint=relay;}
    const record=data['legendaPiP.profile'];
    if(!record){redraw();return;}
    name=typeof record.name==='string'?record.name.slice(0,28):'';
    savedAvatar=globalThis.LegendaPiPAvatars.safe(record.avatar);
    if(savedAvatar!==record.avatar)webext.storage.local.set({'legendaPiP.profile':{name,avatar:savedAvatar}}).catch(()=>{});
    redraw();
  }).catch(()=>{});
  function mount(doc,getVideo,button,actions) {
    const view=globalThis.LegendaPiPDrawer.mount(doc,getVideo,button,{
      get:()=>({room,pending,status,history,endpoint,savedRelay,name,code,avatar:savedAvatar,waitingMode,reconnecting,lanFlow,inviteSeed:!!inviteSeed,generic:globalThis.LegendaPiPCaptions.serviceFor(location.hostname??new URL(location.href).hostname)==='generic'}),
      enter,openLan,answerLan,saveRelay,leave:()=>leave(),profile:updateProfile,
      invite:()=>room&&!room.local ? globalThis.ArcaneLinks.invite(location.href,room.code,endpoint) : '',
      setPolicy:policy=>{if(room?.host&&!room.local)send({type:'policy',policy});},votePause:()=>{if(room&&!room.local)send({type:'vote-pause'});},
      toggleWait:()=>{if(!room?.host)return;waitingMode=!waitingMode;syncWait();redraw();},

      resync:()=>{needsGesture=false;playback(true);},
      chat:sendChat,
      react:(reaction)=>{if(room)send({type:'reaction',reaction});}
    },actions);
    views.add(view);
    view.host.showNotice=view.notice;
    if(doc.defaultView!==window)doc.defaultView.addEventListener('pagehide',()=>views.delete(view),{once:true});
    return view.host;
  }
  function shareMarker(marker){
    if(!room||reconnecting||!marker||!Number.isFinite(marker.time))return false;
    send({type:'marker',time:marker.time,text:String(marker.note??'').trim().slice(0,240)||'Cena marcada'});return true;
  }
  function watchMarkers(fn){
    markerObservers.add(fn);
    return ()=>markerObservers.delete(fn);
  }
  function canControl(action){
    if(!room||room.host)return true;
    return !room.local && (room.policy==='everyone'||(room.policy==='vote'&&action==='pause'));
  }
  function requestPlayback(action,time){
    if(!room||room.host)return false;
    if(!canControl(action)){notice('O anfitrião controla essa ação.');return true;}
    if(reconnecting){notice('Aguarde a reconexão da sala.');return true;}
    send({type:'control',action,time});
    return true;
  }
  globalThis.LegendaPiPParty={mount,mediaKey,canControl,requestPlayback,watchChat,sendChat,isGuest:()=>Boolean(room && !room.host),shareMarker,watchMarkers,markers:()=>markers.slice()};
})();