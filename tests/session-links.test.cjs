const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=require('../extension/session-links.js');
const code='123456789ABCDEFABC';
test('convite preserva episódio, não leva query privada e preenche dados apenas no fragmento',()=>{
 const link=api.invite('https://www.youtube.com/watch?v=eRsGyueVLvQ&private=abc',code,'wss://rooms.example.org/salas');
 assert.equal(new URL(link).search,'?v=eRsGyueVLvQ');
 assert.deepEqual(api.fromInvite(link),{code,endpoint:'wss://rooms.example.org/salas'});
});
test('convite recusa destino ou transporte não autorizado',()=>{
 assert.equal(api.invite('https://example.org/watch?v=eRsGyueVLvQ',code,'wss://rooms.example.org/salas'),'');
 assert.equal(api.endpoint('ws://rooms.example.org/salas'),'');
 assert.equal(api.endpoint('wss://secret@rooms.example.org/salas'),'');
 assert.equal(api.endpoint('ws://127.0.0.1:8787/salas'),'ws://127.0.0.1:8787/salas');
});
test('convites de Netflix, HBO Max e Disney+ preservam episódio e removem parâmetros privados',()=>{
 const cases=[
  ['https://www.netflix.com/watch/81234567?trackId=hidden','netflix','81234567'],
  ['https://play.hbomax.com/video/watch/hidden-episode-123?ref=hidden','hbo','hidden-episode-123'],
  ['https://play.max.com/video/watch/hidden-episode-123?h=1','hbo','hidden-episode-123'],
  ['https://www.disneyplus.com/pt-br/play/the-episode-555?x=1','disney','the-episode-555']
 ];
 for(const [page,service,id] of cases){
   const invite=api.invite(page,code,'wss://rooms.example.org/salas');
   assert.equal(new URL(invite).search,'');
   assert.deepEqual(api.fromInvite(invite),{code,endpoint:'wss://rooms.example.org/salas'});
   assert.deepEqual(Object.values(api.stream(new URL(invite))).slice(0,2),[service,id]);
 }
 for(const page of ['https://www.netflix.com/browse','https://notnetflix.com/watch/81234567','https://play.max.com/profile','https://www.disneyplus.com/account']){
   assert.equal(api.canonical(page),'');
 }
});
