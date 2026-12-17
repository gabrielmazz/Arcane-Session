(() => {
  'use strict';
  const webext = globalThis.browser ?? globalThis.chrome;
  const fonts={system:'system-ui,sans-serif',serif:'Georgia,serif',mono:'Consolas,monospace'};
  const defaults={scale:1,ink:'#ffffff',bg:'#000000',opacity:.72,font:'system',shadow:true};
  const number=(x,min,max,fallback)=>Number.isFinite(x)?Math.min(max,Math.max(min,x)):fallback;
  const hex=(s,f)=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s)?s.toLowerCase():f;
  function normalize(input={}){
    const x=input && typeof input==='object' ? input : {};
    return {scale:number(x.scale,.65,1.75,defaults.scale),ink:hex(x.ink,defaults.ink),bg:hex(x.bg,defaults.bg),
      opacity:number(x.opacity,0,1,defaults.opacity),font:Object.hasOwn(fonts,x.font)?x.font:defaults.font,shadow:typeof x.shadow==='boolean'?x.shadow:true};
  }
  const key=service=>'arcane.caption.'+String(service??'generic').replace(/[^a-z0-9-]/gi,'').slice(0,32);
  async function load(service){try{return normalize((await webext.storage.local.get(key(service)))?.[key(service)]);}catch{return normalize();}}
  async function save(service,input){await webext.storage.local.set({[key(service)]:normalize(input)});}
  function apply(caption,input,large){
    const s=normalize(input);
    const values=(large?[18,6.5,48]:[14,5,40]).map(x=>Math.round(x*s.scale*100)/100);
    caption.style.fontSize='clamp('+values[0]+'px,'+values[1]+'vw,'+values[2]+'px)';
    caption.style.fontFamily=fonts[s.font];
    caption.style.textShadow=s.shadow?'0 2px 4px #000,0 0 1px #000':'none';
    caption.style.setProperty('--arcane-caption-ink',s.ink);
    caption.style.setProperty('--arcane-caption-bg',s.bg+Math.round(s.opacity*255).toString(16).padStart(2,'0'));
    return s;
  }
  function panel(doc,initial,change){
    let value=normalize(initial);
    const el=(tag,text,parent)=>{const n=doc.createElement(tag);if(text)n.textContent=text;parent?.append(n);return n;};
    const root=el('section');
    const shadow=root.attachShadow({mode:'open'});
    el('style','*,*::before,*::after{box-sizing:border-box}label{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:5px 0}input,select,button{font:inherit;color:inherit}input[type=range]{width:45%;accent-color:#5b5072}input[type=color]{width:36px;height:23px;padding:0}output{font:600 11px monospace}button,select{border:1px solid #a4a197;border-radius:2px;background:#f4f3ed;padding:4px}button{cursor:pointer}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #605583}',shadow);
    const fields={};
    function field(title,prop,type,opt={}){
      const wrap=el('label',title,shadow);
      const control=el(type==='select'?'select':'input','',wrap);
      if(type==='select')for(const [val,name] of Object.entries(opt)){const o=el('option',name,control);o.value=val;}
      else {control.type=type;Object.assign(control,opt);}
      const output=type==='range'?el('output','',wrap):null;
      fields[prop]={control,output,type};
      control.addEventListener(type==='range'||type==='color'?'input':'change',()=>{
        const selected=type==='checkbox'?control.checked:type==='range'?Number(control.value)/100:control.value;
        value=normalize({...value,[prop]:selected});syncOutputs();change(value);
      });
    }
    function syncOutputs(){
      for(const prop of Object.keys(fields)){
        const {control,output,type}=fields[prop];
        if(type==='checkbox')control.checked=value[prop];
        else if(type==='range'){control.value=String(Math.round(value[prop]*100));output.textContent=control.value+'%';}
        else control.value=value[prop];
      }
    }
    field('Tamanho','scale','range',{min:'65',max:'175',step:'5'});
    field('Fonte','font','select',{system:'Sem serifa',serif:'Com serifa',mono:'Monoespaçada'});
    field('Cor do texto','ink','color');
    field('Cor do fundo','bg','color');
    field('Opacidade do fundo','opacity','range',{min:'0',max:'100',step:'4'});
    field('Sombra no texto','shadow','checkbox');
    const reset=el('button','Voltar ao padrão',shadow);reset.type='button';reset.addEventListener('click',()=>{value=normalize();syncOutputs();change(value);});
    syncOutputs();
    return root;
  }
  const api={normalize,load,save,apply,panel};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else globalThis.ArcaneCaptionStyle=api;
})();