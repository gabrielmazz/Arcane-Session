const assert=require('node:assert/strict');
const {test}=require('node:test');
const api=require('../extension/avatars.js');
test('17 avatares, gato bruxo em destaque e grades válidas',()=>{
 assert.equal(Object.keys(api.icons).length,17);
 assert.equal(Object.keys(api.icons)[0],'wizardcat');
 assert.equal(api.icons.wizardcat.label,'Lorde Bruxão');
 assert.equal(api.icons.wizardcat.pixels.length,27);
 assert.equal(api.icons.wizardcat.pixels[0].length,26);
 for(const [id,o] of Object.entries(api.icons)){
   assert.equal(api.safe(id),id);
   assert.ok(o.pixels.every(row=>row.length===o.pixels[0].length));
 }
 assert.equal(api.safe('__proto__'),'ghostfilm');assert.equal(api.safe('frog'),'ghostfilm');assert.equal(Object.values(api.icons).filter(x=>x.collection==='Afterglow Crew').length,8);
 assert.equal(Object.values(api.icons).filter(x=>x.collection==='Grimoire Crew').length,8);
 assert.equal(api.icons.ghostfilm.pixels[0].length,26);
 const doc={createElementNS:(ns,tag)=>({tag,attrs:{},children:[],setAttribute(k,v){this.attrs[k]=v;},append(n){this.children.push(n);}})};
 assert.equal(api.draw(doc,'wizardcat',32).attrs.viewBox,'0 0 26 27');
 assert.equal(api.draw(doc,"ghost",32).attrs.viewBox,"0 0 26 27");
});