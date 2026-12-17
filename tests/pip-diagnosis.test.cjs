const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../extension/player.js'),'utf8');
function video(overrides={}){
  return {paused:false,ended:false,readyState:4,videoWidth:1920,videoHeight:1080, currentSrc:'fixture.mp4',
    getBoundingClientRect:()=>({left:0,top:0,right:800,bottom:450}),style:{visibility:'visible',display:'block',opacity:'1'},...overrides};
}
function harness(videos,fullscreenElement=null){
  const start=source.indexOf('  function findVideo()');
  const stop=source.indexOf('  function notify(',start);
  assert.ok(start>=0 && stop>start);
  const ctx=vm.createContext({document:{querySelectorAll:()=>videos,fullscreenElement},window:{innerWidth:1200,innerHeight:800,getComputedStyle:node=>node.style}});
  vm.runInContext(source.slice(start,stop),ctx);
  return ctx;
}
test('a ready Disney+ video is chosen over a hidden preview or a larger not-ready placeholder',()=>{
  const main=video({paused:true});
  const hidden=video({style:{visibility:'hidden',display:'block',opacity:'1'}});
  const offscreen=video({getBoundingClientRect:()=>({left:900,top:900,right:2500,bottom:1700})});
  const placeholder=video({readyState:1,videoWidth:0,videoHeight:0,
    getBoundingClientRect:()=>({left:0,top:0,right:1200,bottom:800})});
  assert.equal(harness([hidden,offscreen,placeholder,main]).findVideo(),main);
});
test('an explicitly disabled main player is not swapped for a preview to bypass opt-out',()=>{
  const main=video({disablePictureInPicture:true});
  const preview=video({getBoundingClientRect:()=>({left:0,top:0,right:360,bottom:200})});
  const ctx=harness([preview,main]);
  assert.equal(ctx.findVideo(),main);
  assert.match(ctx.pipDiagnosis(main),/PiP: player/);
  assert.match(source,/if\(video\.disablePictureInPicture\)\{\s*notify\(pipDiagnosis\(video\)\);\s*return;/);
});
test('browser permission, policy and readiness have distinct messages',()=>{
  const ctx=harness([]);
  assert.match(ctx.pipDiagnosis(video(),{name:'NotAllowedError'}),/PiP: permissão/);
  assert.match(ctx.pipDiagnosis(video(),{name:'SecurityError'}),/PiP: restrito/);
  assert.match(ctx.pipDiagnosis(video(),{name:'InvalidStateError'}),/PiP: estado/);
  assert.match(ctx.pipDiagnosis(video(),undefined,'native'),/PiP: nativo/);
});