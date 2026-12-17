(() => {
  'use strict';
  const webext = globalThis.browser ?? globalThis.chrome;
  const reactions={heart:['❤️','Amei'],laugh:['😂','Engraçado'],wow:['😮','Surpresa'],clap:['👏','Aplauso'],fire:['🔥','Muito bom']};
  const css=`
:host{all:initial}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
.drawer{--paper:#e9e8e4;--ink:#171715;--line:#b8b7b0;--quiet:#56554e;position:absolute;top:8px;bottom:8px;right:8px;width:min(348px,calc(100vw - 16px));display:flex;flex-direction:column;background:var(--paper);color:var(--ink);border:1px solid var(--ink);border-radius:3px;box-shadow:0 12px 40px #0006;overflow:hidden;opacity:0;visibility:hidden;transform:translateX(22px);pointer-events:none;transition:opacity .22s ease,transform .22s ease,visibility 0s .22s;font:13px/1.4 'Geist',system-ui,sans-serif;color-scheme:light}
.drawer[data-open=true]{opacity:1;visibility:visible;transform:translateX(0);pointer-events:auto;transition-delay:0s}
header{min-height:51px;display:flex;align-items:center;gap:9px;padding:7px 11px;border-bottom:1px solid var(--ink)}
.signature{min-height:27px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:center;padding:3px 8px}.mark{width:19px;height:22px;object-fit:contain}
.brand{min-width:0;flex:1}
.release-info{padding:5px 11px;border-bottom:1px solid var(--line);display:flex;flex-wrap:wrap;align-items:center;gap:5px 8px;font-size:11px}
.release-info p{margin:0;flex:1;min-width:110px}
.release-info a{color:#51406a;font-weight:700;text-decoration:underline}
.release-info[data-update=true]{background:#e4dbf0}
.release-info button{padding:3px 5px;font-size:11px}
.kicker,.meta,.tag{font:600 9px/1.2 ui-monospace,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--quiet)}
h2{font-size:19px;line-height:1.1;letter-spacing:-.055em;margin:1px 0 0}
nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));border-bottom:1px solid var(--line)}
nav button{border:0;border-right:1px solid var(--line);padding:6px 0}
nav button:last-child{border-right:0}
nav button[aria-pressed=true]{background:var(--ink);color:var(--paper)}
button,input,select{font:inherit;color:inherit}select{display:block;width:100%;margin-top:3px;background:#f4f3ed;border:1px solid var(--line);padding:4px}
button{border:1px solid var(--ink);border-radius:2px;background:transparent;padding:5px 8px;cursor:pointer}
button:hover{background:#d6d5ce}
button:focus-visible,input:focus-visible{outline:2px solid #383975;outline-offset:-2px}
button:disabled{opacity:.55;cursor:default}
.primary{background:var(--ink);color:var(--paper)}
.primary:hover{background:#34342f}
.close{font-size:18px;line-height:23px;padding:0;width:27px;height:27px}
.content{min-height:0;flex:1;overflow:auto;overscroll-behavior:contain;padding:9px 11px}
p,ul,h3{margin:4px 0 7px}
h3{font-size:14px;letter-spacing:-.025em}
.section-block{border-top:1px solid var(--line);margin-top:7px;padding-top:7px}.profile-block{margin:6px 0;padding:5px;border:1px solid var(--line);background:#eeede8}.profile-block summary{cursor:pointer;font-weight:650;overflow-wrap:anywhere}.profile-block[open] summary{padding-bottom:5px;border-bottom:1px solid var(--line)}.status{padding:5px 10px;margin:0;background:#d9d8d1;border-bottom:1px solid var(--line);font-size:11px;overflow-wrap:anywhere}
label{display:block;margin:6px 0}
input{display:block;box-sizing:border-box;width:100%;color:var(--ink);background:#f4f3ed;border:1px solid var(--line);border-radius:2px;padding:5px 6px}
.row{display:flex;gap:5px;align-items:center;flex-wrap:wrap}
.code{overflow-wrap:anywhere;user-select:all;font:600 11px ui-monospace,monospace}
.person{list-style:none;display:flex;align-items:center;gap:7px;border-bottom:1px solid var(--line);padding:4px 0;animation:appear .25s ease both}
ul{padding:0}
.avatar{display:grid;place-items:center;flex:none;width:22px;height:22px;background:var(--ink);color:var(--paper);font-weight:650}
.person strong,.line{overflow-wrap:anywhere;min-width:0}
.person .tag{margin-left:auto}
.chatlog{min-height:45px;max-height:124px;overflow:auto;overscroll-behavior:contain;border:1px solid var(--line);padding:5px 6px;background:#f4f3ed}
.line{padding:3px 0;border-bottom:1px solid #d7d6cf}
.line:last-child{border-bottom:0}
.line strong{margin-right:4px}
.compose{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px;margin-top:5px}
.reactions{margin-top:6px;display:grid;grid-template-columns:repeat(5,1fr);gap:3px}
.reactions button{font-size:17px;padding:2px;line-height:1.4}
.keylist{display:grid;grid-template-columns:1fr auto;gap:4px 6px;margin:0;padding:6px 0;border-bottom:1px solid var(--line)}
.keylist dd{margin:0;font:600 11px ui-monospace,monospace}
.float{position:absolute;inset:0;display:grid;place-items:end start;padding:0 clamp(16px,5vw,36px) min(35vh,max(16vh,calc(var(--arcane-controls-height,48px) + 8px)));pointer-events:none;z-index:2}
.burst{--accent:#ffd477;position:relative;display:grid;justify-items:center;gap:2px;max-width:70vw;color:white;animation:fly 1.55s ease-out both;font:600 12px/1.2 system-ui,sans-serif}
.burst[data-reaction=heart]{--accent:#fb779f}.burst[data-reaction=wow]{--accent:#a798ff}.burst[data-reaction=fire]{--accent:#ff9c60}
.burst-emoji{z-index:1;font:clamp(32px,min(19vw,26vh),96px)/1.05 system-ui,sans-serif;filter:drop-shadow(0 4px 12px #0009)}
.burst-name{z-index:1;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#171715eb;border:1px solid #fff5;padding:3px 8px;border-radius:3px}
.burst::before,.burst::after{content:'';position:absolute;top:41%;left:50%;width:95%;aspect-ratio:1;border:1px solid var(--accent);border-radius:50%;animation:ring 1.15s ease-out both}
.burst::after{border-style:dashed;animation-delay:.08s}
@keyframes ring{from{opacity:.65;transform:translate(-50%,-50%) scale(.48)}to{opacity:0;transform:translate(-50%,-50%) scale(1.9)}}
@keyframes appear{from{transform:translateX(7px);opacity:0}to{transform:none;opacity:1}}
@keyframes fly{0%{transform:translateY(12px) scale(.55);opacity:0}24%{transform:translateY(0) scale(1.12);opacity:1}42%,73%{transform:translateY(0) scale(1);opacity:1}100%{transform:translateY(-14px) scale(.96);opacity:0}}
.profile-preview{display:grid;place-items:center;min-height:50px;background:#dddad0;border:1px solid var(--line);margin:4px 0}
.profile-preview svg{animation:appear .2s ease both}
.avatar-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(clamp(30px,14%,48px),1fr));gap:3px;margin:5px 0}
.avatar-grid button{padding:2px;display:grid;place-items:center;border-color:var(--line)}
.avatar-grid button[aria-pressed=true]{background:#d4d2c9;border-color:var(--ink)}
.avatar-grid button[data-featured=true]{background:#e4d9ee;border-color:#634b79}.avatar-grid button[data-featured=true][aria-pressed=true]{outline:2px solid #634b79;outline-offset:-2px}.profile-preview strong{display:block;font:600 11px system-ui;margin:1px 0 4px}.avatar-grid svg{max-width:100%;height:auto}
.mini-avatar{display:inline-flex;vertical-align:middle;margin-right:4px}
.avatar{background:#d9d7cf;color:var(--ink);border:1px solid var(--line)}
@media(prefers-reduced-motion:reduce){.profile-preview svg{animation:none}}
.signature{flex:none;min-height:clamp(49px,17vh,96px);display:grid;place-items:center;padding:4px 8px}.signature .mark{display:block;width:clamp(50px,23vw,132px);height:clamp(42px,15vh,88px);object-fit:contain}
textarea{display:block;width:100%;resize:vertical;min-height:34px;max-height:100px;padding:4px;border:1px solid var(--line);border-radius:2px;background:#f4f3ed;color:var(--ink);font:11px ui-monospace,monospace;overflow-wrap:anywhere}
textarea:focus-visible{outline:2px solid #383975;outline-offset:-2px}
.room-card{margin:6px 0;padding:9px;border:1px solid var(--line);background:#eeede8}
.room-card h3{margin:0 0 4px}.room-hint{color:var(--quiet);font-size:11px;line-height:1.4;overflow-wrap:anywhere}.room-hint:empty{display:none}
.relay-status{margin:6px 0;color:#48473f;font-size:10px;font-weight:650}
.room-main{width:100%;margin:2px 0 5px}.room-option{border-top:1px solid var(--line);padding:6px 0 2px}
.room-option summary{cursor:pointer;font-weight:650}.room-option[open] summary{margin-bottom:5px}
summary:focus-visible{outline:2px solid #383975;outline-offset:2px}
.short-text{font:inherit;min-height:31px;max-height:none;resize:none;white-space:nowrap;overflow:auto hidden;padding:5px 6px}
@media(prefers-reduced-motion:reduce){.drawer,.person,.burst{transition:none;animation:none}.burst::before,.burst::after{display:none}}
`;
  function mount(doc,getVideo,button,api,actions={}) {
    const host=doc.createElement('div');
    host.style.cssText='position:fixed;inset:0;z-index:2147483647;pointer-events:none';
    const shadow=host.attachShadow({mode:'closed'});
    const el=(tag,value,parent=shadow,cls='')=>{
      const n=doc.createElement(tag);
      if(value)n.textContent=value;
      if(cls)n.className=cls;
      parent.append(n);return n;
    };
    const act=(label,cb,parent,cls)=>{
      const b=el('button',label,parent,cls);b.type='button';b.addEventListener('click',cb);return b;
    };
    el('style',css);
    const drawer=el('aside','',shadow,'drawer');
    drawer.setAttribute('aria-label','Painel Arcane Session');
    drawer.inert=true;
    const top=el('header','',drawer);
    const mark=doc.createElement('img');mark.className='mark';
    mark.alt='LogoProjects';
    mark.src=webext.runtime.getURL('assets/LogoProjects.png');
    mark.addEventListener('error',()=>{mark.hidden=true;},{once:true});
    const brand=el('div','',top,'brand');

    el('h2','Arcane Session',brand);
    const close=act('×',()=>show(false),top,'close');
    close.setAttribute('aria-label','Fechar painel');
    const releaseInfo=el('section','',drawer,'release-info');
    releaseInfo.setAttribute('aria-label','Atualizações da extensão');
    const installed=webext.runtime.getManifest().version;
    const releaseStatus=el('p','Versão '+installed,releaseInfo);
    releaseStatus.setAttribute('role','status');
    const releaseLink=el('a','Ver release',releaseInfo);
    releaseLink.target='_blank';releaseLink.rel='noopener noreferrer';releaseLink.hidden=true;
    const releaseCheck=act('Buscar atualização',()=>refreshRelease(true),releaseInfo);
    let checkingRelease=false;
    async function refreshRelease(manual=false){
      if(checkingRelease)return;
      checkingRelease=true;releaseCheck.disabled=true;
      if(manual)releaseStatus.textContent='Verificando…';
      try{
        const state=await webext.runtime.sendMessage({type:'arcane:release-check',manual});
        const release=state?.release;
        releaseInfo.dataset.update=String(Boolean(release));
        releaseLink.hidden=!release;
        if(release)releaseLink.href=release.url;
        else releaseLink.removeAttribute('href');
        releaseStatus.textContent=release
          ? 'Disponível: '+release.version+' · instalada: '+installed
          : state?.status==='error' ? 'Versão '+installed+' · falha na consulta'
          : state?.status==='none' ? 'Versão '+installed+' · sem release publicada'
          : 'Versão '+installed+' · em dia';
      }catch{
        releaseStatus.textContent='Versão '+installed+' · não consegui verificar';
      }finally{checkingRelease=false;releaseCheck.disabled=false;}
    }
    const tabs=el('nav','',drawer);
    tabs.setAttribute('aria-label','Seções do painel');
    const feedback=el('p','',drawer,'status');feedback.setAttribute('role','status');feedback.hidden=true;
    const content=el('div','',drawer,'content');
    const signature=el('footer','',drawer,'signature');signature.append(mark);
    const sections={};const nav={};
    let active='player',localStatus='',oldRoom=null;
    Object.entries({player:'Player',room:'Sala'}).forEach(([key,label])=>{
      nav[key]=act(label,()=>select(key),tabs);
      sections[key]=el('section','',content);
      sections[key].setAttribute('aria-label',label);
    });
    function select(key){
      active=key;
      for(const id of Object.keys(sections)){sections[id].hidden=id!==key;nav[id].setAttribute('aria-pressed',String(id===key));}
      content.scrollTop=0;
    }
    const player=sections.player;
    el('div','01 / CONTROLES',player,'kicker');
    el('h3','Seu vídeo, sua janela',player);
    const playerActions=el('div','',player,'row');
    const controls=[
      ['Miniplayer',actions.open],['Play / pausa',actions.play],['Legendas',actions.cc],['Print',actions.photo],
      ['Modo cinema',actions.cinema],['Volume',actions.volume]
    ];
    for(const [label,fn] of controls) if(typeof fn==='function')act(label,()=>{show(false);fn(getVideo());},playerActions,label==='Miniplayer'?'primary':'');
    if(actions.captionStyle){const look=el('details','',player,'section-block profile-block');el('summary','Aparência da legenda',look);look.append(actions.captionStyle);}if(actions.study){const study=el('details','',player,'section-block profile-block');el('summary','Estudo e marcadores',study);study.append(actions.study);}const keys=el('dl','',player,'keylist');
    for(const [name,key] of [['Modo cinema','F'],['Captura PNG','P'],['Volume / mudo','↑ ↓ / M'],['Avançar / voltar','→ / ←'],['Legendas','C']]){
      el('dt',name,keys);el('dd',key,keys);
    }
    const lobby=sections.room;
    el('div','02 / ASSISTIR JUNTO',lobby,'kicker');
    const form=el('div','',lobby);
    const genericNotice=el('p','Neste site, o miniplayer é experimental. Salas exigem um serviço com identificação de episódios.',lobby,'room-hint');genericNotice.hidden=true;
    function shortText(parent,key,value,max){
      const n=el('textarea','',parent,'short-text');n.rows=1;n.name='arcane-'+key;n.value=value;
      n.setAttribute('autocomplete','off');n.setAttribute('autocapitalize','off');n.maxLength=max;n.spellcheck=false;
      n.addEventListener('input',()=>{if(/[\r\n]/.test(n.value))n.value=n.value.replace(/[\r\n]+/g,' ');});
      return n;
    }
    function field(parent,label,key,value,max){
      return shortText(el('label',label,parent),key,value,max);
    }
    const initial=api.get();
    const lanArea=el('details','',form,'section-block profile-block');el('summary','Na mesma rede',lanArea);
    el('p','Para duas pessoas no mesmo Wi-Fi, sem servidor.',lanArea,'room-hint');
    const firstActions=el('div','',lanArea,'row');
    const lanHost=act('Criar sala local',()=>api.openLan(true,getVideo()),firstActions,'primary');
    const lanJoinBox=el('details','',lanArea,'section-block profile-block');
    el('summary','Tenho um convite local',lanJoinBox);
    function codeArea(parent,label,readonly){
      const field=el('label',label,parent);
      const input=el('textarea','',field);
      input.rows=2;input.maxLength=24000;input.spellcheck=false;input.autocomplete='off';input.readOnly=readonly;
      return input;
    }
    const lanInvite=codeArea(lanJoinBox,'Convite que você recebeu',false);
    const openInvite=act('Preparar resposta',()=>api.openLan(false,getVideo(),lanInvite.value),lanJoinBox);
    const directSteps=el('div','',lanArea,'section-block');directSteps.hidden=true;
    const outLabel=el('p','',directSteps,'meta');
    const lanOut=codeArea(directSteps,'Código para copiar',true);
    act('Copiar código',async()=>{
      try{await doc.defaultView.navigator.clipboard.writeText(lanOut.value);local('Código copiado. Compartilhe só com quem vai assistir.');}
      catch{lanOut.focus();lanOut.select();}
    },directSteps);
    const hostStep=el('div','',directSteps);
    const lanAnswer=codeArea(hostStep,'Resposta do convidado',false);
    const confirmAnswer=act('Conectar convidado',()=>api.answerLan(lanAnswer.value),hostStep,'primary');
    const cancelLan=act('Cancelar sala local',api.leave,directSteps);
    const remoteBox=el('section','',form,'room-card');form.prepend(remoteBox);
    el('h3','Assistir de lugares diferentes',remoteBox);
    el('p','Cada pessoa abre o mesmo vídeo. Envie o link de convite para reunir a sala.',remoteBox,'room-hint');
    const relayStatus=el('p','',remoteBox,'relay-status');
    const fields=()=>({endpoint:api.get().endpoint,code:code.value});
    const create=act('Criar sala',()=>api.enter('create',getVideo(),fields()),remoteBox,'primary room-main');
    const joinBox=el('details','',remoteBox,'room-option');
    el('summary','Entrar com convite ou código',joinBox);
    joinBox.open=initial.inviteSeed;
    el('p','Se recebeu um link, abra-o no navegador. O código e o servidor virão preenchidos.',joinBox,'room-hint');
    const code=field(joinBox,'Código da sala','room-token',initial.code,18);
    const join=act('Entrar na sala',()=>api.enter('join',getVideo(),fields()),joinBox,'primary');
    code.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();join.click();}});
    const serverBox=el('details','',remoteBox,'room-option');
    el('summary','Configurar servidor',serverBox);
    el('p','Para pessoas em redes diferentes, configure um servidor compartilhado. Para testar só neste PC, abra Iniciar-Salas.cmd.',serverBox,'room-hint');
    const url=field(serverBox,'Endereço do servidor','relay-address',initial.savedRelay,255);
    url.placeholder='wss://servidor.exemplo/salas';
    serverBox.addEventListener('toggle',()=>{if(serverBox.open)url.value=api.get().savedRelay;});
    const serverActions=el('div','',serverBox,'row');
    const serverResult=el('p','',serverBox,'room-hint');serverResult.setAttribute('role','status');
    let savingServer=false;
    async function chooseServer(value){
      if(savingServer||api.get().pending)return;
      if(!globalThis.ArcaneLinks.endpoint(value.trim())){serverResult.textContent='Use wss:// e termine o endereço com /salas.';url.focus();return;}
      savingServer=true;render();
      try{await api.saveRelay(value);url.value=api.get().savedRelay;serverResult.textContent='Servidor salvo neste navegador.';}
      catch{serverResult.textContent='Não foi possível salvar o servidor. Tente novamente.';}
      finally{savingServer=false;render();}
    }
    const saveServer=act('Salvar servidor',()=>chooseServer(url.value),serverActions);
    const useLocal=act('Usar servidor deste PC',()=>chooseServer('ws://127.0.0.1:8787/salas'),serverActions);
    const roomBox=el('div','',lobby);
    const roomId=el('code','',el('p','CÓDIGO / ',roomBox),'code');
    const roster=el('ul','',roomBox);
    const roomActions=el('div','',roomBox,'row');
    const copyRelayCode=act('Copiar código',async()=>{
      try{await doc.defaultView.navigator.clipboard.writeText(api.get().room.code);local('Código copiado.');}
      catch{local('Selecione o código e copie manualmente.');}
    },roomActions);
    const resync=act('Sincronizar',api.resync,roomActions);
    act('Sair da sala',api.leave,roomActions);
    const policyArea=el('div','',roomBox,'section-block');
    const policyLabel=el('label','Quem controla o vídeo?',policyArea);
    const policySelect=el('select','',policyLabel);
    for(const [value,label] of [['everyone','Todos controlam'],['host','Só o anfitrião'],['vote','Votação para pausar']]){
      const option=el('option',label,policySelect);option.value=value;
    }
    policySelect.addEventListener('change',()=>api.setPolicy(policySelect.value));
    const voteRow=el('div','',policyArea,'row');
    const voteButton=act('Votar para pausar',api.votePause,voteRow);
    const voteCount=el('p','',voteRow,'meta');voteCount.setAttribute('aria-live','polite');

    const linkFallback=el('input','',roomBox);linkFallback.readOnly=true;linkFallback.hidden=true;linkFallback.setAttribute('aria-label','Link de convite');
    const copyRelayInvite=act('Copiar convite',async()=>{
      const link=api.invite();if(!link){local('O endereço do vídeo não permite um convite. Copie o código.');return;}
      try{await doc.defaultView.navigator.clipboard.writeText(link);local('Convite copiado.');}
      catch{linkFallback.value=link;linkFallback.hidden=false;linkFallback.focus();linkFallback.select();}
    },roomActions);
    const waitButton=act('Esperar quem carrega',api.toggleWait,roomActions);
    waitButton.setAttribute('aria-pressed','false');

    const chat=el('section','',lobby,'section-block');chat.hidden=true;chat.setAttribute('aria-label','Chat da sala');
    el('div','03 / BATE-PAPO',chat,'kicker');
    const inChat=el('div','',chat);
    const log=el('div','',inChat,'chatlog');log.setAttribute('role','log');log.setAttribute('aria-label','Mensagens da sala');
    const compose=el('form','',inChat,'compose');compose.autocomplete='off';
    const message=shortText(compose,'chat-text','',240);message.placeholder='Escreva uma mensagem';message.required=true;message.setAttribute('aria-label','Mensagem');
    message.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();compose.requestSubmit();}});
    const sendButton=el('button','Enviar',compose,'primary');sendButton.type='submit';
    compose.addEventListener('submit',e=>{
      e.preventDefault();if(api.chat(message.value))message.value='';
    });
    const bar=el('div','',inChat,'reactions');
    for(const [key,[emoji,label]] of Object.entries(reactions)){
      const b=act(emoji,()=>api.react(key),bar);
      b.title=label;b.setAttribute('aria-label',label);
    }
    const profile=el('details','',lobby,'section-block profile-block');const profileSummary=el('summary','Perfil e avatar',profile);
    el('h3','Seu perfil na sala',profile);
    const preview=el('div','',profile,'profile-preview');
    const profileNickLabel=el('label','Seu apelido',profile);
    const profileNick=shortText(profileNickLabel,'alias-text','',28);profileNick.placeholder='Como quer aparecer';
    profileNick.addEventListener('input',()=>{profileDirty=true;});
    const grid=el('div','',profile,'avatar-grid');
    const presets=globalThis.LegendaPiPAvatars;
    let avatar='ghostfilm',profileDirty=false,saveVersion=0;
    const avatarButtons=new Map();
    function paintProfile(){
      preview.replaceChildren(presets.draw(doc,avatar,60)); el('strong',presets.icons[avatar].label,preview);
      for(const [id,b] of avatarButtons)b.setAttribute('aria-pressed',String(id===avatar));
    }
    for(const [id,item] of Object.entries(presets.icons)){
      const b=act('',()=>{avatar=id;profileDirty=true;paintProfile();void saveProfile();},grid);
      b.setAttribute('aria-label',item.label);b.title=item.note?item.label+' / '+item.note:item.label;if(id==='wizardcat')b.dataset.featured='true';
      b.append(presets.draw(doc,id,26));avatarButtons.set(id,b);
    }
    const profileResult=el('p','',profile,'room-hint');profileResult.setAttribute('role','status');
    async function saveProfile(){
      if(!profileDirty)return;
      const version=++saveVersion,draftName=profileNick.value,draftAvatar=avatar;
      profileResult.textContent='Salvando perfil…';
      try{
        await api.profile(draftName,draftAvatar);
        if(version!==saveVersion||draftName!==profileNick.value||draftAvatar!==avatar)return;
        profileDirty=false;profileResult.textContent='Perfil salvo neste navegador.';render();
      }catch{
        if(version===saveVersion)profileResult.textContent='Não foi possível salvar o perfil. Tente novamente.';
      }
    }
    profileNick.addEventListener('change',saveProfile);
    profileNick.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();void saveProfile();}});
    act('Salvar perfil',saveProfile,profile,'primary');
    const float=el('div','',shadow,'float');float.setAttribute('aria-hidden','true');
    let reactionTimer;
    function react(event) {
      if(!Object.hasOwn(reactions,event.reaction))return;
      const [emoji]=reactions[event.reaction];
      float.replaceChildren();doc.defaultView.clearTimeout(reactionTimer);
      const burst=el('div','',float,'burst');burst.dataset.reaction=event.reaction;
      el('span',emoji,burst,'burst-emoji');
      const sender=String(event.name??'').slice(0,28);
      if(sender)el('span',sender,burst,'burst-name');
      reactionTimer=doc.defaultView.setTimeout(()=>burst.remove(),1550);
    }
    let peopleKey='',logKey='';
    function local(text){localStatus=text;render();}
    function render(){
      const s=api.get(),r=s.room,p=s.pending;
      if(!profileDirty&&(profileNick.value!==s.name||avatar!==s.avatar||!preview.childNodes.length)){
        profileNick.value=s.name;
        avatar=presets.safe(s.avatar);
        paintProfile();
      }
      const relay=s.endpoint;
      relayStatus.textContent=s.inviteSeed&&relay!==s.savedRelay?'Servidor do convite':relay.startsWith('ws://')?'Servidor deste PC · só para teste':'Servidor compartilhado · configurado';

      if(r?.code!==oldRoom){
        if(r)select('room');
        oldRoom=r?.code;linkFallback.hidden=true;linkFallback.value='';localStatus='';
        peopleKey=logKey='';
        message.value='';
      }
      feedback.textContent=s.status||localStatus;
      feedback.hidden=!feedback.textContent;
      const flow=s.lanFlow;
      firstActions.hidden=!!flow;lanJoinBox.hidden=!!flow;
      lanHost.disabled=openInvite.disabled=!!s.pending;
      directSteps.hidden=!flow;if(flow){
        outLabel.textContent=flow.host?'1. Envie o convite. 2. Cole a resposta.':'Envie sua resposta ao anfitrião e aguarde.';
        if(lanOut.value!==flow.output)lanOut.value=flow.output??'';
        hostStep.hidden=!flow.host||!flow.output;
        confirmAnswer.disabled=flow.phase==='connecting';
        cancelLan.hidden=false;
      } else {lanOut.value='';lanAnswer.value='';}
      remoteBox.hidden=!!flow;
      profileSummary.textContent=s.name?'Perfil / '+s.name:'Perfil e avatar';create.disabled=join.disabled=saveServer.disabled=useLocal.disabled=!!p||savingServer;form.hidden=!!r||!!s.generic;genericNotice.hidden=!s.generic;roomBox.hidden=!r;
      chat.hidden=!r;inChat.hidden=!r;
      const count=Array.isArray(r?.people)?r.people.length:0;
      nav.room.textContent=count?'Sala / '+count:'Sala';
      button.setAttribute('aria-label',count?'Abrir menu: '+count+' na sala':'Abrir painel Arcane Session');
      if (button.dataset.partyText==='yes')(button.querySelector('[data-party-label]')||button).textContent=count?'Arcane Session / '+count:'Arcane Session';
      if(!r)return;
      roomId.textContent=r.local?'LOCAL':r.code;copyRelayCode.hidden=copyRelayInvite.hidden=!!r.local;
      resync.hidden=r.host;
      policyArea.hidden=!!r.local;
      policySelect.value=r.policy||'host';
      policySelect.disabled=!r.host || s.reconnecting;
      voteRow.hidden=r.policy!=='vote';
      voteButton.disabled=!!(r.paused||r.vote?.hasVoted||s.reconnecting);
      voteCount.textContent=r.vote?r.vote.votes+' / '+r.vote.needed+' votos':(r.paused?'Vídeo pausado':'Maioria online · 20 s');

      waitButton.hidden=!r.host;
      waitButton.setAttribute('aria-pressed',String(s.waitingMode));
      waitButton.textContent=s.waitingMode?'Espera ligada':'Esperar quem carrega';

      const signature=JSON.stringify(r.people);
      if(signature!==peopleKey){
        peopleKey=signature;roster.replaceChildren();
        for(const person of (r.people??[]).slice(0,8)){
          const li=el('li','',roster,'person');
          const name=String(person.name??'Pessoa').slice(0,28);
          el('span','',li,'avatar').append(presets.draw(doc,person.avatar,18));
          el('strong',name,li);el('span',person.online===false?'RECONECTANDO':person.buffering?'CARREGANDO':person.host?'ANFITRIÃO':'CONVIDADO',li,'tag');
        }
      }
      const tail=s.history??[];
      const sig=tail.map(m=>m.id).join(',');
      if(!tail.length || sig!==logKey){
        logKey=sig;log.replaceChildren();
        if(!tail.length)el('p','Nenhuma mensagem ainda.',log);
        for(const item of tail){
          const line=el('div','',log,'line');
          el('span','',line,'mini-avatar').append(presets.draw(doc,item.avatar,13));
          el('strong',String(item.name??'').slice(0,28)+':',line);
          el('span',String(item.text??'').slice(0,240),line);
        }
        log.scrollTop=log.scrollHeight;
      }
    }
    function show(open) {
      drawer.dataset.open=String(open);drawer.inert=!open;
      button.setAttribute('aria-expanded',String(open));
      if(open){void refreshRelease();localStatus='';if((api.get().room||api.get().inviteSeed)&&active==='player')select('room');render();close.focus({preventScroll:true});}
      else if(drawer.contains(shadow.activeElement))button.focus({preventScroll:true});
    }
    button.setAttribute('aria-expanded','false');
    button.addEventListener('click',()=>show(drawer.dataset.open!=='true'));
    drawer.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')show(false);});
    select('player');render();
    return {host,render,react,notice:local};
  }
  function quickChat(doc,trigger,party,{onChange=()=>{}}={}){
    const host=doc.createElement('div');host.hidden=true;
    const shadow=host.attachShadow({mode:'closed'});
    function el(tag,parent,text){
      const n=doc.createElement(tag);if(text)n.textContent=text;parent.append(n);return n;
    }
    const style=el('style',shadow);
    style.textContent=[
      ':host{display:block;color:#eee;background:#171715f5;border:1px solid #ffffff4d;font:12px/1.35 system-ui;color-scheme:dark;box-sizing:border-box;box-shadow:0 6px 20px #0009;padding:7px}',
      ':host([hidden]){display:none}*{box-sizing:border-box}',
      'header,form{display:flex;align-items:center;gap:6px}header{justify-content:space-between}',
      'button,textarea{font:inherit;color:inherit;border:1px solid #ffffff55;background:#292824;border-radius:2px;padding:4px 6px}',
      'button{cursor:pointer}button:hover{background:#3d3a34}textarea{flex:1;min-width:0;resize:none;white-space:nowrap;overflow:auto hidden}',
      'button:focus-visible,textarea:focus-visible{outline:2px solid #d7c3ff;outline-offset:1px}',
      '.history{max-height:min(60px,23vh);overflow:auto;margin:4px 0;overflow-wrap:anywhere;overscroll-behavior:contain}',
      'p{margin:2px 0}.status{color:#ffcf9a}.status:empty{display:none}'
    ].join('');
    const head=el('header',shadow);el('strong',head,'Chat da sala');
    const close=el('button',head,'×');close.type='button';close.setAttribute('aria-label','Fechar chat rápido');
    const log=el('div',shadow);log.className='history';log.setAttribute('role','log');log.setAttribute('aria-label','Últimas mensagens');
    const form=el('form',shadow);form.autocomplete='off';
    const input=el('textarea',form);input.rows=1;input.maxLength=240;input.name='arcane-quick-chat';input.setAttribute('autocomplete','off');
    input.placeholder='Mensagem para a sala';input.setAttribute('aria-label','Mensagem para a sala');
    const send=el('button',form,'Enviar');send.type='submit';
    const feedback=el('p',shadow);feedback.className='status';feedback.setAttribute('role','status');
    let room=null,latest=null;
    trigger.hidden=true;trigger.setAttribute('aria-expanded','false');
    function setOpen(open,returnFocus=false){
      if(open&&!room)return false;
      host.hidden=!open;
      trigger.setAttribute('aria-expanded',String(open));
      if(open){input.focus({preventScroll:true});log.scrollTop=log.scrollHeight;}
      else if(returnFocus&&!trigger.hidden&&trigger.getClientRects().length)trigger.focus({preventScroll:true});
      onChange(open);
      return true;
    }
    function toggle(){return setOpen(host.hidden,true);}
    trigger.addEventListener('click',toggle);
    close.addEventListener('click',()=>setOpen(false,true));
    host.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();setOpen(false,true);}
    });
    input.addEventListener('input',()=>{input.value=input.value.replace(/[\r\n]+/g,' ');});
    input.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.isComposing){e.preventDefault();form.requestSubmit();}
    });
    form.addEventListener('submit',e=>{
      e.preventDefault();if(!input.value.trim())return;
      if(party.sendChat(input.value)){input.value='';feedback.textContent='';input.focus();}
      else feedback.textContent='Ainda não enviado. Aguarde a conexão e tente de novo.';
    });
    const dispose=party.watchChat(state=>{
      if(room!==state.code){
        room=state.code;input.value='';feedback.textContent='';
        if(!host.hidden)setOpen(false);
      }
      trigger.hidden=!room;
      if(latest!==state.history){
        latest=state.history;
        log.replaceChildren();
        for(const item of latest.slice(-3)){
          const line=el('p',log);el('strong',line,item.name+': ');line.append(item.text);
        }
        if(!latest.length)el('p',log,'Nenhuma mensagem ainda.');
        if(!host.hidden)log.scrollTop=log.scrollHeight;
      }
    });
    return {host,toggle,dispose};
  }
  globalThis.LegendaPiPDrawer={mount,quickChat};
})();
