const {test}=require('node:test');
const assert=require('node:assert/strict');
const updates=require('../extension/updates.js');
const stable=tag_name=>({ok:true,json:async()=>({tag_name,draft:false,prerelease:false})});
function fake(){
  const data={};
  const badge=[];
  const registrations={};
  const event=name=>({addListener(fn){registrations[name]=fn;}});
  const chrome={
    action:{setBadgeText:async x=>badge.push(x.text),setBadgeBackgroundColor:async()=>{}},
    alarms:{get:async()=>null,create:async(name,opts)=>{registrations.alarmConfig={name,opts};},onAlarm:event('alarm')},
    storage:{local:{get:async key=>({[key]:data[key]}),set:async obj=>Object.assign(data,obj)}},
    runtime:{id:'extension',getManifest:()=>({version:'0.12.3'}),onMessage:event('message'),onInstalled:event('install'),onStartup:event('startup')}
  };
  return {chrome,data,badge,registrations};
}
test('versions are compared numerically and exclude malformed or preview tags',()=>{
  assert.equal(updates.newer('v0.12.10','0.12.9'),true);
  assert.equal(updates.newer('v0.12.3','0.12.3.0'),false);
  assert.equal(updates.newer('v0.12.2','0.12.3'),false);
  assert.equal(updates.newer('v0.13.0-rc.1','0.12.3'),false);
  assert.equal(updates.newer('https://invalid.test','0.12.3'),false);
});
test('the check only asks the pinned GitHub endpoint and never uses response URLs',async()=>{
  const state=await updates.fetchRelease(async(url,options)=>{
    assert.equal(url,'https://api.github.com/repos/gabrielmazz/Arcane-Session/releases/latest');
    assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');
    return {ok:true,json:async()=>({tag_name:'v0.12.4',html_url:'https://invalid.test',draft:false,prerelease:false})};
  });
  assert.equal(updates.formatState(state,'0.12.3').release.url,'https://github.com/gabrielmazz/Arcane-Session/releases/tag/v0.12.4');
  assert.equal((await updates.fetchRelease(async()=>({status:404}))).status,'none');
  await assert.rejects(updates.fetchRelease(async()=>({ok:true,json:async()=>({tag_name:'v9.0.0',draft:false,prerelease:true})})));
});
test('worker starts its alarm, meters checks, raises the badge and clears it when caught up',async()=>{
  const h=fake();
  let time=100000,calls=0,tag='v0.12.4';
  const worker=updates.install(h.chrome,async()=>{calls++;return stable(tag);},()=>time);
  await worker.start();
  assert.equal(h.registrations.alarmConfig.opts.periodInMinutes,360);
  assert.equal(h.badge.at(-1),'UP');
  await Promise.all([worker.check(true),worker.check()]);
  assert.equal(calls,1);
  time+=61000;tag='v0.12.3';
  const state=await worker.check(true);
  assert.equal(state.release,null);
  assert.equal(h.badge.at(-1),'');
  assert.equal(h.registrations.message({type:'arcane:release-check'},{id:'external'},()=>assert.fail()),undefined);
});
test('transient errors preserve a verified update and do not trigger a request per drawer open',async()=>{
  const h=fake();
  let time=100000,calls=0;
  const w=updates.install(h.chrome,async()=>{if(++calls>1)throw new Error('offline');return stable('v0.12.4');},()=>time);
  await w.check();
  time+=360*60*1000;
  const state=await w.check();
  assert.equal(state.status,'error');
  assert.equal(state.release.version,'0.12.4');
  await w.check();
  assert.equal(calls,2);
});