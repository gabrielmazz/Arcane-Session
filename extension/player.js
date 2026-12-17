(() => {
  'use strict';
  if(globalThis.ArcanePlayerMounted)return;
  const api = globalThis.LegendaPiPCaptions;
  const service=api.serviceFor(location.hostname);
  const selectors=api.services[service]??[];
  const extras=globalThis.ArcaneEnhancements;
  let cachedPrefs={},prefWrite=null;
  extras.loadPrefs(service).then(value=>{cachedPrefs={...value,...cachedPrefs};});
  function persist(patch){
    cachedPrefs={...cachedPrefs,...patch};
    clearTimeout(prefWrite);
    prefWrite=setTimeout(()=>{extras.savePrefs(service,cachedPrefs).catch(()=>{});},240);
  }
  const captionStyle=globalThis.ArcaneCaptionStyle;
  let appearance=captionStyle.normalize(),appearanceTouched=false,appearanceTimer=null,paintCaption=null;
  captionStyle.load(service).then(value=>{
    if(!appearanceTouched){appearance=value;paintCaption?.();}
  });
  function updateAppearance(value){
    appearanceTouched=true;appearance=value;paintCaption?.();
    clearTimeout(appearanceTimer);
    appearanceTimer=setTimeout(()=>captionStyle.save(service,value).catch(()=>{}),230);
  }
  let session = null;
  let opening = false;
  let lastUrl = location.href;
  const launcherHost = document.createElement('div');
  launcherHost.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483646;display:none';
  const launcher = launcherHost.attachShadow({mode:'open'});
  const start = document.createElement('button');
  start.type = 'button';
  start.style.cssText = 'font:600 13px system-ui;color:white;background:#252040;border:1px solid #a897ed;border-radius:8px;padding:8px 10px;cursor:pointer';
  start.textContent = 'Legendas PiP';
  start.hidden = true;
  launcher.append(start);
  const notice = document.createElement('div');
  notice.setAttribute('role','status');
  notice.hidden = true;
  notice.style.cssText = 'position:absolute;right:0;bottom:calc(100% + 8px);z-index:1;width:min(300px,calc(100vw - 28px));padding:8px 10px;border:1px solid #aaa29b;border-radius:3px;background:#e9e8e4;color:#171715;font:600 12px/1.4 system-ui;box-shadow:0 6px 22px #0006;pointer-events:none';
  launcher.append(notice);
  const launchParty = document.createElement('button');
  launchParty.type = 'button';
  launchParty.style.cssText = 'font:600 12px system-ui;letter-spacing:.02em;color:#171715;background:#e9e8e4;border:1px solid #171715;border-radius:3px;padding:8px 11px;cursor:pointer;box-shadow:0 4px 16px #0005';
  launchParty.dataset.partyText='yes';
  const sourceDrawer = globalThis.LegendaPiPParty.mount(document,()=>session?.video??findVideo(),launchParty,{
    open:()=>start.click(),
    play:v=>{if(v){if(globalThis.LegendaPiPParty?.requestPlayback?.(v.paused?'play':'pause'))return;if(v.paused)v.play().catch(()=>notify('O player não iniciou a reprodução'));else v.pause();}}
  });
  const dock = document.createElement('div');
  dock.className = 'arcana-dock';
  const dockStyle = document.createElement('style');
  dockStyle.textContent = '.arcana-dock{position:relative;display:inline-flex}.arcana-quick{position:absolute;bottom:100%;right:0;padding:0 0 5px;white-space:nowrap;opacity:0;transform:translateY(4px);visibility:hidden;pointer-events:none;transition:opacity .16s ease,transform .16s ease,visibility 0s .16s}.arcana-dock:hover .arcana-quick,.arcana-dock:focus-within .arcana-quick{opacity:1;transform:none;visibility:visible;pointer-events:auto;transition-delay:0s}.arcana-quick button{background:#e9e8e4;color:#171715;border:1px solid #171715;border-radius:3px;padding:7px 10px;font:600 12px system-ui;cursor:pointer}.arcana-quick button:hover{background:#d8d6ce}.arcana-quick button:focus-visible{outline:2px solid #6b5084;outline-offset:2px}@media(prefers-reduced-motion:reduce){.arcana-quick{transition:none}}';
  const quick = document.createElement('div');
  quick.className = 'arcana-quick';
  const quickOpen = document.createElement('button');
  quickOpen.type = 'button';
  quickOpen.textContent = 'Abrir miniplayer';
  quickOpen.addEventListener('click',()=>start.click());
  const nativeOpen = document.createElement('button');
  nativeOpen.type = 'button';
  nativeOpen.textContent = 'Janela nativa';
  nativeOpen.addEventListener('click',async () => {
    const video = session?.video ?? findVideo();
    if (!video) return;
    if (video.disablePictureInPicture) { notify(pipDiagnosis(video)); return; }
    try {
      session?.popup.close();
      if (await globalThis.ArcaneBrowserPlayer.openNative(document,video)) {
        notify('Janela nativa: os controles e as legendas dependem do navegador.');
      } else {
        notify('Para ver fora da aba, use o botão de vídeo flutuante do seu navegador, se disponível.');
      }
    } catch (error) { notify(pipDiagnosis(video,error,'native')); }
  });
  quick.append(quickOpen,nativeOpen);
  const sourceChatButton=document.createElement('button');
  sourceChatButton.type='button';sourceChatButton.textContent='Chat';sourceChatButton.title='Abrir chat rápido';
  sourceChatButton.style.cssText=launchParty.style.cssText+';margin-left:5px';
  const sourceChat=globalThis.LegendaPiPDrawer.quickChat(document,sourceChatButton,globalThis.LegendaPiPParty);
  sourceChat.host.style.cssText='position:absolute;right:0;bottom:calc(100% + 8px);width:min(300px,calc(100vw - 28px));';
  dock.append(launchParty,quick);
  launcher.append(sourceChat.host);
  launcher.append(dockStyle,dock,sourceChatButton,sourceDrawer);

  document.documentElement.append(launcherHost);
  globalThis.ArcanePlayerMounted=true;
  document.addEventListener('fullscreenchange',()=>{
    const container=document.fullscreenElement;
    if(!container){document.documentElement.append(launcherHost);return;}
    if(container.matches('video,iframe,canvas')||!container.querySelector('video'))return;
    container.append(launcherHost);
  });
  document.addEventListener('keydown',e=>{
    if(!document.fullscreenElement?.contains(launcherHost)||session||!chatShortcut(e)||sourceChatButton.hidden)return;
    if(sourceChat.toggle())e.preventDefault();
  });
  function chatShortcut(e){
    return !e.defaultPrevented&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.repeat&&!e.isComposing&&e.key.toLowerCase()==='t'&&
      !e.composedPath().some(node=>node?.matches?.('input,textarea,select,[role="textbox"]')||node?.isContentEditable);
  }
  setVisible(!!findVideo());
  function findVideo() {
    let best;
    let bestScore=-1;
    const fullscreen=document.fullscreenElement;
    for(const video of document.querySelectorAll('video')){
      const r=video.getBoundingClientRect();
      const width=Math.min(r.right,window.innerWidth)-Math.max(r.left,0);
      const height=Math.min(r.bottom,window.innerHeight)-Math.max(r.top,0);
      if(width<120 || height<75 || !(video.readyState || video.currentSrc || video.srcObject))continue;
      const style=window.getComputedStyle(video);
      if(style.visibility!=='visible'||style.display==='none'||Number(style.opacity)===0)continue;
      const usable=video.readyState>=2 && video.videoWidth>0 && video.videoHeight>0 && !video.ended && !video.error;
      const score=width*height*(usable?4:0.25)*(fullscreen?.contains(video)?4:1)*(!video.paused && usable?2:1);
      // A site's PiP opt-out is evaluated only after identifying the actual player.
      if(score>bestScore){best=video;bestScore=score;}
    }
    return best;
  }
  function pipDiagnosis(video,error,mode) {
    if(video?.disablePictureInPicture)return 'O player selecionado desativou a janela flutuante. Use o painel na aba. [PiP: player]';
    if(error?.name==='NotAllowedError')return 'O navegador recusou a janela. Saia da tela cheia e clique em Abrir miniplayer. [PiP: permissão]';
    if(error?.name==='SecurityError')return 'A página ou o navegador restringiu a janela flutuante. [PiP: restrito]';
    if(error?.name==='InvalidStateError')return 'O vídeo ainda não está pronto para a janela. Dê play e tente de novo. [PiP: estado]';
    return mode==='native'
      ? 'O navegador não conseguiu abrir o miniplayer nativo. [PiP: nativo]'
      : 'Não foi possível montar o miniplayer. O vídeo permanece na aba. [PiP: montagem]';
  }
  function notify(message) {
    notice.textContent = message;
    notice.hidden = false;
    sourceDrawer.showNotice?.(message);
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => { notice.hidden = true; }, 7500);
  }
  function setVisible(visible) {
    launcherHost.style.display = visible ? 'block' : 'none';
  }
  setInterval(() => {
    if (lastUrl !== location.href) {
      lastUrl = location.href;
      session?.popup.close();
    }
    setVisible(!opening && (session ? !!session.video : !!findVideo()));
  }, 900);
  window.addEventListener('pagehide', () => session?.popup.close());
  start.addEventListener('click', async () => {
    if (opening || session) return;
    const video = findVideo();
    if (!video) { notify('Dê play no vídeo primeiro'); return; }
    if(video.disablePictureInPicture){
      notify(pipDiagnosis(video));
      return;
    }
    function openInTab() {
      try {
        if (document.fullscreenElement) {
          notify('Saia da tela cheia antes de abrir o miniplayer dentro da aba.');
          return;
        }
        const popup = globalThis.ArcaneBrowserPlayer.openInTab({
          doc:document,video,cc:cachedPrefs.cc??true,
          readCaption:()=>api.collectDom(document,selectors,window)||api.collectNative(video),
          paintCaption:caption=>captionStyle.apply(caption,appearance,cachedPrefs.large??false),
          toggle:()=>{
            const party=globalThis.LegendaPiPParty;
            if(party?.requestPlayback?.(video.paused?'play':'pause')||party?.isGuest?.())return;
            if(video.paused)video.play().catch(()=>notify('O player não iniciou a reprodução'));
            else video.pause();
          },
          onClose:()=>{session=null;setVisible(!!findVideo());}
        });
        session={popup,video};
        setVisible(true);
      } catch (error) { notify(pipDiagnosis(video,error)); }
    }
    if (!window.documentPictureInPicture?.requestWindow) {
      openInTab();
      return;
    }
    opening = true;
    let popup;
    let restore = () => {};
    try {
      const videoRatio = () => video.videoWidth > 0 && video.videoHeight > 0 ? video.videoWidth / video.videoHeight : 16/9;
      let proportional = cachedPrefs.proportional ?? true;
      function proportionalSize(width, screen) {
        const ratio = videoRatio();
        const maxWidth = Math.max(1,Math.min(screen.availWidth-24,(screen.availHeight-64)*ratio));
        width = Math.min(maxWidth,Math.max(240,Math.round(width)));
        return {width:Math.round(width),height:Math.round(width/ratio)};
      }
      const preferredWidth = cachedPrefs.width ?? 460;
      popup = await window.documentPictureInPicture.requestWindow(proportional
        ? proportionalSize(preferredWidth, window.screen)
        : {width:preferredWidth,height:cachedPrefs.height??Math.round(preferredWidth/videoRatio())});
      if (popup.closed || !video.isConnected) { popup.close(); return; }
      const d = popup.document;
      const originalStyle = video.getAttribute('style');
      const oldParent = video.parentNode;
      const slot = document.createComment('legenda-pip: posição original do vídeo');
      const audioBoost=globalThis.ArcaneAudioBoost.create(video);let layoutObserver=null;
      let tools=null, stopMarkers=null, saveGeometry=null, quickChat=null;let timer = null, playbackChanged = null, volumeChanged = null, stopped = false, moved = false;
      const initialSource = video.currentSrc;
      const previousPaused = video.paused;
      session = {popup};
      restore = () => {
        if (stopped) return;
        stopped = true;audioBoost.reset();layoutObserver?.disconnect();paintCaption=null;
        if(saveGeometry){saveGeometry();popup.removeEventListener("resize",saveGeometry);}stopMarkers?.();tools?.dispose();quickChat?.dispose();
        if (timer !== null) popup.clearInterval(timer);
        video.removeEventListener('error', recover);
        if (volumeChanged) video.removeEventListener('volumechange',volumeChanged);
        if (playbackChanged) { video.removeEventListener('play',playbackChanged); video.removeEventListener('pause',playbackChanged); }
        if (moved) {
          const resume = !video.paused;
          if (originalStyle === null) video.removeAttribute('style');
          else video.setAttribute('style', originalStyle);
          if (slot.isConnected) slot.replaceWith(video);
          else if (oldParent.isConnected) oldParent.append(video);
          else { video.pause(); video.remove(); }
          if (resume && video.isConnected) video.play().catch(() => {});
        } else slot.remove();
        session = null;
        setVisible(!!findVideo());
      };
      function recover() {
        restore();
        popup.close();
        notify('A reprodução foi interrompida fora da aba. O vídeo foi devolvido ao player. [PiP: reprodução]');
      }
      popup.addEventListener('pagehide', restore, {once:true});
      d.title = 'Arcane Session';
      const style = d.createElement('style');
      style.textContent = `
html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#08090c;color:#f8fafc;color-scheme:dark;font:14px system-ui,sans-serif}
body{position:relative}
.media{position:absolute;inset:0;background:#08090c}.media>video{cursor:pointer}
.caption{position:absolute;z-index:2;bottom:min(calc(100% - 36px), max(8%, calc(var(--arcane-controls-height,86px) + 10px)));left:5%;right:5%;text-align:center;white-space:pre-line;overflow-wrap:anywhere;pointer-events:none;font-size:clamp(14px,5vw,40px);line-height:1.23;color:#fff;text-shadow:0 2px 4px #000;transition:bottom 200ms ease}
.caption span{display:inline-block;max-width:100%;color:var(--arcane-caption-ink,#fff);background:var(--arcane-caption-bg,#000b);padding:.09em .34em;border-radius:.18em}
.controls{position:absolute;z-index:3;inset:auto 0 0;display:flex;justify-content:center;padding:8px 4px 4px;background:linear-gradient(transparent,#08090cb8 85%);pointer-events:none;opacity:1;visibility:visible;transform:translateY(0);transition:opacity 200ms ease,transform 200ms ease,visibility 0ms}
.controls-inner{display:flex;align-items:center;gap:clamp(0px,.35vw,3px);padding:2px;box-sizing:border-box;pointer-events:auto;border:1px solid #ffffff2e;border-radius:12px;background:#161921e8;box-shadow:0 6px 22px #0006;max-width:100%}
.controls button{appearance:none;display:grid;place-items:center;box-sizing:border-box;width:clamp(20px,5.6vw,34px);height:clamp(22px,5.6vw,34px);min-width:0;flex-shrink:1;padding:clamp(2px,.65vw,5px);border:1px solid transparent;border-radius:7px;color:inherit;background:transparent;cursor:pointer}
.controls button[hidden]{display:none}
.controls button:hover{background:#ffffff24}
.controls button:focus-visible{outline:2px solid #c4b5fd;outline-offset:-2px}
.controls button.primary{background:#e6dcff;color:#241a39}
.controls button.primary:hover{background:#f4edff}
.controls button[aria-pressed=true]{background:#a78bfa35;color:#eee5ff;border-color:#c4b5fd55}
.controls button[data-toggle=cc][aria-pressed=false]{opacity:.58}
.controls button svg{width:100%;height:100%;max-width:21px;max-height:21px;display:block}
body[data-bars=hidden] .controls{opacity:0;transform:translateY(7px);visibility:hidden;pointer-events:none;transition:opacity 200ms ease,transform 200ms ease,visibility 0ms 200ms}
body[data-bars=hidden] .caption{bottom:7%}
video::cue{color:transparent!important;background-color:transparent!important;text-shadow:none!important}
.shot-feedback{position:absolute;z-index:4;top:9px;left:50%;transform:translateX(-50%);max-width:86%;padding:6px 10px;border-radius:8px;background:#181922ed;color:#fff;text-align:center;font:600 12px system-ui;pointer-events:none}
.controls button:disabled{opacity:.55;cursor:progress}
.volume-panel{position:absolute;z-index:4;right:9px;bottom:51px;display:flex;align-items:center;gap:7px;box-sizing:border-box;padding:5px 9px;border:1px solid #ffffff36;border-radius:10px;background:#161921f5;box-shadow:0 4px 16px #0009;width:min(220px,calc(100vw - 18px))}
.volume-panel[hidden]{display:none}
.volume-panel input{flex:1;min-width:0;width:100%;accent-color:#c4b5fd}
.volume-panel output{min-width:3ch;font:600 11px system-ui;color:#e8ddff}
.controls{flex-direction:column;align-items:center;gap:3px}
.timeline{pointer-events:auto;width:min(470px,calc(100% - 42px));display:grid;grid-template-columns:auto minmax(36px,1fr) auto;align-items:center;gap:6px;box-sizing:border-box;padding:1px 5px;border-radius:9px;background:#161921e8;color:#f8fafc;font:600 11px system-ui;font-variant-numeric:tabular-nums}
.timeline input{--played:0%;appearance:none;-webkit-appearance:none;width:100%;min-width:0;height:17px;margin:0;background:transparent;cursor:pointer}
.timeline input::-webkit-slider-runnable-track{height:5px;border-radius:9px;background:linear-gradient(to right,#d7c3ff 0%,#d7c3ff var(--played),#ffffff36 var(--played),#ffffff36 100%)}
.timeline input::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:13px;height:13px;margin-top:-4px;border:0;border-radius:50%;background:#f0e8ff}
.timeline input:focus-visible{outline:2px solid #c4b5fd;outline-offset:2px;border-radius:6px}
.timeline input:disabled{opacity:.60;cursor:default}
.volume-panel{bottom:calc(var(--arcane-controls-height,60px) + 3px);pointer-events:auto}
.controls .ratio-grip{position:absolute;right:2px;bottom:2px;width:20px;height:20px;padding:2px;color:white;background:#171715e0;cursor:nwse-resize;pointer-events:auto;touch-action:none}
body[data-bars=hidden] .controls :is(.controls-inner,.timeline,.volume-panel,.ratio-grip){pointer-events:none}
.controls-inner,.timeline,.volume-panel{border-color:#171715;border-radius:3px;background:#e9e8e4;color:#171715}.controls button{border-radius:2px}.controls button:hover{background:#cfcfc6}.controls button.primary,.controls button.primary:hover{background:#171715;color:#e9e8e4}.controls button[aria-pressed=true]{background:#cccac1;color:#171715;border-color:#75746c}.timeline input::-webkit-slider-runnable-track{background:linear-gradient(to right,#171715 0%,#171715 var(--played),#b5b3a9 var(--played),#b5b3a9 100%)}.timeline input::-webkit-slider-thumb{background:#171715}.volume-panel output{color:#292820}
.volume-panel{flex-wrap:wrap}
.arcane-boost{display:flex;align-items:center;gap:6px;border-top:1px solid #aaa89d;padding-top:4px;width:100%;font:600 11px system-ui}
.arcane-boost input{flex:1}
@media (prefers-reduced-motion:reduce){.controls,.caption,body[data-bars=hidden] .controls{transition:none}}
`;
      d.head.append(style);
      const media = d.createElement('div');
      media.className = 'media';
      const caption = d.createElement('div');
      caption.className = 'caption';
      const text = d.createElement('span');
      caption.append(text);
      media.append(caption);
      const nav = d.createElement('nav');
      nav.setAttribute('aria-label','Controles de reprodução');

      nav.className = 'controls';
      const toolbar = d.createElement('div');
      toolbar.className = 'controls-inner';
      nav.append(toolbar);
      const iconNodes = {
        play: [['path',{d:'M8 5.5v13l11-6.5z',fill:'currentColor',stroke:'none'}]],
        pause: [['path',{d:'M9 5v14m6-14v14','stroke-width':'3'}]],
        back: [['path',{d:'M5 11a7 7 0 1 1 2 6M5 5v6h6'}],['text',{x:'13',y:'16',fill:'currentColor',stroke:'none','font-size':'8','text-anchor':'middle'},'5']],
        forward: [['path',{d:'M19 11a7 7 0 1 0-2 6m2-12v6h-6'}],['text',{x:'11',y:'16',fill:'currentColor',stroke:'none','font-size':'8','text-anchor':'middle'},'5']],
        cc: [['rect',{x:'2.5',y:'5',width:'19',height:'14',rx:'3'}],['path',{d:'M10 10a2.4 2.4 0 1 0 0 4m7-4a2.4 2.4 0 1 0 0 4'}]],
        size: [['path',{d:'M3 18 7 8l4 10M5 15h4m3 3 5-13 5 13m-8.5-4h7'}]],
        expand: [['path',{d:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6'}]],
        ratio: [['rect',{x:'3',y:'5',width:'18',height:'14',rx:'1.5'}],['path',{d:'m8 15 8-6m-5 0h5v5'}]],
        grip: [['path',{d:'m4 20 16-16m-9 16 9-9m-2 9 2-2'}]],
        collapse: [['path',{d:'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6'}]],
        camera: [['path',{d:'M3 7h4l2-3h6l2 3h4v13H3z'}],['circle',{cx:'12',cy:'13',r:'3.2'}]],
        chat: [['path',{d:'M20 5H4v12h5l4 3v-3h7zM8 9h8m-8 4h5'}]],
        group: [['circle',{cx:'9',cy:'8',r:'3'}],['path',{d:'M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 5a3 3 0 0 1 0 6m3 3a4 4 0 0 1 3 4v2'}]],
        volume: [['path',{d:'M3 9v6h4l5 4V5L7 9zm13 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10'}]],
        mute: [['path',{d:'M3 9v6h4l5 4V5L7 9zm13 1 5 5m0-5-5 5'}]],
        exit: [['path',{d:'M13 5h6v14h-6m-5-3-4-4 4-4m-4 4h11'}]]
      };
      function renderIcon(el, name) {
        if (el.dataset.icon === name) return;
        const ns = 'http://www.w3.org/2000/svg';
        const svg = d.createElementNS(ns,'svg');
        const options = {viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'};
        for (const [key,value] of Object.entries(options)) svg.setAttribute(key,value);
        for (const [tag,attrs,label] of iconNodes[name]) {
          const node = d.createElementNS(ns,tag);
          for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
          if (label) node.textContent = label;
          svg.append(node);
        }
        el.replaceChildren(svg);
        el.dataset.icon = name;
      }
      function labelButton(el, label) {
        el.title = label;
        el.setAttribute('aria-label',label);
      }
      function button(icon, title, click) {
        const el = d.createElement('button');
        el.type = 'button';
        labelButton(el,title);
        renderIcon(el,icon);
        el.addEventListener('click',click);
        toolbar.append(el);
        return el;
      }
      const toggle = () => {const action=video.paused?'play':'pause';if(globalThis.LegendaPiPParty?.requestPlayback?.(action))return;if(globalThis.LegendaPiPParty?.isGuest())return;if(video.paused)video.play().catch(recover);else video.pause();};
      function onVideoSurfaceClick(e) {
        if (e.target !== video || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        // The moved video may still have the streaming site's own click handlers.
        e.preventDefault();
        e.stopPropagation();
        toggle();
      }
      media.addEventListener('click',onVideoSurfaceClick,true);
      const play = button(previousPaused ? 'play' : 'pause', previousPaused ? 'Reproduzir' : 'Pausar',toggle);
      play.className = 'primary';
      function applySeek(time){if(!globalThis.LegendaPiPParty?.requestPlayback?.('seek',time))video.currentTime=time;}function seek(delta) {
        if(canScrub()&&Number.isFinite(video.duration))applySeek(Math.max(0,Math.min(video.duration,video.currentTime+delta)));
      }
      button('back','Voltar 5 segundos',()=>seek(-5));
      button('forward','Avançar 5 segundos',()=>seek(5));
      let cc = cachedPrefs.cc??true, large = cachedPrefs.large??false, cinema = false;
      const ccButton = button('cc','Mostrar legendas na janela',() => {
        cc = !cc;
        ccButton.setAttribute('aria-pressed',String(cc));persist({cc});
        refresh();
      });
      ccButton.dataset.toggle = 'cc';
      ccButton.setAttribute('aria-pressed',String(cc));
      const size = button('size','Usar legenda maior',()=>{
        large = !large;
        paintCaption?.();
        size.setAttribute('aria-pressed',String(large));persist({large});
      });
      size.setAttribute('aria-pressed',String(large));paintCaption=()=>captionStyle.apply(caption,appearance,large);paintCaption();
      const volumeButton = button('volume','Ajustar volume',()=>toggleVolume(volumePanel.hidden));
      volumeButton.setAttribute('aria-expanded','false');
      const volumePanel = d.createElement('div');
      volumePanel.className = 'volume-panel';
      volumePanel.hidden = true;
      const volumeMute = d.createElement('button');
      volumeMute.type = 'button';
      const volumeRange = d.createElement('input');
      volumeRange.type = 'range';
      volumeRange.min = '0';
      volumeRange.max = '100';
      volumeRange.step = '1';
      volumeRange.setAttribute('aria-label','Volume do vídeo');
      const percent = d.createElement('output');
      volumeMute.addEventListener('click',()=>{ video.muted = !video.muted; syncVolume(); });
      volumeRange.addEventListener('input',()=>setVolume(Number(volumeRange.value)/100));
      volumePanel.append(volumeMute,volumeRange,percent);
      const boostRow=d.createElement('label');
      boostRow.className='arcane-boost';
      boostRow.textContent='Reforço';
      const boostRange=d.createElement('input');
      boostRange.type='range';boostRange.min='100';boostRange.max='200';boostRange.step='5';boostRange.value='100';
      boostRange.setAttribute('aria-label','Reforço de áudio');
      const boostValue=d.createElement('output');boostValue.value='100%';
      boostRow.append(boostRange,boostValue);
      volumePanel.append(boostRow);
      let boostRequest=0;
      boostRange.addEventListener('input',async()=>{
        const sequence=++boostRequest;
        const requested=Number(boostRange.value);
        boostValue.value=requested+'%';
        const ok=await audioBoost.set(requested/100);
        if(stopped||sequence!==boostRequest)return;
        if(!ok){boostRange.value='100';boostValue.value='100%';showFeedback('Reforço indisponível neste vídeo.');}
      });

      nav.append(volumePanel);
      function syncVolume(){
        const quiet = video.muted || video.volume === 0;
        volumeRange.value = String(video.muted ? 0 : Math.round(video.volume*100));
        percent.value = volumeRange.value+'%';
        renderIcon(volumeButton,quiet?'mute':'volume');
        renderIcon(volumeMute,quiet?'mute':'volume');
        labelButton(volumeButton,'Ajustar volume: '+percent.value);
        labelButton(volumeMute,video.muted?'Reativar som':'Silenciar');
      }
      function setVolume(value){
        video.volume = Math.max(0,Math.min(1,value));
        video.muted = false;
        syncVolume();
      }
      function toggleVolume(open){
        volumePanel.hidden = !open;
        volumeButton.setAttribute('aria-expanded',String(open));
        if(open){boostRange.disabled=!audioBoost.eligible();boostRow.title=boostRange.disabled?'Este vídeo não permite reforço de áudio.':'Comece baixo e aumente aos poucos.';volumeRange.focus({preventScroll:true});}
      }
      if(Number.isFinite(cachedPrefs.volume))video.volume=cachedPrefs.volume;volumeChanged = ()=>{syncVolume();persist({volume:video.volume});};
      video.addEventListener('volumechange',volumeChanged);
      d.addEventListener('pointerdown',e=>{
        if(!volumePanel.contains(e.target)&&!volumeButton.contains(e.target))toggleVolume(false);
      });
      syncVolume();
      const photo = button('camera','Salvar print do vídeo (P)',saveFrame);
      const feedback = d.createElement('div');
      feedback.className = 'shot-feedback';
      feedback.setAttribute('role','status');
      feedback.hidden = true;
      d.body.append(feedback);
      let feedbackTimer;
      function showFeedback(message) {
        popup.clearTimeout(feedbackTimer);
        feedback.textContent = message;
        feedback.hidden = false;
        feedbackTimer = popup.setTimeout(() => { feedback.hidden = true; },2700);
      }
      function saveFrame() {
        photo.disabled = true;
        const snapshot = globalThis.LegendaPiPSnapshot;
        const position = video.currentTime;
        try {
          const encoding = snapshot.take(d,video,!caption.hidden && cc ? text.textContent : '',{large});
          encoding.then(blob => {
            if (popup.closed) return;
            const url = popup.URL.createObjectURL(blob);
            const link = d.createElement('a');
            link.href = url;
            link.download = snapshot.filename(position);
            d.body.append(link);
            link.click();
            link.remove();
            window.setTimeout(() => popup.URL.revokeObjectURL(url),10000);
            showFeedback('PNG enviado para downloads.');
          }).catch(err => {
            if (!popup.closed) showFeedback(err.code ? err.message : 'Não foi possível salvar o PNG.');
          }).finally(() => { photo.disabled = false; });
        } catch(err) {
          photo.disabled = false;
          showFeedback(err.code ? err.message : 'Não foi possível salvar o PNG.');
        }
      }
      const cinemaButton = button('expand','Modo cinema (F)',toggleCinema);
      cinemaButton.setAttribute('aria-pressed','false');
      button('exit','Devolver vídeo à aba',() => popup.close());
      const ratioButton = button('ratio','',()=>{
        proportional = !proportional;
        persist({proportional});
        syncRatio();
        if (proportional) resizeProportionally(popup.innerWidth);
      });
      const grip = button('grip','Redimensionar proporcionalmente: arraste ou clique (Shift reduz)',e=>{
        if (e.detail > 0 && gripDragged) return;
        resizeProportionally(popup.innerWidth + (e.shiftKey ? -64 : 64));
      });
      grip.className = 'ratio-grip';
      nav.append(grip);
      function syncRatio(){
        ratioButton.setAttribute('aria-pressed',String(proportional));
        labelButton(ratioButton,proportional ? 'Proporção travada no controle de tamanho' : 'Ativar tamanho proporcional');
        grip.hidden = !proportional;
      }
      function resizeProportionally(width) {
        if (!proportional || popup.closed) return;
        const next = proportionalSize(width,popup.screen);
        try {
          popup.resizeTo(next.width + Math.max(0,popup.outerWidth-popup.innerWidth),
            next.height + Math.max(0,popup.outerHeight-popup.innerHeight));
        } catch {
          showFeedback('O navegador não permitiu redimensionar a janela.');
        }
      }
      let gripStart = null, gripDragged = false;
      grip.addEventListener('pointerdown',e=>{
        if (e.button!==0) return;
        gripDragged = false;
        gripStart = {id:e.pointerId,x:e.screenX,y:e.screenY,width:popup.innerWidth};
        grip.setPointerCapture(e.pointerId);
      });
      grip.addEventListener('pointerup',e=>{
        if (gripStart?.id!==e.pointerId) return;
        const dx=e.screenX-gripStart.x, dy=e.screenY-gripStart.y;
        const delta=Math.abs(dx)>=Math.abs(dy*videoRatio()) ? dx : dy*videoRatio();
        gripDragged=Math.abs(delta)>4;
        const width=gripStart.width+delta;
        gripStart=null;
        if (gripDragged) resizeProportionally(width);
      });
      grip.addEventListener('pointercancel',()=>{gripStart=null;});
      grip.addEventListener('lostpointercapture',()=>{gripStart=null;});
      syncRatio();
      let hideTimer = null, overControls = false, keyboardMode = false, draggingControls = false;
      function setBars(shown) {
        d.body.dataset.bars = shown ? 'visible' : 'hidden';
        nav.toggleAttribute('inert',!shown);
        if (!shown) toggleVolume(false);
      }
      function cancelHide() {
        if (hideTimer !== null) popup.clearTimeout(hideTimer);
        hideTimer = null;
      }
      function isUsingControls() {
        return overControls || draggingControls || (keyboardMode && nav.contains(d.activeElement));
      }
      function revealBars() {
        cancelHide();
        setBars(true);
        if (video.paused || isUsingControls()) return;
        hideTimer = popup.setTimeout(() => {
          hideTimer = null;
          if (!video.paused && !isUsingControls()) setBars(false);
        },1100);
      }
      function handlePointer(e) {
        keyboardMode = false;
        overControls = !!e.target?.closest?.('.controls-inner,.timeline,.volume-panel,.ratio-grip');
        if (e.type === 'pointerdown' && overControls) draggingControls = true;
        if (overControls || draggingControls || e.type !== 'pointermove' ||
            (d.body.dataset.bars === 'hidden' && e.clientY >= popup.innerHeight - nav.offsetHeight)) {
          revealBars();
        } else if (d.body.dataset.bars !== 'hidden' && hideTimer === null) {
          revealBars();
        }
      }
      function leavePlayer(force = false) {
        if (draggingControls && !force) return;
        overControls = draggingControls = keyboardMode = false;
        cancelHide();
        setBars(false);
      }
      function toggleCinema() {
        cinema = !cinema;
        cinemaButton.setAttribute('aria-pressed',String(cinema));
        labelButton(cinemaButton,cinema ? 'Sair do modo cinema (F)' : 'Modo cinema (F)');
        renderIcon(cinemaButton,cinema ? 'collapse' : 'expand');
        if (cinema) {
          cancelHide();
          if (nav.contains(d.activeElement)) d.activeElement.blur();
          setBars(false);
        } else revealBars();
      }
      function syncPlayback() {
        const label = video.paused ? 'Reproduzir' : 'Pausar';
        renderIcon(play,video.paused ? 'play' : 'pause');
        labelButton(play,label);
        revealBars();
      }
      playbackChanged = syncPlayback;
      video.addEventListener('play',playbackChanged);
      video.addEventListener('pause',playbackChanged);
      d.addEventListener('pointermove',handlePointer,{passive:true});
      d.addEventListener('pointerdown',handlePointer,{passive:true});
      d.documentElement.addEventListener('pointerenter',handlePointer,{passive:true});
      d.documentElement.addEventListener('pointerleave',()=>leavePlayer(),{passive:true});
      popup.addEventListener('blur',()=>leavePlayer(true));
      for (const type of ['pointerup','pointercancel']) {
        popup.addEventListener(type,e=>{
          if (!draggingControls) return;
          draggingControls = false;
          if (e.clientX < 0 || e.clientY < 0 || e.clientX >= popup.innerWidth || e.clientY >= popup.innerHeight) {
            leavePlayer();
          } else {
            overControls = !!d.elementFromPoint(e.clientX,e.clientY)?.closest?.('.controls-inner,.timeline,.volume-panel,.ratio-grip');
            revealBars();
          }
        },{passive:true});
      }
      nav.addEventListener('focusout',() => {
        if (keyboardMode) popup.queueMicrotask(()=>{ if (keyboardMode) revealBars(); });
      });
      popup.addEventListener('pagehide',cancelHide,{once:true});
      const timeline = d.createElement('div');
      timeline.className = 'timeline';
      const playedTime = d.createElement('span');
      const durationTime = d.createElement('span');
      const scrub = d.createElement('input');
      scrub.type = 'range';
      scrub.min = '0';
      scrub.max = '0';
      scrub.step = '0.1';
      scrub.disabled = true;
      scrub.setAttribute('aria-label','Posição no vídeo');
      timeline.append(playedTime,scrub,durationTime);
      nav.append(timeline);
      let previewing = false;
      let offset = 0;
      function formatTime(seconds) {
        const total = Number.isFinite(seconds) ? Math.max(0,Math.floor(seconds)) : 0;
        const s = String(total%60).padStart(2,'0');
        const mins = Math.floor(total/60);
        return mins < 60 ? mins+':'+s : Math.floor(mins/60)+':'+String(mins%60).padStart(2,'0')+':'+s;
      }
      function seekRange() {
        if (Number.isFinite(video.duration) && video.duration > 0) return [0,video.duration];
        const ranges = video.seekable;
        if (ranges?.length) {
          const start = ranges.start(ranges.length-1), end = ranges.end(ranges.length-1);
          if (Number.isFinite(start) && Number.isFinite(end) && end > start) return [start,end];
        }
        return null;
      }
      function canScrub() { return globalThis.LegendaPiPParty?.canControl?.('seek')??!globalThis.LegendaPiPParty?.isGuest(); }
      function refreshTimeline() {
        const range = seekRange();
        const allowed = !!range && canScrub();
        scrub.disabled = !allowed;
        scrub.title = allowed ? 'Clique ou arraste para navegar' : range ? 'O anfitrião controla a posição' : 'Navegação indisponível neste vídeo';
        if (!allowed) previewing = false;
        offset = range ? range[0] : 0;
        const length = range ? range[1]-offset : 0;
        scrub.max = String(length);
        if (!previewing) scrub.value = String(Math.min(length,Math.max(0,video.currentTime-offset)));
        const pos = Number(scrub.value);
        playedTime.textContent = formatTime(range ? pos : video.currentTime);
        durationTime.textContent = !range ? '—' : Number.isFinite(video.duration) ? formatTime(length) : 'AO VIVO';
        scrub.style.setProperty('--played',(length>0?100*pos/length:0)+'%');
        scrub.setAttribute('aria-valuetext',playedTime.textContent+' / '+durationTime.textContent);
      }
      scrub.addEventListener('input',()=>{ previewing = true; refreshTimeline(); });
      scrub.addEventListener('change',()=>{
        const range = seekRange();
        if(range&&canScrub())applySeek(Math.max(range[0],Math.min(range[1],offset+Number(scrub.value))));
        previewing = false;
        refreshTimeline();
      });
      scrub.addEventListener('pointercancel',()=>{ previewing = false; refreshTimeline(); });
      scrub.addEventListener('blur',()=>{ previewing = false; refreshTimeline(); });
      let lastText = null;
      function refresh() {
        if (stopped) return;
        const primary=cc?(api.collectDom(document,selectors,window)||api.collectNative(video)):'';const next=cc?(tools?.track(primary)??primary):'';
        if (next !== lastText) {
          text.textContent = next;
          caption.hidden = !next;
          lastText = next;
        }
      }

      d.addEventListener('keydown', e => {
        keyboardMode = true;
        if (e.key === 'Tab') revealBars();
        if (chatShortcut(e)&&quickChat?.toggle()){e.preventDefault();return;}
        if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
        const key = e.key.toLowerCase();
        if (key === 'escape' && !volumePanel.hidden) { e.preventDefault(); toggleVolume(false); volumeButton.focus(); return; }
        if (key === 'm' && e.target !== volumeRange) { e.preventDefault(); video.muted = !video.muted; syncVolume(); return; }
        if ((e.target === volumeRange || e.target === boostRange || e.target === scrub) && key !== 'escape') return;
        if (key === 'arrowup' || key === 'arrowdown') { e.preventDefault(); setVolume(video.volume+(key === 'arrowup' ? 0.05 : -0.05)); }
        if (key === 'p') { e.preventDefault(); saveFrame(); return; }
        if (key === 'f') { e.preventDefault(); toggleCinema(); return; }
        if (key === 'escape' && cinema) { e.preventDefault(); toggleCinema(); return; }
        revealBars();
        if (e.target?.closest?.('button')) return;
        if (e.code === 'Space') { e.preventDefault(); toggle(); }
        if (key === 'arrowleft') { e.preventDefault(); seek(-5); }
        if (key === 'arrowright') { e.preventDefault(); seek(5); }
        if (key === 'c') ccButton.click();
      });
      const party=globalThis.LegendaPiPParty;
      tools=extras.create({doc:d, video, service, mediaKey:()=>party.mediaKey(location),canSeek:()=>party.canControl('seek'),onSeek:time=>party.requestPlayback('seek',time),onShare:party.shareMarker});
      for(const marker of party.markers())tools.addShared(marker);
      stopMarkers=party.watchMarkers(marker=>tools?.addShared(marker));
      saveGeometry=()=>{if(!popup.closed&&popup.innerWidth>0&&popup.innerHeight>0)persist({width:popup.innerWidth,height:popup.innerHeight});};
      popup.addEventListener('resize',saveGeometry);
      const chatButton=button('chat','Chat rápido (T)',()=>{});
      quickChat=globalThis.LegendaPiPDrawer.quickChat(d,chatButton,party);
      quickChat.host.style.cssText='position:absolute;top:8px;right:8px;z-index:6;width:min(300px,calc(100vw - 16px))';
      const partyButton = button('group','Abrir painel Arcane Session',()=>{});
      d.body.append(media,nav,party.mount(d,()=>video,partyButton,{
        play:toggle,cc:()=>ccButton.click(),photo:saveFrame,cinema:toggleCinema,volume:()=>toggleVolume(true),study:tools.element,captionStyle:captionStyle.panel(d,appearance,updateAppearance)
      }));
      d.body.append(quickChat.host);
      const measureControls=()=>d.body.style.setProperty('--arcane-controls-height',Math.ceil(nav.getBoundingClientRect().height)+'px');
      measureControls();
      if(popup.ResizeObserver){
        layoutObserver=new popup.ResizeObserver(measureControls);
        layoutObserver.observe(nav);
      }
      video.before(slot);
      video.style.setProperty('width','100%','important');
      video.style.setProperty('height','100%','important');
      video.style.setProperty('object-fit','contain','important');
      video.style.setProperty('display','block','important');
      video.style.setProperty('position','static','important');
      video.style.setProperty('transform','none','important');
      moved = true;
      media.prepend(video);
      video.addEventListener('error',recover);
      if (!previousPaused) video.play().catch(recover);
      refresh();
      refreshTimeline();
      timer = popup.setInterval(() => {
        refreshTimeline();
        if ((initialSource && video.currentSrc && video.currentSrc !== initialSource) || !slot.isConnected || !video.isConnected) {
          popup.close(); return;
        }

        refresh();
      }, 200);
      revealBars();
      setVisible(false);
    } catch (err) {
      if (!popup && err?.name === 'NotSupportedError' && !video.disablePictureInPicture) {
        openInTab();
        return;
      }
      restore();
      popup?.close();
      setVisible(true);
      notify(pipDiagnosis(video,err));
      console.warn('[Arcane Session] Falha de PiP:',err?.name??'Error');
    } finally { opening = false; }
  });
})();
