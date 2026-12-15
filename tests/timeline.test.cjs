const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../extension/player.js'),'utf8');
test('timeline formata tempos longos e busca intervalos VOD e DVR',()=>{
 const video={duration:7200};
 const ctx=vm.createContext({video});
 vm.runInContext(src.slice(src.indexOf('      function formatTime(seconds)'),src.indexOf('      function canScrub()')),ctx);
 assert.equal(ctx.formatTime(62.7),'1:02');
 assert.equal(ctx.formatTime(3661),'1:01:01');
 assert.deepEqual(Array.from(ctx.seekRange()),[0,7200]);
 video.duration=Infinity;video.seekable={length:2,start:i=>i===1?20:1,end:i=>i===1?80:10};
 assert.deepEqual(Array.from(ctx.seekRange()),[20,80]);
 delete video.seekable;
 assert.equal(ctx.seekRange(),null);
});