(() => {
  'use strict';
  const repo = 'gabrielmazz/Arcane-Session';
  const api = 'https://api.github.com/repos/' + repo + '/releases/latest';
  const key = 'arcane.releaseCheck';
  const alarm = 'arcane-release-check';
  const period = 6 * 60 * 60 * 1000;
  const cooldown = 60 * 1000;

  function parseTag(tag) {
    if (typeof tag !== 'string' || tag.trim()!==tag || !/^v?(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})(?:\.(0|[1-9]\d{0,4}))?$/.test(tag)) return null;
    const parts = tag.replace(/^v/,'').split('.').map(Number);
    if (parts.some(n=>n>65535)) return null;
    if (parts.length === 3) parts.push(0);
    return parts;
  }
  function newer(tag, installed) {
    const a=parseTag(tag), b=parseTag(installed);
    if (!a || !b) return false;
    for(let i=0;i<a.length;i++) if(a[i]!==b[i]) return a[i]>b[i];
    return false;
  }
  function formatState(cached,installed) {
    const tag=cached?.tag;
    const release=newer(tag,installed)
      ? {version:tag.replace(/^v/,''),url:'https://github.com/'+repo+'/releases/tag/'+tag}
      : null;
    return {installed,release,status:cached?.status??'unknown'};
  }
  async function fetchRelease(fetcher) {
    const response=await fetcher(api,{
      headers:{Accept:'application/vnd.github+json'},
      credentials:'omit',redirect:'error',cache:'no-store',
      signal:AbortSignal.timeout(8000)
    });
    if(response.status===404) return {tag:null,status:'none'};
    if(!response.ok) throw new Error('Release check failed');
    const release=await response.json();
    if(release.draft!==false || release.prerelease!==false || !parseTag(release.tag_name)) throw new Error('Invalid release');
    return {tag:release.tag_name,status:'ok'};
  }
  function install(chrome, fetcher=globalThis.fetch, now=Date.now) {
    const installed=chrome.runtime.getManifest().version;
    let inFlight=null;
    const quiet=(job)=>Promise.resolve(job).catch(()=>{});
    function check(manual=false){
      if(inFlight) return inFlight;
      inFlight=(async()=>{
        let cached=(await chrome.storage.local.get(key))[key];
        const stamp=now();
        const lifespan=manual ? cooldown : cached?.status==='error' ? cooldown*15 : period;
        const elapsed=stamp-(cached?.attemptedAt??0);
        if(!cached || elapsed>=lifespan || elapsed<0){
          try{cached={...await fetchRelease(fetcher),attemptedAt:stamp};}
          catch{cached={tag:cached?.tag??null,status:'error',attemptedAt:stamp};}
          await chrome.storage.local.set({[key]:cached});
        }
        const state=formatState(cached,installed);
        await quiet(chrome.action.setBadgeBackgroundColor({color:'#6b5084'}));
        await quiet(chrome.action.setBadgeText({text:state.release?'UP':''}));
        return state;
      })().finally(()=>{inFlight=null;});
      return inFlight;
    }
    async function start(){
      if(!await chrome.alarms.get(alarm)) await chrome.alarms.create(alarm,{periodInMinutes:360});
      await check();
    }
    chrome.runtime.onStartup.addListener(()=>{quiet(start());});
    chrome.runtime.onInstalled.addListener(()=>{quiet(start());});
    chrome.alarms.onAlarm.addListener(a=>{if(a.name===alarm)quiet(start());});
    chrome.runtime.onMessage.addListener((message,sender,respond)=>{
      if(sender.id!==chrome.runtime.id || message?.type!=='arcane:release-check') return;
      check(message.manual===true).then(respond,()=>respond({installed,release:null,status:'error'}));
      return true;
    });
    return {check,start};
  }

  if(typeof module!=='undefined' && module.exports) module.exports={parseTag,newer,formatState,fetchRelease,install};
  else install(chrome);
})();
