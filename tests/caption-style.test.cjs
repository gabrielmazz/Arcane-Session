const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=require('../extension/caption-style.js');
test('aparência aceita cores válidas, limita escala e alpha e aplica apenas um fundo',()=>{
 assert.equal(api.normalize({scale:99,opacity:-1,ink:'url(x)',font:'constructor'}).scale,1.75);
 const props={};
 const caption={style:{setProperty(k,v){props[k]=v;}}};
 api.apply(caption,{bg:'#FA8000',ink:'#010203',opacity:.5,font:'mono',shadow:false,scale:1.2},true);
 assert.equal(props['--arcane-caption-bg'],'#fa800080');
 assert.equal(props['--arcane-caption-ink'],'#010203');
 assert.equal(caption.style.textShadow,'none');
 assert.equal(caption.style.fontSize,'clamp(21.6px,7.8vw,57.6px)');
});