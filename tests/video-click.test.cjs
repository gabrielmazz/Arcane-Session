const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../extension/player.js'), 'utf8');
function setup(isGuest = false) {
  let listener;
  const media = {addEventListener(name, fn, capture) {
    assert.equal(name, 'click'); assert.equal(capture, true); listener = fn;
  }};
  const video = {
    paused: true,
    play(){ this.paused=false; return Promise.resolve(); },
    pause(){ this.paused=true; }
  };
  const ctx = vm.createContext({media,video,recover:assert.fail,LegendaPiPParty:{isGuest:()=>isGuest}});
  const from = source.indexOf('      const toggle =');
  const to = source.indexOf('      const play = button', from);
  vm.runInContext(source.slice(from,to),ctx);
  return {video, click(extra = {}) {
    const flags = {prevented:false, stopped:false};
    listener({target:video,button:0,preventDefault(){flags.prevented=true},stopPropagation(){flags.stopped=true}, ...extra});
    return flags;
  }};
}
test('primary click on video toggles play and pause and suppresses site handlers',()=>{
  const {video,click} = setup();
  assert.deepEqual(click(),{prevented:true,stopped:true});
  assert.equal(video.paused,false);
  click(); assert.equal(video.paused,true);
});
test('buttons, modified clicks and hosted room guests do not change playback',()=>{
  const host = setup();
  for (const extra of [{target:{}},{button:2},{ctrlKey:true}]) {
    assert.deepEqual(host.click(extra),{prevented:false,stopped:false});
    assert.equal(host.video.paused,true);
  }
  const guest = setup(true);
  assert.deepEqual(guest.click(),{prevented:true,stopped:true});
  assert.equal(guest.video.paused,true);
});
