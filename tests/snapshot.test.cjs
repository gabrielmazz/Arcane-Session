const {test} = require('node:test');
const assert = require('node:assert/strict');
const api = require('../extension/snapshot.js');
function mock(options={}) {
 const calls = [];
 const context = {
   drawImage(...args){calls.push(['frame',...args]);},
   fillRect(...args){calls.push(['backdrop',...args]);},
   fillText(...args){calls.push(['text',...args]);},
   measureText(str){return {width:10*str.length};}
 };
 const canvas={getContext:()=>context,toBlob(cb,type){
   calls.push(['encode',type]);
   if (options.tainted) throw Object.assign(new Error(),{name:'SecurityError'});
   queueMicrotask(()=>cb({type}));
 }};
 const doc = {createElement:()=>canvas};
 const video = {videoWidth:1920,videoHeight:1080,readyState:4,mediaKeys:null,paused:!!options.paused};
 return {calls,canvas,doc,video};
}
for (const paused of [false,true]) {
 test('quadro e legenda são desenhados no clique; paused='+paused,async()=>{
   const m=mock({paused});
   const pending=api.take(m.doc,m.video,'Primeira linha\nSegunda linha');
   assert.deepEqual(m.calls.map(x=>x[0]),['frame','backdrop','text','backdrop','text','encode']);
   assert.deepEqual(m.calls[0].slice(2),[0,0,1920,1080]);
   assert.equal((await pending).type,'image/png');
 });
}
test('sem legenda visível não desenha texto',async()=>{
 const m=mock();await api.take(m.doc,m.video,'');
 assert.deepEqual(m.calls.map(x=>x[0]),['frame','encode']);
});
test('não tenta capturar vídeo protegido por MediaKeys',()=>{
 const m=mock();m.video.mediaKeys={};
 assert.throws(()=>api.take(m.doc,m.video,''),{code:'protected'});
 assert.deepEqual(m.calls,[]);
});
test('bloqueio do navegador não gera PNG',async()=>{
 const m=mock({tainted:true});
 await assert.rejects(api.take(m.doc,m.video,''),{code:'protected'});
});
test('quadros indisponíveis e nome com posição do vídeo',()=>{
 const m=mock();m.video.readyState=1;
 assert.throws(()=>api.take(m.doc,m.video,''),{code:'unavailable'});
 assert.equal(api.filename(3723.456),'LegendaPiP-01-02-03-456.png');
});