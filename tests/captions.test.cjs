const {test} = require('node:test');
const assert = require('node:assert/strict');
const api = require('../extension/captions.js');
test('roteia somente os hosts alvo', () => {
 for (const [host, name] of [['www.youtube.com','youtube'],['www.primevideo.com','prime'],['www.amazon.com.br','prime'],['www.crunchyroll.com','crunchyroll'],['www.netflix.com','netflix'],['play.hbomax.com','hbo'],['play.max.com','hbo'],['www.disneyplus.com','disney'],['fakeprimevideo.com','generic']]) assert.equal(api.serviceFor(host),name);
});
test('faz fallback para WebVTT e só lê faixas ativas de legenda', () => {
  const video = {textTracks:[
    {kind:'metadata',mode:'showing',activeCues:[{text:'metadado'}]},
    {kind:'captions',mode:'hidden',activeCues:[{text:'não selecionada'}]},
    {kind:'subtitles',mode:'showing',activeCues:[{text:' Olá  mundo\r\nOi '}]}
  ]};
  assert.equal(api.collectNative(video),'Olá mundo\nOi');
  video.textTracks[2].activeCues = [];
  assert.equal(api.collectNative(video),'');
});
test('os adaptadores leem texto, ignoram conteúdo oculto e não duplicam legendas',()=>{
  const visible = t => ({innerText:t, getClientRects:()=>[{}],contains:()=>false});
  const hidden = {...visible('oculta'),hidden:true};
  const view = {getComputedStyle:()=>({})};
  for (const selectors of Object.values(api.services)){
    const source = {querySelectorAll:s=>s===selectors[0]?[hidden,visible('Teste'),visible('Teste')]:[]};
    assert.equal(api.collectDom(source,selectors,view),'Teste');
    source.querySelectorAll=()=>[hidden];
    assert.equal(api.collectDom(source,selectors,view),'');
  }
});
