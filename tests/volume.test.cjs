const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../extension/player.js'),'utf8');
test('volume do miniplayer limita faixa e desenha estado local',()=>{
 const video={volume:.35,muted:true};
 const volumeRange={value:''},percent={value:''};
 const icons={};
 const ctx=vm.createContext({video,volumeRange,percent,volumeButton:'main',volumeMute:'mini',renderIcon:(k,v)=>icons[k]=v,labelButton(){}});
 const start=src.indexOf('      function syncVolume(){');
 const end=src.indexOf('      function toggleVolume(open)',start);
 vm.runInContext(src.slice(start,end),ctx);
 ctx.syncVolume();assert.equal(volumeRange.value,'0');assert.equal(icons.main,'mute');
 ctx.setVolume(1.4);assert.equal(video.volume,1);assert.equal(video.muted,false);assert.equal(percent.value,'100%');assert.equal(icons.main,'volume');
 ctx.setVolume(-.2);assert.equal(video.volume,0);assert.equal(icons.main,'mute');
});