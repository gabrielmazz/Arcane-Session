(() => {
'use strict';
const api={};
const clean=(s,max=240)=>typeof s==='string'?s.trim().slice(0,max):'';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const limits={volume:[0,1],captionScale:[0.5,2],width:[120,3000],height:[90,2000]};
function prefs(record){
  const out={};if(!record||typeof record!=='object')return out;
  for(const [k,[a,b]] of Object.entries(limits)){if(Number.isFinite(record[k]))out[k]=clamp(record[k],a,b);}
  if(typeof record.large==='boolean')out.large=record.large;
  if(typeof record.cc==='boolean')out.cc=record.cc;
  if(typeof record.proportional==='boolean')out.proportional=record.proportional;
  return out;
}
const keyFor=s=>'arcane.settings.'+(clean(s,50).replace(/[^a-z0-9-]/gi,'')||'generic');
const storage=()=>(globalThis.browser ?? globalThis.chrome)?.storage?.local;
async function read(key){return (await storage()?.get(key))?.[key];}
async function write(key,value){return storage()?.set({[key]:value});}
async function loadPrefs(service){try{return prefs(await read(keyFor(service)));}catch{return {};}}
function marker(record){
  if(!record||!Number.isFinite(record.time)||record.time<0||record.time>172800)return null;
  return {time:record.time,note:clean(record.note),name:clean(record.name,28),kind:record.kind==='phrase'?'phrase':'scene'};
}
function create({doc,video,service,mediaKey,canSeek=()=>true,onSeek,onShare,onPreferences}){
  const make=(tag,text,parent)=>{const e=doc.createElement(tag);if(text)e.textContent=text;if(parent)parent.append(e);return e;};
  const root=make('div');root.className='arcane-study';
  const shadow=root.attachShadow({mode:'open'});
  make('style',`*,*::before,*::after{box-sizing:border-box}[hidden]{display:none!important}button,input,select{font:inherit;color:inherit}button,select,input{background:#f4f3ed;border:1px solid #aaa89d;border-radius:2px;padding:4px}button{cursor:pointer}button:hover{background:#ddd9d2}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #605583}h3,p{margin:6px 0}label{display:block;margin:5px 0}select{max-width:100%} .row{display:flex;flex-wrap:wrap;gap:4px;margin:5px 0}.entry{border-bottom:1px solid #b8b7b0;padding:3px 0;overflow-wrap:anywhere}.entry p{margin:2px 0}.status{font-size:11px;overflow-wrap:anywhere}ul{list-style:none;padding:0;margin:4px 0;max-height:160px;overflow:auto}input{min-width:0;max-width:100%}`,shadow);
  const ui=make('section','',shadow);ui.setAttribute('aria-label','Estudo e marcadores');
  make('h3','Estudo',ui);
  const label=make('label','Segunda faixa de legenda',ui);
  const select=make('select','',label);select.setAttribute('aria-label','Segunda faixa de legenda');
  const lineRow=make('div','',ui);lineRow.className='row';
  const notify=make('p','',ui);notify.className='status';notify.setAttribute('role','status');
  const bind=(text,fn,parent)=>{const b=make('button',text,parent);b.type='button';b.addEventListener('click',fn);return b;};
  let phrase=null,last='',lastAt=null,second=null,priorMode=null,disposed=false,choices=[],signature='';
  let saved=[],shared=[],noteBox=null,entries=null,busy=Promise.resolve();
  const videoKey=()=>clean(typeof mediaKey==='function'?mediaKey():mediaKey,300);
  const historyKey='arcane.marker.history';
  const status=msg=>{if(!disposed)notify.textContent=msg;};
  function seek(time){
    if(!canSeek()){status('O anfitrião controla a posição.');return;}
    try { const end=Number.isFinite(video.duration)?video.duration:time;const target=clamp(time,0,end);if(!onSeek?.(target))video.currentTime=target; }
    catch{status('O player não permite buscar esse ponto.');}
  }
  bind('Repetir última fala',()=>{if(!phrase)return status('Ainda não apareceu uma fala com legenda.');seek(phrase.time);},lineRow);
  bind('Salvar última fala',()=>{if(!phrase)return status('Ainda não apareceu uma fala com legenda.');save({...phrase,kind:'phrase'});},lineRow);
  make('h3','Marcadores',ui);
  const row=make('div','',ui);row.className='row';
  noteBox=make('input','',row);noteBox.maxLength=120;noteBox.placeholder='Nota ou emoji';noteBox.setAttribute('aria-label','Nota para o marcador');
  bind('Marcar cena',()=>{if(marker({time:video.currentTime})){save({time:video.currentTime,note:noteBox.value||'Cena marcada'});noteBox.value='';}},row);
  entries=make('ul','',ui);
  function timeText(n){const x=Math.floor(n),pad=s=>String(s).padStart(2,'0');return (x>=3600?pad(Math.floor(x/3600))+':':'')+pad(Math.floor(x/60)%60)+':'+pad(x%60);}
  function render(){
    if(disposed)return;
    entries.replaceChildren();
    for(const item of [...saved,...shared].slice(-12).reverse()){
      const li=make('li','',entries);li.className='entry';
      bind(timeText(item.time),()=>seek(item.time),li);
      make('p',(item.name?item.name+': ':'')+item.note,li);
      if(onShare&&!item.remote)bind('Enviar à sala',()=>{
        try{if(onShare({time:item.time,note:item.note})===false)status('Entre numa sala para compartilhar a cena.');else status('Marcador enviado à sala.');}
        catch{status('Não foi possível compartilhar.');}
      },li);
    }
  }
  function save(record){
    const item=marker(record),media=videoKey();
    if(!item||!media){status('Abra um vídeo para salvar este ponto.');return;}
    busy=busy.catch(()=>{}).then(async()=>{
      const current=await read(historyKey);
      const rows=Array.isArray(current)?current.filter(x=>x&&typeof x.media==='string'&&marker(x)):[];
      const updated=[...rows.filter(x=>!(x.media===media&&Math.abs(x.time-item.time)<.3&&x.note===item.note)),{...item,media}].slice(-150);
      await write(historyKey,updated);
      if(!disposed&&media===videoKey()){saved=updated.filter(x=>x.media===media).slice(-18);render();status('Salvo neste navegador.');}
    }).catch(()=>status('Não foi possível salvar neste navegador.'));
  }
  async function reload(){
    const media=videoKey();try{
      const rows=await read(historyKey);if(disposed||media!==videoKey())return;
      saved=Array.isArray(rows)?rows.filter(x=>x?.media===media).map(marker).filter(Boolean).slice(-18):[];render();
    }catch{}
  }
  function release(){
    if(second&&priorMode==='disabled'&&second.mode==='hidden')try{second.mode='disabled';}catch{}
    second=null;priorMode=null;
  }
  function refreshTracks(){
    const next=Array.from(video.textTracks||[]).filter(t=>['captions','subtitles'].includes(t.kind)&&t.mode!=='showing');
    if(second&&!next.includes(second))release();
    const sig=next.map(t=>[t.language,t.label].join(':')).join('|');
    if(sig===signature&&select.options.length&&next.length===choices.length&&next.every((x,i)=>x===choices[i]))return;
    signature=sig;choices=next;select.replaceChildren();
    const off=make('option',next.length?'Desativada':'Sem segunda faixa disponível',select);off.value='';
    next.forEach((t,i)=>{make('option',clean(t.label,45)||clean(t.language,12)||'Faixa '+(i+1),select).value=String(i);});
    select.value=second?String(next.indexOf(second)):'';select.disabled=!next.length;
  }
  select.addEventListener('change',()=>{
    const selected=select.value===''?null:choices[Number(select.value)];release();
    if(!selected)return;
    priorMode=selected.mode;second=selected;
    if(priorMode==='disabled')try{selected.mode='hidden';}catch{release();}
  });
  function track(primaryText){
    if(disposed)return primaryText;
    refreshTracks();
    const first=clean(primaryText,1000);
    if(first&&first!==last){lastAt=Math.max(0,Number(video.currentTime)||0);phrase={time:Math.max(0,lastAt-.2),note:clean(first)};}
    last=first;
    let output='';
    if(second){
      output=Array.from(second.activeCues||[]).map(c=>{
        try{return clean(c.getCueAsHTML().textContent,400);}catch{return clean(c.text,400);}
      }).filter(Boolean).join('\n');
    }
    return output&&output!==first ? (first?first+'\n'+output:output) : first;
  }
  const tracked=video.textTracks,trackHandler=()=>{if(!disposed)refreshTracks();};
  for(const type of ['addtrack','removetrack','change'])tracked?.addEventListener?.(type,trackHandler);
  refreshTracks();render();void reload();
  function addShared(data){
    const item=marker(data);if(!item||disposed)return false;
    shared=[...shared,{...item,remote:true}].slice(-12);render();return true;
  }
  let pendingPrefs={};
  let writeJob=Promise.resolve();
  function snapshotPrefs(value){
    Object.assign(pendingPrefs,prefs(value));
    const captured=pendingPrefs;pendingPrefs={};
    writeJob=writeJob.catch(()=>{}).then(async()=>{const key=keyFor(service);await write(key,{...await loadPrefs(service),...captured});});
    return writeJob.catch(()=>{});
  }
  return {element:root,track,addShared,snapshotPrefs,async loadPrefs(){const p=await loadPrefs(service);if(!disposed)onPreferences?.(p);return p;},dispose(){if(disposed)return;disposed=true;release();for(const t of ['addtrack','removetrack','change'])tracked?.removeEventListener?.(t,trackHandler);root.remove();}};
}
Object.assign(api,{create,loadPrefs,savePrefs:async(service,input)=>write(keyFor(service),{...await loadPrefs(service),...prefs(input)}),marker,prefs});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else globalThis.ArcaneEnhancements=api;
})();