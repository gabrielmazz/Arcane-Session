(() => {
  'use strict';

  const states = new WeakMap();
  const clamp = value => typeof value === 'number' && Number.isFinite(value) ? Math.min(2, Math.max(1, value)) : 1;
  function eligible(video, env) {
    const Context = env.AudioContext || env.webkitAudioContext;
    if (!Context || !video?.captureStream || video.mediaKeys || video.readyState < 2 || video.srcObject) return false;
    try {
      const source = new URL(video.currentSrc);
      const origin = env.location.origin;
      return origin !== 'null' && (source.protocol === 'blob:'
        ? source.origin === origin
        : /^https?:$/.test(source.protocol) &&
          (source.origin === origin || ['anonymous', 'use-credentials'].includes(video.crossOrigin)));
    } catch {
      return false;
    }
  }

  function create(video, env = globalThis) {
    const compatible = () => eligible(video, env);
    let ownedGraph = null;

    function reset() {
      const graph = ownedGraph;
      ownedGraph = null;
      if (!graph || states.get(video) !== graph) return;
      states.delete(video);
      for (const [target, event, callback] of graph.listeners) target.removeEventListener(event, callback);
      for (const node of graph.nodes) node.disconnect();
      for (const track of graph.stream?.getTracks() ?? []) track.stop();
      graph.context?.close()?.catch(() => {});
    }

    async function set(multiplier) {
      const factor = clamp(multiplier);
      if (factor === 1) { reset(); return true; }
      if (!compatible()) { reset(); return false; }
      let graph = ownedGraph;
      if (graph && states.get(video) === graph) {
        graph.factor = factor;
        graph.update();
      } else {
        if (states.has(video)) return false;
        graph = { factor, listeners: [], nodes: [] };
        states.set(video, graph);
        ownedGraph = graph;
        try {
          // Use an independent captured audio track so normal playback is never rerouted.
          graph.stream = video.captureStream();
          for (const track of graph.stream.getVideoTracks()) track.stop();
          const track = graph.stream.getAudioTracks().find(candidate => candidate.readyState === 'live' && !candidate.muted);
          if (!track) { reset(); return false; }
          const Context = env.AudioContext || env.webkitAudioContext;
          const context = graph.context = new Context();
          const source = context.createMediaStreamSource(new env.MediaStream([track]));
          graph.nodes.push(source);
          const gain = context.createGain();
          graph.nodes.push(gain);
          gain.gain.value = 0;
          const limiter = context.createDynamicsCompressor();
          graph.nodes.push(limiter);
          limiter.threshold.value = -6;
          limiter.ratio.value = 12;
          limiter.attack.value = 0.004;
          limiter.release.value = 0.12;
          source.connect(gain).connect(limiter).connect(context.destination);

          const listen = (target, event, callback) => {
            target.addEventListener(event, callback);
            graph.listeners.push([target, event, callback]);
          };
          graph.update = () => {
            if (!compatible()) { reset(); return; }
            const base = video.paused || video.muted || track.muted ? 0 : video.volume;
            const extra = base * (graph.factor - 1);
            const now = context.currentTime;
            gain.gain.cancelScheduledValues(now);
            gain.gain.setTargetAtTime(extra, now, 0.018);
          };
          for (const event of ['volumechange', 'playing', 'pause']) listen(video, event, graph.update);
          for (const event of ['loadstart', 'emptied', 'encrypted']) listen(video, event, reset);
          listen(track, 'ended', reset);
          listen(track, 'mute', graph.update);
          listen(track, 'unmute', graph.update);
          graph.update();
        } catch {
          reset();
          return false;
        }
      }
      if (ownedGraph !== graph) return false;
      try {
        if (graph.context.state !== 'running') await graph.context.resume();
        if (graph.context.state === 'running' && ownedGraph === graph) return true;
      } catch {
        // Autoplay policies or an unavailable output must leave native playback unchanged.
      }
      if (ownedGraph === graph) reset();
      return false;
    }

    return {eligible:compatible, set, reset};
  }

  const api = { create, eligible, clamp };
  globalThis.ArcaneAudioBoost = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

