import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {configureBackend,resolveApi,setSession,authHeaders,validateBackend} from '../public/api-config.js';

test('native API transport requires an explicit HTTPS backend, never phone localhost',()=>{
  globalThis.Capacitor={isNativePlatform:()=>true};
  globalThis.localStorage={setItem(){}};
  try{
    assert.throws(()=>resolveApi('/api/vision'),/backend/);
    for(const value of ['http://example.org','https://localhost','https://127.0.0.1','https://user:secret@example.org','https://example.org/path'])assert.throws(()=>validateBackend(value));
    configureBackend('https://api.example.org');assert.equal(resolveApi('/api/vision'),'https://api.example.org/api/vision');
    setSession('temporary-test-session');assert.equal(authHeaders().Authorization,'Bearer temporary-test-session');
    configureBackend('https://other.example.org');assert.deepEqual(authHeaders(),{});
  }finally{delete globalThis.Capacitor;delete globalThis.localStorage;}
});
test('Android configuration bundles assets and requests only feature permissions',async()=>{
  const config=JSON.parse(await readFile('capacitor.config.json','utf8'));
  assert.equal(config.webDir,'.android-web');assert.equal(config.server.url,undefined);assert.equal(config.android.allowMixedContent,false);
  const manifest=await readFile('android/app/src/main/AndroidManifest.xml','utf8');
  assert.match(manifest,/RECORD_AUDIO/);assert.match(manifest,/CAMERA/);assert.match(manifest,/allowBackup="false"/);
  assert.doesNotMatch(manifest,/ACCESS_FINE_LOCATION|READ_CONTACTS|WRITE_EXTERNAL_STORAGE|READ_EXTERNAL_STORAGE|BACKGROUND/);
});
test('microphone records real PCM WAV and cancellation releases tracks without an ASR call',async()=>{
  let processor,stopped=0,closed=0;
  const node=()=>({connect(){},disconnect(){}});
  globalThis.document={hidden:false,dispatchEvent(){},addEventListener(){}};
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){stopped++;}}]})}}});
  globalThis.AudioContext=class{
    state='running';sampleRate=48000;
    resume(){}createMediaStreamSource(){return node();}createScriptProcessor(){return processor=node();}createGain(){return {...node(),gain:{value:1}};}destination={};
    async close(){this.state='closed';closed++;}
  };
  const {startRecorder,cancelActiveRecording}=await import('../public/recorder.js');
  try{
    const finish=await startRecorder();processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(480).fill(0.25)}});
    const wav=Buffer.from(await finish(),'base64');assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.toString('ascii',8,12),'WAVE');
    assert.equal(wav.readUInt16LE(20),1);assert.equal(wav.readUInt16LE(22),1);assert.equal(wav.readUInt32LE(24),16000);assert.equal(wav.readUInt16LE(34),16);assert.equal(wav.readUInt32LE(40),320);
    const interrupted=await startRecorder();cancelActiveRecording();await assert.rejects(interrupted(),/interrupted/);assert.equal(stopped,2);assert.equal(closed,2);
  }finally{delete globalThis.AudioContext;delete globalThis.document;delete globalThis.navigator;}
});
