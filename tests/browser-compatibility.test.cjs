const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
require('../extension/browser-player.js');
const modes=globalThis.ArcaneBrowserPlayer;

test('standard, prefixed and unavailable native PiP are detected without a user-agent lookup',async()=>{
  let calls=[];
  const doc={pictureInPictureEnabled:true};
  const video={requestPictureInPicture:async()=>calls.push('standard'),
    webkitSetPresentationMode:mode=>calls.push(mode),webkitSupportsPresentationMode:()=>true};
  assert.equal(await modes.openNative(doc,video),true);
  assert.equal(await modes.openNative({},video),true);
  assert.equal(await modes.openNative({},{}),false);
  assert.deepEqual(calls,['standard','picture-in-picture']);
});

test('a site opt-out suppresses both native PiP requests',async()=>{
  const fail=()=>assert.fail('native PiP must not be called');
  const video={disablePictureInPicture:true,requestPictureInPicture:fail,
    webkitSetPresentationMode:fail,webkitSupportsPresentationMode:fail};
  assert.equal(await modes.openNative({pictureInPictureEnabled:true},video),false);
});

test('Firefox build uses ordered background scripts without changing the Chromium manifest',()=>{
  const {buildFirefox}=require('../scripts/build-firefox.cjs');
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'arcane-firefox-'));
  const output=path.join(temp,'extension');
  try {
    buildFirefox(output);
    const manifest=JSON.parse(fs.readFileSync(path.join(output,'manifest.json'),'utf8'));
    const chromium=require('../extension/manifest.json');
    assert.deepEqual(manifest.background.scripts,['updates.js','party-worker.js']);
    assert.equal(chromium.background.service_worker,'party-worker.js');
    assert.equal(manifest.minimum_chrome_version,undefined);
    assert.deepEqual(manifest.permissions,chromium.permissions);
    for(const file of [...manifest.background.scripts,...manifest.content_scripts[0].js]) assert.ok(fs.existsSync(path.join(output,file)),file);
  } finally { fs.rmSync(temp,{recursive:true,force:true}); }
});
