(() => {
  'use strict';
  const services = {
    youtube: ['.ytp-caption-segment', '.ytp-caption-window-container'],
    prime: ['.atvwebplayersdk-captions-text', '[class*="captions-text"]', '.atvwebplayersdk-captions-overlay'],
    netflix: ['.player-timedtext-text-container', '.player-timedtext'],
    hbo: ['[data-testid="subtitle-container"]', '.shaka-text-container', '.vjs-text-track-display'],
    disney: ['.dss-subtitle-renderer-cue', '.dss-subtitle-renderer', '.shaka-text-container'],
    crunchyroll: ['[data-testid="subtitle-container"]', '.vjs-text-track-display .vjs-text-track-cue', '.shaka-text-container', '[class*="subtitle-container"]', '[class*="subtitle-overlay"]']
  };
  function serviceFor(host) {
    const domain = name => host === name || host.endsWith('.' + name);
    if (domain('youtube.com')) return 'youtube';
    if (domain('primevideo.com') || domain('amazon.com') || domain('amazon.com.br')) return 'prime';
    if (domain('crunchyroll.com')) return 'crunchyroll';
    if (domain('netflix.com')) return 'netflix';
    if (domain('hbomax.com') || domain('max.com')) return 'hbo';
    if (domain('disneyplus.com')) return 'disney';
    return 'generic';
  }
  function clean(value) {
    return String(value ?? '').replace(/\r/g, '').split('\n')
      .map(line => line.replace(/[^\S\n]+/g, ' ').trim()).filter(Boolean).join('\n');
  }
  function collectNative(video) {
    return [...(video.textTracks ?? [])].filter(t => t.mode === 'showing' && /^(subtitles|captions)$/.test(t.kind))
      .map(t => [...(t.activeCues ?? [])].map(cue => clean(cue.getCueAsHTML?.().textContent ?? cue.text)).filter(Boolean).join('\n')).filter(Boolean).join('\n');
  }
  function shown(el, view) {
    if (!el.getClientRects().length) return false;
    for (let n = el; n; n = n.parentElement) {
      const css = view.getComputedStyle(n);
      if (n.hidden || css.display === 'none' || css.visibility === 'hidden' || css.opacity === '0') return false;
    }
    return true;
  }
  function collectDom(doc, selectors, view) {
    for (const selector of selectors) {
      const nodes = [...doc.querySelectorAll(selector)].filter(n => shown(n, view));
      const leaves = nodes.filter(n => !nodes.some(m => m !== n && n.contains(m)));
      const lines = leaves.map(n => clean(n.innerText ?? n.textContent)).filter(Boolean);
      if (lines.length) return [...new Set(lines)].join('\n');
    }
    return '';
  }
  const api = { serviceFor, clean, collectNative, collectDom, services };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.LegendaPiPCaptions = api;
})();
