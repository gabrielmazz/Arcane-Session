(() => {
  'use strict';
  function wizardSprite(){
    const w=26,h=27, map=Array.from({length:h},()=>Array(w).fill('.'));
    function fillShape(c,contains){
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(contains(x+.5,y+.5))map[y][x]=c;
    }
    const oval=(c,x,y,rx,ry)=>fillShape(c,(xx,yy)=>((xx-x)/rx)**2+((yy-y)/ry)**2<=1);
    function poly(c,points){fillShape(c,(x,y)=>{
      let inside=false;
      for(let i=0,j=points.length-1;i<points.length;j=i++){
        const [xi,yi]=points[i], [xj,yj]=points[j];
        if ((yi>y)!==(yj>y) && x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
      }
      return inside;
    });}
    const mark=(c,x,y)=>{if(map[y]?.[x]!==undefined)map[y][x]=c;};
    oval('o',13,21,10.1,6.1);oval('d',13,21,9.3,5.3);oval('f',13,21.1,7.4,5.1);
    poly('o',[[4,13],[4,8],[10,12],[16,12],[22,8],[22,15]]);
    poly('d',[[5,13],[5,9],[10,13],[17,13],[21,9],[21,15]]);
    oval('o',13,15,9.5,6.7);oval('f',13,15,8.7,5.8);
    oval('c',13,17,7.5,4.2);
    oval('f',13,13,7.5,3.8);
    poly('d',[[7,11],[9,11],[10,14],[8,13]]);
    poly('d',[[12,11],[14,11],[13,14]]);
    poly('d',[[16,11],[19,11],[18,13],[16,14]]);
    oval('o',9.5,15,1.6,1.9);oval('o',16.5,15,1.6,1.9);
    mark('w',9,14);mark('w',16,14);
    oval('c',11.2,17.6,2.1,1.6);oval('c',14.7,17.6,2.1,1.6);
    poly('p',[[11.4,16.4],[14.6,16.4],[13,18]]);
    mark('d',13,18);mark('d',12,19);mark('d',14,19);
    for(const [x,y] of [[6,16],[5,17],[6,18],[19,16],[20,17],[19,18]])mark('d',x,y);
    poly('o',[[3,4],[6,6],[9,5],[11,1],[15,0],[18,3],[20,9],[25,10],[25,12],[22,13],[18,12],[8,12],[5,13],[1,12],[1,10],[5,9],[9,8],[11,4],[8,7],[5,7]]);
    poly('h',[[4,5],[6,6],[9,6],[12,2],[15,1],[17,3],[19,9],[23,10],[24,11],[20,12],[17,11],[9,11],[5,12],[2,11],[5,10],[10,9],[12,4],[8,6],[6,7]]);
    poly('s',[[13,2],[15,2],[17,4],[18,7],[15,6],[12,6]]);
    poly('s',[[3,11],[7,10],[18,10],[23,11],[19,11],[15,10],[8,11],[5,12]]);
    poly('g',[[10,8],[18,8],[19,9],[10,9]]);
    mark('w',13,8);mark('g',15,7);mark('g',2,5);mark('g',23,3);
    poly('o',[[8,22],[11,20],[15,21],[19,20],[21,22],[20,26],[14,27],[8,26]]);
    poly('b',[[9,22],[11,21],[15,22],[19,21],[20,22],[19,25],[14,26],[9,25]]);
    poly('c',[[9,22],[11,21],[14,22],[15,23],[19,22],[20,22],[19,23],[15,24],[14,23],[10,22]]);
    mark('g',16,24);mark('g',17,25);mark('g',15,25);
    oval('f',9,24,1.5,1.5);oval('f',20,24,1.5,1.4);
    return map.map(row=>row.join(''));
  }
  const featured={
    label:'Lorde Bruxão', note:'Gato bruxo com grimório',
    palette:{o:'#211724',d:'#ac623a',f:'#e8a665',c:'#f8d8a7',w:'#fff1d4',p:'#be6f70',h:'#4b315f',s:'#75588b',g:'#edc568',b:'#4b3a5d'},
    pixels:wizardSprite()
  };
  const detailed=typeof module!=='undefined' && module.exports ? require('./detailed-avatars.js') : globalThis.LegendaPiPDetailed;
  const icons=Object.assign({wizardcat:featured},detailed);
  function safe(id){return Object.prototype.hasOwnProperty.call(icons,id)?id:'ghostfilm';}
  function draw(doc,id,size=22) {
    const {ink,pixels,palette}=icons[safe(id)];
    const ns='http://www.w3.org/2000/svg';
    const svg=doc.createElementNS(ns,'svg');
    for(const [k,v] of Object.entries({viewBox:['0','0',pixels[0].length,pixels.length].join(' '),width:String(size),height:String(size),'shape-rendering':'crispEdges','aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,v);
    const color=palette||{1:ink,2:'#f6efe0',3:'#171715'};
    pixels.forEach((row,y)=>[...row].forEach((cell,x)=>{
      if(cell==='.')return;
      const pixel=doc.createElementNS(ns,'rect');
      for(const [k,v] of Object.entries({x,y,width:1,height:1,fill:color[cell]}))pixel.setAttribute(k,v);
      svg.append(pixel);
    }));
    return svg;
  }
  const api={icons,safe,draw};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else globalThis.LegendaPiPAvatars=api;
})();