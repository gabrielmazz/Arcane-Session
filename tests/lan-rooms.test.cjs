'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../extension/lan-rooms.js');

const sdp=[
  'v=0','o=- 1 2 IN IP4 127.0.0.1','s=-','t=0 0',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0',
  'a=ice-ufrag:abcd','a=ice-pwd:abcdefghijklmnopqrstuv',
  'a=fingerprint:sha-256 '+Array(32).fill('A0').join(':'),
  'a=candidate:123 1 udp 2122260223 aa-bb.local 51001 typ host generation 0',
  'a=candidate:124 1 udp 2122260223 192.168.0.12 51002 typ host generation 0',
  'a=candidate:125 1 udp 2122260223 203.0.113.20 51003 typ host generation 0',
].join('\r\n')+'\r\n';
class Channel {
  constructor(label){this.label=label;this.readyState='connecting';this.bufferedAmount=0;}
  send(data){queueMicrotask(()=>{if(this.other.readyState==='open')this.other.onmessage?.({data});});}
  close(){if(this.readyState==='closed')return;this.readyState='closed';this.onclose?.();this.other?.close();}
}
const pcs=[];
class FakePeerConnection {
  constructor(options){assert.deepEqual(options,{iceServers:[]});this.signalingState='stable';this.iceGatheringState='complete';pcs.push(this);}
  async createOffer(){return {type:'offer',sdp};}
  async createAnswer(){return {type:'answer',sdp};}
  createDataChannel(label){return this.channel=new Channel(label);}
  async setLocalDescription(value){this.localDescription=value;}
  async setRemoteDescription(value){
    this.remoteDescription=value;
    if(value.type==='offer')return;
    const [host,guest]=pcs;
    assert.equal(this,host);
    const upstream=host.channel, downstream=new Channel(upstream.label);
    guest.channel=downstream;guest.ondatachannel({channel:downstream});
    upstream.other=downstream;downstream.other=upstream;
    queueMicrotask(()=>{
      upstream.readyState=downstream.readyState='open';
      downstream.onopen();upstream.onopen();
    });
  }
  close(){this.signalingState='closed';this.channel?.close();}
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('manual exchange gates playback on correct session/media and relays LAN events',async t=>{
  globalThis.RTCPeerConnection=FakePeerConnection;
  t.after(()=>{delete globalThis.RTCPeerConnection;});
  const hostEvents=[],guestEvents=[], media='e'.repeat(64);
  const host=ArcaneLan.create({host:true,media,name:'Host',avatar:'foxbrew',onEvent:event=>hostEvents.push(event)});
  const guest=ArcaneLan.create({host:false,media,name:'Guest',onEvent:event=>guestEvents.push(event)});
  const mismatched=ArcaneLan.create({host:false,media:'f'.repeat(64)});
  t.after(()=>{host.close();guest.close();mismatched.close();});
  host.send({type:'sync',time:42,paused:true,rate:1});
  const invitation=await host.offer();
  const unpack=code=>JSON.parse(Buffer.from(code.split('.')[1],'base64url'));
  const pack=value=>'ARCANE-LAN1.'+Buffer.from(JSON.stringify(value)).toString('base64url');
  const invitationData=unpack(invitation);
  assert.match(invitationData.sdp,/aa-bb\.local/);
  assert.doesNotMatch(invitationData.sdp,/203\.0\.113\.20/);
  await assert.rejects(mismatched.acceptInvite(invitation),/mesmo vídeo/);
  await assert.rejects(guest.acceptInvite(pack({...invitationData,sdp:invitationData.sdp.replace('aa-bb.local','203.0.113.20')})),/fora da rede local/);
  const reply=await guest.acceptInvite(invitation);
  await assert.rejects(host.acceptAnswer(pack({...unpack(reply),session:'0'.repeat(32)})),/outra sala/);
  await host.acceptAnswer(reply);
  await settle();
  assert.equal(hostEvents.at(-1).host,true);
  assert.equal(guestEvents.at(-1).host,false);
  assert.equal(guestEvents.at(-1).state.time,42);
  assert.equal(guestEvents.at(-1).people.length,2);
  assert.equal(guest.send({type:'sync',time:55,paused:true,rate:1}),false);
  host.send({type:'sync',time:43,paused:true,rate:1});
  guest.send({type:'buffering',active:true});
  guest.send({type:'marker',text:'Atenção',time:43});
  await settle();
  assert.equal(guestEvents.find(event=>event.type==='state').state.time,43);
  assert.equal(hostEvents.find(event=>event.type==='roster').people[1].buffering,true);
  assert.deepEqual(hostEvents.at(-1),guestEvents.at(-1));
  assert.deepEqual(guestEvents.at(-1),{type:'marker',time:43,text:'Atenção',id:1,name:'Guest',avatar:'ghostfilm'});
  guest.send({type:'leave'});await settle();
  assert.equal(hostEvents.at(-1).type,'ended');
});
