'use strict';
chrome.runtime.onConnect.addListener(port=>{
  if(port.name!=='legenda-pip-party' || !port.sender?.tab || port.sender.frameId!==0)return;
  let socket=null, timer=null;
  function report(msg){try{port.postMessage(msg);}catch{}}
  function cleanup(){
    if(timer!==null)clearInterval(timer);
    timer=null;
    if(socket){const current=socket;socket=null;try{current.close();}catch{}}
  }
  port.onDisconnect.addListener(cleanup);
  port.onMessage.addListener(msg=>{
    if(msg?.command==='connect' && !socket){
      let url;
      try{
        url=new URL(msg.url);
        if(url.username||url.password||url.search||url.hash||url.pathname!=='/salas') throw new Error();
        if(url.protocol!=='wss:' && !(url.protocol==='ws:' && ['127.0.0.1','localhost','[::1]'].includes(url.hostname))) throw new Error();
      }catch{
        report({type:'error',message:'Use wss://servidor/salas ou ws://localhost:8787/salas para teste local.'});return;
      }
      const ws=new WebSocket(url.href);
      socket=ws;
      ws.onopen=()=>{
        if(socket!==ws)return;
        report({type:'connected'});
        timer=setInterval(()=>{if(ws.readyState===WebSocket.OPEN) ws.send('{"type":"ping"}');},15000);
      };
      ws.onmessage=e=>{
        if(socket!==ws||typeof e.data!=='string'||e.data.length>65536)return;
        try{const data=JSON.parse(e.data);if(data?.type!=='pong')report(data);}catch{}
      };
      ws.onerror=()=>{if(socket===ws)report({type:'network-error',message:'Não consegui conectar ao servidor de salas.'});};
      ws.onclose=()=>{
        if(socket!==ws)return;
        cleanup();report({type:'disconnected'});
      };
    } else if(msg?.command==='send' && socket?.readyState===WebSocket.OPEN){
      const data=JSON.stringify(msg.payload);
      if(data && data.length<=4096)socket.send(data);
    }
  });
});

const activating=new Set();
chrome.action.onClicked.addListener(async tab=>{
  const id=tab.id;
  if(!Number.isInteger(id)||activating.has(id))return;
  activating.add(id);
  try{
    if(!/^https?:\/\//.test(tab.url??''))return;
    const target={tabId:id};
    const [{result:mounted}]=await chrome.scripting.executeScript({target,func:()=>Boolean(globalThis.ArcanePlayerMounted)});
    if(!mounted){
      const files=chrome.runtime.getManifest().content_scripts[0].js;
      await chrome.scripting.executeScript({target,files});
    }
    await chrome.action.setBadgeText({tabId:id,text:'ON'});
    await chrome.action.setTitle({tabId:id,title:'Arcane Session ativo nesta aba. Dê play e use o painel na página.'});
  }catch{
    await chrome.action.setBadgeText({tabId:id,text:'!'}).catch(()=>{});
    await chrome.action.setTitle({tabId:id,title:'Não foi possível ativar o Arcane Session nesta aba.'}).catch(()=>{});
  }finally{activating.delete(id);}
});
