const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../extension/player.js'),'utf8');
function harness() {
  const queue = new Map(); let seq = 0;
  const d = { body:{dataset:{}}, activeElement:null }; let volumeOpen = true;
  const video = {paused:false};
  const nav = {over:false,inert:false,matches(){return this.over},contains(){return false},toggleAttribute(_,flag){this.inert=flag}};
  const button = {attrs:{},setAttribute(k,v){this.attrs[k]=v}};
  const popup = {innerHeight:300,setTimeout(fn,ms){assert.equal(ms,1100);queue.set(++seq,fn);return seq;},clearTimeout(id){queue.delete(id);}};
  const ctx = vm.createContext({d,video,nav,popup,cinemaButton:button,labelButton(){},renderIcon(){},toggleVolume(open){volumeOpen=open}});
  const helpers=source.slice(source.indexOf('      let hideTimer = null,'), source.indexOf('      function syncPlayback()'));
  vm.runInContext('let cinema=false;\n'+helpers,ctx);
  return {d,video,nav,popup,button,queue,ctx,get volumeOpen(){return volumeOpen},fire(){const entry=[...queue][0];if(entry){queue.delete(entry[0]);entry[1]();}}};
}
test('controles somem após inatividade em reprodução e voltam ao interagir',()=>{
  const h=harness();
  h.ctx.revealBars();
  assert.equal(h.d.body.dataset.bars,'visible');
  h.fire();
  assert.equal(h.d.body.dataset.bars,'hidden');
  assert.equal(h.nav.inert,true);
  h.ctx.handlePointer({type:'pointerenter',target:{closest:()=>false}});
  assert.equal(h.nav.inert,false);
});
test('pausa ou mouse sobre os controles não arma ocultação',()=>{
  const h=harness();
  h.video.paused=true;
  h.ctx.revealBars();
  assert.equal(h.queue.size,0);
  h.video.paused=false;
  h.ctx.handlePointer({type:'pointermove',target:{closest:()=>true}});
  assert.equal(h.queue.size,0);
});
test('sair do PiP esconde controles e fecha o volume mesmo pausado',()=>{
  const h=harness();
  h.video.paused=true;h.ctx.revealBars();h.ctx.leavePlayer();
  assert.equal(h.d.body.dataset.bars,'hidden');
  assert.equal(h.volumeOpen,false);
});
test('cursor distante da barra não adia o timer a cada movimento',()=>{
  const h=harness();
  h.ctx.handlePointer({type:'pointermove',target:{closest:()=>true}});
  h.ctx.handlePointer({type:'pointermove',clientY:100,target:{closest:()=>false}});
  const [timer]=h.queue.keys();
  h.ctx.handlePointer({type:'pointermove',clientY:90,target:{closest:()=>false}});
  assert.equal([...h.queue.keys()][0],timer);
  h.fire();
  assert.equal(h.d.body.dataset.bars,'hidden');
});
test('tamanho proporcional usa a mídia e respeita altura de tela',()=>{
  const start=source.indexOf('      function proportionalSize(');
  assert.ok(start>0);
  const helper=source.slice(start,source.indexOf('      const preferredWidth',start));
  const ctx=vm.createContext({videoRatio:()=>16/9});
  vm.runInContext(helper,ctx);
  assert.deepEqual({...ctx.proportionalSize(480,{availWidth:1100,availHeight:800})},{width:480,height:270});
  const constrained=ctx.proportionalSize(900,{availWidth:700,availHeight:500});
  assert.ok(constrained.width<=676);
  assert.ok(constrained.height<=436);
  assert.ok(Math.abs(constrained.width/constrained.height-16/9)<0.01);
});
test('modo cinema oculta logo e é reversível',()=>{
  const h=harness();h.ctx.revealBars();h.ctx.toggleCinema();
  assert.equal(h.queue.size,0);
  assert.equal(h.d.body.dataset.bars,'hidden');
  assert.equal(h.button.attrs['aria-pressed'],'true');
  h.ctx.toggleCinema();
  assert.equal(h.d.body.dataset.bars,'visible');
  assert.equal(h.button.attrs['aria-pressed'],'false');
});