const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createRequire} = require('node:module');
const {runInNewContext} = require('node:vm');
const {test} = require('node:test');
const path = require('node:path');
const repo = process.env.ARTILLERY_REPO || path.resolve(__dirname, '..');
const ts = createRequire(path.join(repo, 'package.json'))('typescript');
const source = process.env.ARTILLERY_HOOK || path.join(repo, 'src/components/games/artillery/useArtilleryFeedback.web.ts');
const compiled = ts.transpileModule(readFileSync(source, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS}}).outputText;
function harness() {
  let cursor = 0, slots = [], effects = [], audio;
  const param = () => ({value: 0, setValueAtTime(v) {this.value=v;}, setTargetAtTime(v) {this.value=v;}, exponentialRampToValueAtTime() {}});
  const node = () => ({connect() {}, disconnect() {}, gain: param(), frequency: param()});
  class AudioContext {
    constructor() {audio=this; this.state='suspended'; this.currentTime=0; this.starts=0; this.sampleRate=8000; this.resumes=0; this.destination={};}
    createGain() {const result=node(); this.master ||= result; return result;}
    createOscillator() {return {...node(), start: () => this.starts++, stop() {}};}
    createBuffer(channels,length) {return {getChannelData:()=>new Float32Array(length)};}
    createBufferSource() {return {...node(),start:()=>this.starts++,stop(){}};}
    createBiquadFilter() {return node();}
    resume() {this.resumes++; return new Promise(resolve => {this.finish = () => {this.state='running'; resolve();};});}
    close() {this.state='closed'; return Promise.resolve();}
  }
  const react = {
    useRef(value) {const index=cursor++; return slots[index] ||= {current:value};},
    useCallback(fn) {cursor++; return fn;},
    useEffect(fn, deps) {const index=cursor++; const old=slots[index]; if (!old || deps.some((v,i)=>v!==old.deps[i])) {effects.push(()=>{old?.cleanup?.(); slots[index]={deps,cleanup:fn()};});}},
  };
  const exports={};
  runInNewContext(compiled, {exports, require: () => react, window: {AudioContext}, navigator:{}, Date, Math});
  return {
    render(soundEnabled=true, volume=.8, paused=false) {cursor=0; const result=exports.useArtilleryFeedback({soundEnabled,volume,paused,hapticsEnabled:false}); effects.splice(0).forEach(fn=>fn()); return result;},
    get audio() {return audio;},
    unmount() {slots.forEach(slot=>slot?.cleanup?.());},
  };
}
const flush = async () => {for(let i=0;i<8;i++) await Promise.resolve();};
test('first shot waits for the audio context to resume', async () => {
  const h=harness(), feedback=h.render(); feedback.unlock(); feedback.play('fire');
  assert.equal(h.audio.starts,0); h.audio.finish(); await flush(); assert.ok(h.audio.starts>=3);
});
test('interrupted audio recovers on the next shot', async () => {
  const h=harness(), feedback=h.render(); feedback.unlock(); h.audio.finish(); await flush();
  h.audio.state='interrupted'; feedback.play('fire'); assert.equal(h.audio.resumes,2);
  h.audio.finish(); await flush(); assert.ok(h.audio.starts>=3);
});
test('enabling sound confirms audibly after updating muted gain', async () => {
  const h=harness(), feedback=h.render(false); feedback.unlock(); h.render(true);
  h.audio.finish(); await flush(); assert.ok(h.audio.starts>0); assert.ok(h.audio.master.gain.value>0);
});
test('muting cancels pending playback and sets zero gain', async () => {
  const h=harness(), feedback=h.render(); feedback.unlock(); feedback.play('fire'); h.render(false);
  h.audio.finish(); await flush(); assert.equal(h.audio.starts,0); assert.equal(h.audio.master.gain.value,0);
});
test('unmount cancels pending playback and closes audio', async () => {
  const h=harness(), feedback=h.render(); feedback.unlock(); feedback.play('fire'); h.unmount();
  assert.equal(h.audio.state,'closed'); h.audio.finish(); await flush(); assert.equal(h.audio.starts,0);
});
test('playing can initialize audio without a separate unlock', async () => {
  const h=harness(), feedback=h.render(); feedback.play('fire');
  assert.ok(h.audio); h.audio.finish(); await flush(); assert.ok(h.audio.starts>=3);
});
test('muted events do not initialize audio', () => {
  const h=harness(), feedback=h.render(false); feedback.play('fire'); assert.equal(h.audio,undefined);
});
test('running events play immediately and respect volume', async () => {
  const h=harness(), feedback=h.render(true,.5); feedback.unlock(); h.audio.finish(); await flush();
  feedback.play('fire'); assert.ok(h.audio.starts>=3); assert.equal(h.audio.master.gain.value,.15);
  h.render(true,0); feedback.play('fire'); assert.equal(h.audio.master.gain.value,0);
});


test('Hellfire countdown and launch cues play distinctly and honor mute',async()=>{
 const h=harness(),feedback=h.render();feedback.unlock();h.audio.finish();await flush();
 for(let i=0;i<3;i++)feedback.play('countdown');feedback.play('launch');assert.ok(h.audio.starts>4);const starts=h.audio.starts;
 h.render(false);feedback.play('countdown');feedback.play('launch');assert.equal(h.audio.starts,starts);
});

test('every animation cue creates audible layers and respects pause',async()=>{
 const h=harness(),feedback=h.render();feedback.unlock();h.audio.finish();await flush();
 for(const cue of ['bounce','burrow','debris','woodbreak','shielddown','electrical','drone','missile','interceptor','intercept','crash','split','fuse','moon','flight','aim','wind']){const before=h.audio.starts;feedback.play(cue);assert.ok(h.audio.starts>before,cue);}
 h.render(true,.5,true);const before=h.audio.starts;feedback.play('drone');assert.equal(h.audio.starts,before);assert.equal(h.audio.master.gain.value,0);
 h.render(true,.5,false);feedback.play('drone');assert.ok(h.audio.starts>before);assert.equal(h.audio.master.gain.value,.15);
});
