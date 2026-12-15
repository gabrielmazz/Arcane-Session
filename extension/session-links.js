(() => {
  'use strict';
  const codePattern=/^[0-9A-F]{18}$/i;
  function endpoint(input){
    try{
      const u=new URL(input);
      if(u.username||u.password||u.search||u.hash||u.pathname!=='/salas')return '';
      if(u.protocol==='wss:'||(u.protocol==='ws:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)))return u.href;
    }catch{}
    return '';
  }
  function stream(u){
    if(u.protocol!=='https:'||u.username||u.password)return null;
    const domain=name=>u.hostname===name||u.hostname.endsWith('.'+name);
    const path=u.pathname.replace(/\/$/,'');
    let id;
    if(domain('netflix.com')&&(id=path.match(/^\/watch\/(\d{5,14})$/)?.[1]))return {service:'netflix',id,path:'/watch/'+id,origin:'https://www.netflix.com'};
    if((domain('hbomax.com')||domain('max.com'))&&(id=path.match(/^\/(?:[a-z]{2}\/[a-z]{2}\/)?video\/watch\/([a-z0-9-]{8,80})$/i)?.[1]))return {service:'hbo',id,path,origin:u.origin};
    if(domain('disneyplus.com')&&(id=path.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?play\/([a-z0-9-]{8,80})$/i)?.[1]))return {service:'disney',id,path,origin:u.origin};
    return null;
  }
  function canonical(input){
    try{
      const u=new URL(input), host=u.hostname;
      if(u.protocol!=='https:'||u.username||u.password)return '';
      const item=stream(u);
      if(item)return item.origin+item.path;
      if((host==='www.youtube.com'||host==='youtube.com')&&u.pathname==='/watch'){
        const id=u.searchParams.get('v');
        if(id&&/^[a-z0-9_-]{11}$/i.test(id))return 'https://www.youtube.com/watch?v='+id;
      }
      if((host==='crunchyroll.com'||host.endsWith('.crunchyroll.com'))&&/\/watch\/[a-z0-9]+/i.test(u.pathname))return u.origin+u.pathname;
      if((host==='primevideo.com'||host.endsWith('.primevideo.com'))&&u.pathname!=='/')return u.origin+u.pathname;
      if(['www.amazon.com','www.amazon.com.br'].includes(host)&&u.pathname.startsWith('/gp/video/'))return u.origin+u.pathname;
    }catch{}
    return '';
  }
  function invite(page,code,relay){
    const media=canonical(page),server=endpoint(relay);
    if(!media||!server||!codePattern.test(code??''))return '';
    const url=new URL(media);
    url.hash=new URLSearchParams({arcane:code.toUpperCase(),relay:server}).toString();
    return url.href;
  }
  function fromInvite(page){
    try{
      if(!canonical(page))return null;
      const hash=new URLSearchParams(new URL(page).hash.slice(1)),code=hash.get('arcane'),server=endpoint(hash.get('relay'));
      return codePattern.test(code??'')&&server?{code:code.toUpperCase(),endpoint:server}:null;
    }catch{return null;}
  }
  const api={endpoint,canonical,invite,fromInvite,stream};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else globalThis.ArcaneLinks=api;
})();