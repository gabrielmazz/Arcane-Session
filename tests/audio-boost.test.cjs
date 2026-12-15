const {test} = require('node:test');
const assert = require('node:assert/strict');
const {create, eligible, clamp} = require('../extension/audio-boost.js');

function setup() {
  class Track extends EventTarget {
    readyState = 'live';
    muted = false;
    stop(){ this.readyState='ended'; }
  }
  const audio = new Track();
  const capturedVideo = new Track();
  const extra = [];
  let contexts = 0, closes = 0;
  const simpleNode = () => ({connect(next){ return next; },disconnect(){}});
  const env = {
    location: {origin:'https://example.test'},
    MediaStream: class {constructor(tracks){this.tracks=tracks;}},
    AudioContext: class {
      constructor(){contexts++;}
      state = 'suspended';
      destination = {};
      resume(){this.state='running';return Promise.resolve();}
      close(){closes++;return Promise.resolve();}
      createMediaStreamSource(stream){assert.deepEqual(stream.tracks,[audio]);return simpleNode();}
      createGain(){return {...simpleNode(),gain:{cancelScheduledValues(){},setTargetAtTime(value){extra.push(value);}}};}
      createDynamicsCompressor(){return {...simpleNode(),threshold:{},ratio:{},attack:{},release:{}};}
    }
  };
  const video = Object.assign(new EventTarget(),{
    currentSrc:'https://example.test/a.mp4',readyState:3,volume:0.8,muted:false,paused:false,
    captureStream:()=>({getTracks:()=>[audio,capturedVideo], getVideoTracks:()=>[capturedVideo],getAudioTracks:()=>[audio]})
  });
  return {video,env,helper:create(video,env),extra,audio,capturedVideo,counts:()=>[contexts,closes]};
}

test('clamps amplification, rejects protected and unqualified cross-origin media',()=>{
  const {video,env} = setup();
  assert.equal(clamp(9),2);
  assert.equal(clamp(NaN),1);
  assert.equal(eligible(video,env),true);
  video.currentSrc='https://other.test/a.mp4';
  assert.equal(eligible(video,env),false);
  video.crossOrigin='anonymous';
  assert.equal(eligible(video,env),true);
  video.mediaKeys={};
  assert.equal(eligible(video,env),false);
});
test('only starts after explicit boost; mute/native volume honored; reset releases all capture',async()=>{
  const {video,helper,extra,audio,capturedVideo,counts} = setup();
  assert.deepEqual(counts(),[0,0]);
  await helper.set(1);
  assert.deepEqual(counts(),[0,0]);
  assert.equal(await helper.set(2),true);
  assert.equal(extra.at(-1),0.8);
  assert.equal(capturedVideo.readyState,'ended');
  video.muted=true;
  video.dispatchEvent(new Event('volumechange'));
  assert.equal(extra.at(-1),0);
  video.muted=false;
  assert.equal(await helper.set(1.5),true);
  assert.equal(extra.at(-1),0.4);
  assert.deepEqual(counts(),[1,0]);
  video.dispatchEvent(new Event('loadstart'));
  assert.deepEqual(counts(),[1,1]);
  assert.equal(audio.readyState,'ended');
  assert.equal(video.volume,0.8);
  assert.equal(video.paused,false);
});
test('failed Web Audio resume returns false and preserves native playback',async()=>{
  const {video,env,helper,audio,counts} = setup();
  env.AudioContext.prototype.resume = () => Promise.reject(Error('autoplay blocked'));
  assert.equal(await helper.set(2),false);
  assert.deepEqual(counts(),[1,1]);
  assert.equal(audio.readyState,'ended');
  assert.equal(video.muted,false);
});
