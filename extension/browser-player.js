(() => {
  'use strict';
  function canUseNative(doc, video) {
    return !video.disablePictureInPicture &&
      ((doc.pictureInPictureEnabled && typeof video.requestPictureInPicture === 'function') ||
       (typeof video.webkitSetPresentationMode === 'function' && video.webkitSupportsPresentationMode?.('picture-in-picture')));
  }
  async function openNative(doc, video) {
    if (!canUseNative(doc, video)) return false;
    if (doc.pictureInPictureEnabled && typeof video.requestPictureInPicture === 'function') {
      await video.requestPictureInPicture();
    } else {
      video.webkitSetPresentationMode('picture-in-picture');
    }
    return true;
  }
  function openInTab({doc, video, readCaption, paintCaption, toggle, onClose, cc = true}) {
    const win = doc.defaultView;
    const parent = video.parentNode;
    const marker = doc.createComment('Arcane Session: posição original');
    const originalStyle = video.getAttribute('style');
    const originalControls = video.getAttribute('controls');
    const originallyPlaying = !video.paused;
    const source = video.currentSrc;
    const previousFocus = doc.activeElement;
    const panel = doc.createElement('section');
    panel.style.cssText = 'all:initial;position:fixed;right:12px;bottom:55px;z-index:2147483647;width:min(460px,calc(100vw - 24px));display:block;box-shadow:0 10px 32px #0009';
    const shadow = panel.attachShadow({mode:'open'});
    const style = doc.createElement('style');
    style.textContent = `
      :host{color-scheme:dark;font:600 12px system-ui;color:#f4f3ed}
      header{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:5px 8px;background:#211e2a;color:#fff}
      header span{flex:1}button{font:inherit;color:inherit;background:#352e45;border:1px solid #a895c9;border-radius:3px;padding:3px 7px;cursor:pointer}
      button:focus-visible{outline:2px solid white}main{position:relative;background:#000}
      video::cue{color:transparent!important;background-color:transparent!important;text-shadow:none!important}
      #cc{position:absolute;bottom:8%;left:4%;right:4%;margin:0;text-align:center;pointer-events:none;white-space:pre-line;overflow-wrap:anywhere;line-height:1.25}
      #cc span{display:inline-block;background:var(--arcane-caption-bg,#000b);color:var(--arcane-caption-ink,#fff);padding:.08em .3em;border-radius:.16em}
    `;
    const header = doc.createElement('header');
    const title = doc.createElement('span');
    title.textContent = 'Arcane Session · Nesta aba';
    header.append(title);
    function button(label, action) {
      const item = doc.createElement('button');
      item.type = 'button';
      item.textContent = label;
      item.addEventListener('click', action);
      header.append(item);
      return item;
    }
    const play = button('Reproduzir', toggle);
    const captions = button('CC', () => {
      cc = !cc;
      syncCaption();
    });
    captions.setAttribute('aria-label','Mostrar legendas');
    const exit = button('Fechar', close);
    const stage = doc.createElement('main');
    const caption = doc.createElement('p');
    caption.id = 'cc';
    const line = doc.createElement('span');
    caption.append(line);
    stage.append(caption);
    shadow.append(style, header, stage);
    paintCaption(caption);
    let closed = false, moved = false, interval = null;
    function syncCaption() {
      captions.setAttribute('aria-pressed', String(cc));
      const next = cc ? readCaption() : '';
      if (line.textContent !== next) line.textContent = next;
      caption.hidden = !next;
    }
    function syncPlayback() {
      play.textContent = video.paused ? 'Reproduzir' : 'Pausar';
    }
    function close() {
      if (closed) return;
      closed = true;
      win.clearInterval(interval);
      doc.removeEventListener('fullscreenchange', close);
      video.removeEventListener('play', syncPlayback);
      video.removeEventListener('pause', syncPlayback);
      video.removeEventListener('error', close);
      if (moved) {
        const resume = !video.paused;
        for (const [attribute,value] of [['style',originalStyle],['controls',originalControls]]) {
          if (value === null) video.removeAttribute(attribute);
          else video.setAttribute(attribute,value);
        }
        if (stage.contains(video)) {
          if (marker.isConnected) marker.replaceWith(video);
          else if (parent.isConnected) parent.append(video);
          else video.pause();
          if (resume && video.isConnected && !stage.contains(video)) video.play().catch(()=>{});
        } else marker.remove();
      } else marker.remove();
      panel.remove();
      if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
      onClose();
    }
    shadow.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
    });
    try {
      video.before(marker);
      doc.documentElement.append(panel);
      moved = true;
      video.removeAttribute('controls');
      for (const [name, value] of Object.entries({display:'block',position:'static',width:'100%',height:'auto','max-height':'65vh','object-fit':'contain',transform:'none',margin:'0'})) {
        video.style.setProperty(name,value,'important');
      }
      stage.prepend(video);
      video.addEventListener('error', close);
      video.addEventListener('play', syncPlayback);
      video.addEventListener('pause', syncPlayback);
      doc.addEventListener('fullscreenchange', close);
      syncPlayback();
      syncCaption();
      interval = win.setInterval(() => {
        if (!marker.isConnected || !panel.isConnected || !stage.contains(video) || (source && video.currentSrc && video.currentSrc !== source)) close();
        else syncCaption();
      }, 200);
      exit.focus({preventScroll:true});
      if (originallyPlaying && video.paused) video.play().catch(close);
      return {close};
    } catch (error) {
      close();
      throw error;
    }
  }
  globalThis.ArcaneBrowserPlayer = {canUseNative, openNative, openInTab};
})();
