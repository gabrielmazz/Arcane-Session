(() => {
  'use strict';
  const PREFIX='ARCANE-LAN1.';
  const LABEL='arcane-lan-v1';
  const MEDIA=/^[a-f0-9]{64}$/;
  const ROOM=/^[a-f0-9]{32}$/;
  const MAX_SDP=12000, MAX_CODE=17000, MAX_MSG=4096;
  const social=['chat','marker','reaction'];
  const reactions=['heart','laugh','wow','clap','fire'];
  const clean=(value,max)=>typeof value==='string' ? value.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,max) : '';
  const profile=(value,host)=>({name:clean(value.name,28)||(host?'Anfitrião':'Convidado'),avatar:globalThis.LegendaPiPAvatars?.safe?.(value.avatar)||(/^[a-z0-9_-]{1,32}$/i.test(typeof value.avatar==='string'?value.avatar:'')?value.avatar:'ghostfilm')});
  const fail=message=>new Error(message);

  // Only direct host candidates with a LAN address or an mDNS name.
  function lanAddress(address) {
    if (/^[a-z0-9-]{1,63}\.local$/i.test(address)) return true;
    if (/^[0-9]{1,3}(\.[0-9]{1,3}){3}$/.test(address)) {
      const parts=address.split('.').map(Number);
      if (parts.some(part=>part>255))return false;
      const [a,b]=parts;
      return address==='0.0.0.0' || a===10 || a===127 || a===172&&b>=16&&b<=31 || a===192&&b===168 || a===169&&b===254;
    }
    return address==='::' || address==='::1' || /^[a-f0-9:]+$/i.test(address) && /^(?:f[cd][a-f0-9]{2}|fe[89ab][a-f0-9]):/i.test(address);
  }

  function sanitizeSdp(value,writing) {
    if(typeof value!=='string'||value.length>MAX_SDP||/[^\x20-\x7e\r\n]/.test(value)||/[:][/]\/|(?:stun|turns?):/i.test(value))throw fail('Convite ou resposta com dados inválidos.');
    const lines=value.split(/\r?\n/).filter(Boolean);
    const mediaLines=lines.filter(line=>line.startsWith('m='));
    if(mediaLines.length!==1||!/^m=application [0-9]{1,5} UDP\/DTLS\/SCTP webrtc-datachannel$/.test(mediaLines[0]))throw fail('Este código não é de uma sala direta.');
    let candidates=0;
    const safe=lines.filter(line=>{
      if(line.startsWith('a=candidate:')){
        const fields=line.slice(12).split(/ +/);
        const allowed=fields.length>=8 && /^(udp|tcp)$/i.test(fields[2]) && fields[6]==='typ' && fields[7]==='host' && lanAddress(fields[4]) && /^\d{1,5}$/.test(fields[5]) && Number(fields[5])>0 && Number(fields[5])<=65535 && !fields.slice(8).some(part=>part==='raddr');
        if(!allowed&&!writing)throw fail('Este código contém um endereço fora da rede local.');
        if(allowed)candidates++;
        return allowed;
      }
      if(line.startsWith('c=')||line.startsWith('o=')){
        const address=line.split(/ +/).at(-1);
        if(!lanAddress(address))throw fail('Este código contém um endereço fora da rede local.');
      }
      if(line.startsWith('a=remote-candidates:'))throw fail('Este código contém candidatos remotos inesperados.');
      return true;
    });
    const has=(pattern)=>safe.some(line=>pattern.test(line));
    if(!candidates || !has(/^a=ice-ufrag:[a-zA-Z0-9+/]{4,256}$/) || !has(/^a=ice-pwd:[a-zA-Z0-9+/]{22,256}$/) || !has(/^a=fingerprint:sha-256 (?:[a-f0-9]{2}:){31}[a-f0-9]{2}$/i))throw fail('Não foi encontrado um endereço direto da rede local neste código.');
    return safe.join('\r\n')+'\r\n';
  }

  function encode(type,media,session,sdp){
    return PREFIX+btoa(JSON.stringify({type,media,session,sdp:sanitizeSdp(sdp,true)})).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function decode(raw,type,media,session){
    const input=typeof raw==='string'?raw.trim():'';
    if (input.length>MAX_CODE||!input.startsWith(PREFIX)||!/^[A-Za-z0-9_-]+$/.test(input.slice(PREFIX.length)))throw fail('Cole o código completo da sala direta.');
    let value;
    try{value=JSON.parse(atob(input.slice(PREFIX.length).replace(/-/g,'+').replace(/_/g,'/')));}catch{throw fail('Não consegui ler esse código de sala direta.');}
    if(!value||value.type!==type||typeof value.session!=='string'||!ROOM.test(value.session))throw fail(type==='offer'?'Cole o convite do anfitrião.':'Cole a resposta do convidado.');
    if(value.media!==media)throw fail('Abra o mesmo vídeo do anfitrião antes de continuar.');
    if(session&&value.session!==session)throw fail('Esta resposta pertence a outra sala.');
    return {session:value.session,description:{type,sdp:sanitizeSdp(value.sdp,false)}};
  }

  function gather(pc){
    if(pc.iceGatheringState==='complete')return Promise.resolve();
    return new Promise((resolve,reject)=>{
      const finish=err=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',change);pc.removeEventListener('signalingstatechange',change);err?reject(err):resolve();};
      const change=()=>{if(pc.signalingState==='closed')finish(fail('A sala foi fechada.'));else if(pc.iceGatheringState==='complete')finish();};
      const timer=setTimeout(()=>finish(fail('A rede local não respondeu a tempo. Tente gerar um novo código.')),7000);
      pc.addEventListener('icegatheringstatechange',change);
      pc.addEventListener('signalingstatechange',change);
      change();
    });
  }

  function validTime(number){return Number.isFinite(number)&&number>=0&&number<=172800;}
  function playback(payload){
    if(!payload||typeof payload.paused!=='boolean'||!validTime(payload.time)||!Number.isFinite(payload.rate)||payload.rate<.25||payload.rate>4)return null;
    return {paused:payload.paused,time:payload.time,rate:payload.rate,updated:Date.now()};
  }
  function socialPayload(value){
    if(value.type==='reaction')return reactions.includes(value.reaction)?{type:value.type,reaction:value.reaction}:null;
    const text=clean(value.text,240);
    if(!text||value.type==='marker'&&!validTime(value.time))return null;
    return value.type==='marker'?{type:value.type,text,time:value.time}:{type:value.type,text};
  }

  function create({host,media,name,avatar,onEvent=()=>{},onStatus=()=>{}}){
    if(typeof media!=='string'||!MEDIA.test(media))throw fail('Abra um vídeo compatível antes de entrar na sala.');
    if(typeof globalThis.RTCPeerConnection!=='function')throw fail('Este navegador não oferece salas diretas.');
    const pc=new RTCPeerConnection({iceServers:[]});
    let local={...profile({name,avatar},host),host:!!host,online:true,buffering:false}, peer=null, channel=null;
    let session='', closed=false, joined=false, busy=false, connectionTimer=null, leaveTimer=null, sequence=0;
    let rateTime=0, count=0, socialTime=0, socialCount=0;
    let state={paused:true,time:0,rate:1,updated:Date.now()};
    const history=[];
    const roster=()=>[local,peer].filter(Boolean).sort((a,b)=>Number(b.host)-Number(a.host));
    function notify(phase,message){onStatus(phase,message);}
    function close(){
      if(closed)return;
      closed=true;
      clearTimeout(connectionTimer);clearTimeout(leaveTimer);
      try{channel?.close();}catch{}
      try{pc.close();}catch{}
    }
    function ended(message){
      if(closed)return;
      close();
      notify('closed',message);
      onEvent({type:'ended',message});
    }
    function expectConnection(){
      if(joined||closed||connectionTimer!==null)return;
      connectionTimer=setTimeout(()=>ended('Não consegui conectar os dois navegadores pela rede local.'),35000);
    }
    function raw(payload){
      if(closed||channel?.readyState!=='open'||channel.bufferedAmount>262144)return false;
      try{const value=JSON.stringify(payload);if(value.length>MAX_MSG)return false;channel.send(value);return true;}catch{return false;}
    }
    function stateNow(){const now=Date.now();return {...state,updated:now,time:Math.min(172800,state.time+(state.paused?0:(now-state.updated)*state.rate/1000))};}
    function welcome(){
      if(joined||closed)return;
      joined=true;
      clearTimeout(connectionTimer);connectionTimer=null;
      onEvent({type:'welcome',host:!!host,code:session.slice(0,8).toUpperCase(),state:stateNow(),people:roster(),history:[...history]});
      if(!closed)notify('connected','Conectado via rede local.');
    }
    function rosterChanged(){if(!joined)return;onEvent({type:'roster',people:roster()});}
    function finalized(value,from){
      const item=socialPayload(value);
      if(!item)return;
      const event={...item,name:from.name,avatar:from.avatar,id:++sequence};
      if(value.type!=='reaction'){history.push(event);if(history.length>30)history.shift();}
      raw({type:'social',event,byHost:from.host});onEvent(event);
    }
    function allowSocial(){const now=Date.now();if(now-socialTime>4000){socialTime=now;socialCount=0;}return ++socialCount<=6;}

    function incoming(data){
      if(closed||typeof data!=='string'||data.length>MAX_MSG)return;
      const now=Date.now();if(now-rateTime>10000){rateTime=now;count=0;}
      if(++count>100){ended('A sala recebeu mensagens demais e foi encerrada.');return;}
      let value;try{value=JSON.parse(data);}catch{return;}
      if(!value||typeof value!=='object')return;
      if(value.type==='hello'&&!peer&&value.media===media&&value.session===session&&value.host===!host){
        peer={...profile(value,!host),host:!host,online:true,buffering:false};
        if(host){raw({type:'ready',state:stateNow(),buffering:local.buffering});welcome();}
        return;
      }
      if(!peer)return;
      if(!host&&!joined&&value.type==='ready'){
        const next=playback(value.state);if(!next)return;
        state=next;peer={...peer,buffering:value.buffering===true};welcome();
        if(local.buffering)raw({type:'buffering',active:true});
        return;
      }
      if(!joined)return;
      if(value.type==='leave'){ended(host?'O convidado saiu da sala direta.':'O anfitrião encerrou a sala direta.');return;}
      if(value.type==='profile'){peer={...peer,...profile(value,!host)};rosterChanged();return;}
      if(value.type==='buffering'&&typeof value.active==='boolean'){if(peer.buffering!==value.active){peer={...peer,buffering:value.active};rosterChanged();}return;}
      if(!host&&value.type==='state'){
        const next=playback(value.state);if(next){state=next;onEvent({type:'state',state:stateNow()});}return;
      }
      if(host&&social.includes(value.type)&&allowSocial()){finalized(value,peer);return;}
      if(!host&&value.type==='social'&&value.event&&social.includes(value.event.type)&&typeof value.byHost==='boolean'){
        const item=socialPayload(value.event), id=value.event.id;
        if(!item||!Number.isSafeInteger(id)||id<=sequence)return;
        sequence=id;
        const from=value.byHost?peer:local;
        const event={...item,id,name:from.name,avatar:from.avatar};
        if(item.type!=='reaction'){history.push(event);if(history.length>30)history.shift();}
        onEvent(event);
      }
    }

    function attach(next){
      if(closed||channel||next.label!==LABEL){next.close();return;}
      channel=next;
      channel.onopen=()=>raw({type:'hello',host:!!host,media,session,name:local.name,avatar:local.avatar});
      channel.onmessage=event=>incoming(event.data);
      channel.onerror=()=>ended('A conexão direta falhou.');
      channel.onclose=()=>ended('A conexão direta foi encerrada.');
    }
    pc.ondatachannel=event=>{if(host)event.channel.close();else attach(event.channel);};
    pc.onconnectionstatechange=()=>{
      if(['failed','closed','disconnected'].includes(pc.connectionState))ended('A conexão direta caiu.');
    };

    function send(value){
      if(closed||!value||typeof value!=='object')return false;
      if(value.type==='sync'&&host){
        const next=playback(value);if(!next)return false;
        state=next;
        if(joined){const event={type:'state',state:stateNow()};raw(event);onEvent(event);}
        return true;
      }
      if(value.type==='leave'){if(joined){raw({type:'leave'});leaveTimer=setTimeout(close,250);}return true;}
      if(value.type==='profile'){local={...local,...profile(value,host)};if(joined){raw({type:'profile',name:local.name,avatar:local.avatar});rosterChanged();}return true;}
      if(value.type==='buffering'&&typeof value.active==='boolean'){
        if(local.buffering!==value.active){local={...local,buffering:value.active};if(joined){raw({type:'buffering',active:value.active});rosterChanged();}}
        return true;
      }
      if(joined&&social.includes(value.type)){
        const item=socialPayload(value);if(!item)return false;
        if(host){if(!allowSocial())return false;finalized(item,local);return true;}
        return raw(item);
      }
      return false;
    }

    async function negotiate(type,code){
      if(closed||busy)throw fail('Esta sala direta não está disponível para preparar outro código.');
      if(type==='offer'&&(!host||session)||type==='accept-invite'&&(host||session)||type==='accept-answer'&&(!host||!session||pc.remoteDescription))throw fail('Esse código não corresponde à etapa da sala.');
      // Bad pasted codes are retryable; only a failure after applying SDP invalidates this handle.
      const remote=type==='accept-invite'?decode(code,'offer',media):type==='accept-answer'?decode(code,'answer',media,session):null;
      busy=true;
      try{
        if(type==='accept-answer'){
          await pc.setRemoteDescription(remote.description);
          if(closed)throw fail('A sala foi fechada.');
          if(!joined){notify('connecting','Conectando pela rede local…');expectConnection();}
          return;
        }
        notify('gathering','Preparando a conexão direta…');
        if(type==='offer'){
          session=Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
          attach(pc.createDataChannel(LABEL));
          await pc.setLocalDescription(await pc.createOffer());
        }else{
          session=remote.session;
          await pc.setRemoteDescription(remote.description);
          await pc.setLocalDescription(await pc.createAnswer());
        }
        await gather(pc);
        if(closed)throw fail('A sala foi fechada.');
        const result=encode(type==='offer'?'offer':'answer',media,session,pc.localDescription.sdp);
        if(type==='offer')notify('invite-ready','Convite pronto. Envie para o convidado.');
        else notify('answer-ready','Resposta pronta. Envie de volta ao anfitrião.');
        return result;
      }catch(error){
        close();
        const message=error instanceof Error&&error.name==='Error'?error.message:'Não consegui preparar a conexão direta neste navegador.';
        notify('error',message);throw fail(message);
      }finally{busy=false;}
    }
    return {offer:()=>negotiate('offer'),acceptInvite:code=>negotiate('accept-invite',code),acceptAnswer:code=>negotiate('accept-answer',code),send,close};
  }

  globalThis.ArcaneLan={create};
})();
