(() => {
  'use strict';
  const messages = {
    protected: 'Este vídeo não permite salvar um print.',
    unavailable: 'Ainda não há um quadro pronto para capturar.',
    failed: 'Não foi possível salvar o PNG.'
  };
  function fail(code) {
    const err = new Error(messages[code]);
    err.code = code;
    return err;
  }
  function wrap(text, ctx, maxWidth) {
    return text.split(/\r?\n/).flatMap(paragraph => {
      const lines = [];
      let line = '';
      for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
        const next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > maxWidth) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      if (line) lines.push(line);
      return lines;
    });
  }
  function compose(doc, video, caption, options = {}) {
    if (video.mediaKeys) throw fail('protected');
    if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) throw fail('unavailable');
    const canvas = doc.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw fail('failed');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    if (caption) {
      const font = options.large ? Math.round(canvas.height * .066) : Math.round(canvas.height * .05);
      const padding = font * .3;
      const width = canvas.width * .88;
      ctx.font = '600 ' + font + 'px system-ui,sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      const lines = wrap(caption, ctx, width - 2 * padding);
      const lineHeight = font * 1.25;
      const start = canvas.height * .93 - lines.length * lineHeight;
      for (const [index,line] of lines.entries()) {
        const measured = Math.min(width,ctx.measureText(line).width + 2 * padding);
        const y = start + index * lineHeight;
        ctx.fillStyle = 'rgba(0,0,0,.78)';
        ctx.fillRect((canvas.width-measured)/2,y,measured,lineHeight);
        ctx.fillStyle = '#fff';
        ctx.fillText(line, canvas.width/2, y + lineHeight/2, width - 2 * padding);
      }
    }
    return canvas;
  }
  function take(doc, video, caption, options) {
    // Desenha de forma síncrona no clique; só a codificação do PNG é assíncrona.
    const canvas = compose(doc,video,caption,options);
    return new Promise((resolve,reject) => {
      try {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(fail('failed')),'image/png');
      } catch (err) {
        reject(err?.name === 'SecurityError' ? fail('protected') : fail('failed'));
      }
    });
  }
  function filename(seconds) {
    if (!Number.isFinite(seconds)) return 'LegendaPiP-print.png';
    const ms = Math.max(0,Math.round(seconds*1000));
    const parts = [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60];
    return 'LegendaPiP-' + parts.map(x=>String(x).padStart(2,'0')).join('-') + '-' + String(ms%1000).padStart(3,'0') + '.png';
  }
  const api = { take, filename };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.LegendaPiPSnapshot = api;
})();