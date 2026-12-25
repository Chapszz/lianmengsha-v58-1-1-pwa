const hot=new Map();
let warmed=false,ticking=null,clockTicket=0;
function warm(path){
  if(!hot.has(path))hot.set(path,fetch(path).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)).catch(()=>{hot.delete(path);return null}));
  return hot.get(path);
}
export function stopTicks(){
  clockTicket++;
  if(ticking){ticking.stop();ticking.disconnect();ticking=null}
}
export function tickLast(left){
  if(!ac||!vol.sound||!vol.sfx||left<=0||left>5)return;
  stopTicks();
  const ticket=clockTicket,at=ac.currentTime;
  warm("./art/ticks27.mp3").then(buffer=>{
    const duration=left-(ac.currentTime-at);
    if(ticket!==clockTicket||!buffer||duration<=0||!vol.sound)return;
    const gain=ac.createGain(),src=ticking=ac.createBufferSource();
    gain.gain.value=vol.sfx/100*.85;
    src.buffer=buffer;src.connect(gain).connect(ac.destination);
    src.start(0,Math.max(0,buffer.duration-duration),duration);
  });
}
let ac,
  vol,
  seq = 0,
  theme = "home",
  i = 0;
export function soundOn(v) {
  vol = v;


  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      music();
    } catch {}
  }
  if (ac && ac.state !== "running") ac.resume().catch(() => {});
  syncMusic();
  if(ac && !warmed){
    warmed=true;
    for(const key of ["recast42","mint43","store41","confirm41","barrel41","attention27","ticks27","heal25","hurt25","absorb25"])warm("./art/"+key+".mp3");
    for(const id of ["v72","v73","v74","v75",114])warm("./voices/"+id+".mp3");
  }
}
function note(
  f,
  d = 0.24,
  type = "sine",
  gain = 0.08,
  t = 0,
  end = null,
  bus = "sfx",
) {
  if (!ac || !vol.sound || !vol[bus]) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    s = ac.currentTime + t;
  o.type = type;
  o.frequency.setValueAtTime(f, s);
  if (end) o.frequency.exponentialRampToValueAtTime(end, s + d);
  o.connect(g);
  g.connect(ac.destination);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(
    (gain * vol[bus]) / 100,
    s + Math.min(d * 0.18, 0.064),
  );
  g.gain.exponentialRampToValueAtTime(0.0001, s + d);
  o.start(s);
  o.stop(s + d + 0.02);
}
function rustle(d = 0.17, hz = 3100, amp = 0.09, delay = 0, bus = "sfx") {
  if (!ac || !vol.sound || !vol[bus]) return;
  const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * d), ac.sampleRate),
    arr = b.getChannelData(0);
  for (let j = 0; j < arr.length; j++) arr[j] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain(),
    s = ac.currentTime + delay;
  src.buffer = b;
  f.type = "bandpass";
  f.frequency.setValueAtTime(hz, s);
  f.frequency.exponentialRampToValueAtTime(hz * 0.25, s + d);
  src.connect(f);
  f.connect(g);
  g.connect(ac.destination);
  g.gain.setValueAtTime(0, s);
  g.gain.linearRampToValueAtTime((amp * vol[bus]) / 100, s + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, s + d);
  src.start(s);
}
import clips from "./voices.js";
let current;
const voices = new Set(), activeLines=new Map();
let lineNumber=0;
export function warmImpacts(heroes){
  if(!ac || !vol?.sound)return;
  if(heroes.includes(103))for(const id of [119,121,"bar2","bar3","bar4"])warm("./voices/"+id+".mp3");
  for(const hero of heroes){
    const id=clips[hero]?.["受伤时"];
    if(id!=null)warm("./voices/"+id+".mp3");
  }
}
// Keep a short lead before the first audible sample, without touching the assets.
const leadCache=new WeakMap();
function onset(buf){
  if(leadCache.has(buf))return leadCache.get(buf);
  let first=Infinity;
  for(let c=0;c<buf.numberOfChannels;c++){
    const data=buf.getChannelData(c), end=Math.min(data.length,Math.floor(buf.sampleRate*.22));
    for(let i=0;i<end;i++)if(Math.abs(data[i])>.003){first=Math.min(first,i);break}
  }
  const offset=Number.isFinite(first)?Math.max(0,first/buf.sampleRate-.009):0;
  leadCache.set(buf,offset);
  return offset;
}
export function warmVoices(heroes){
  if(!ac || !vol.sound) return;
  for(const key of ["forge32","hurt25","absorb25","first25","spell0","spell1","spell2","spell3"])warm("./art/"+key+".mp3");
  const banks=heroes.map(h=>clips[h]||{});
  const paths=new Set(banks.map(b=>b["受伤时"]).filter(id=>id!=null));
  for(const bank of banks)for(const id of Object.values(bank))paths.add(id);
  const ids=[...paths];
  // Keep the current match hot without decoding the entire roster.
  for(const path of hot.keys())if(path.startsWith("./voices/")&&!paths.has(Number(path.slice(9,-4)))&&!paths.has(path.slice(9,-4)))hot.delete(path);
  async function worker(){
    while(ids.length && inBattle())await warm("./voices/"+ids.shift()+".mp3");
  }
  for(let i=0;i<5;i++)worker();
}
const players = new Set();
function gain(a, to, ms) {
  const start = performance.now(),
    from = a.volume;
  cancelAnimationFrame(a.frame);
  function adjust(now) {
    const u = Math.max(0, Math.min(1, (now - start) / ms));
    a.volume = Math.min(
      1,
      Math.max(0, from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * u))),
    );
    if (u < 1) a.frame = requestAnimationFrame(adjust);
    else if (!to && a !== current) {
      a.pause();
      players.delete(a);
    }
  }
  a.frame = requestAnimationFrame(adjust);
}
function mix(ms = 420) {
  for (const a of players)
    gain(
      a,
      a === current && vol?.sound ? vol.bgm * (voices.size ? 0.004 : 0.009) * (a.key==="war40" ? .78 : 1) : 0,
      ms,
    );
}
// Overlap the final phrase with the intro. At wrap the next sample
// follows the intro exactly, without relying on media timeupdate events.
function loopBuffer(buffer) {
  const n = buffer.length,
    k = Math.min(Math.floor(n / 4), Math.floor(buffer.sampleRate * 1.4));
  const out = ac.createBuffer(
    buffer.numberOfChannels,
    n - k,
    buffer.sampleRate,
  );
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const src = buffer.getChannelData(ch),
      dest = out.getChannelData(ch);
    dest.set(src.subarray(k));
    for (let j = 0; j < k; j++) {
      const phase = ((j / (k - 1)) * Math.PI) / 2;
      dest[n - 2 * k + j] =
        src[n - k + j] * Math.cos(phase) + src[j] * Math.sin(phase);
    }
  }
  return out;
}
const prepared=new Map();
const inBattle=()=>["opening40","play","war40"].includes(theme);
function prepare(key){
  if(!ac)return;
  if(!prepared.has(key)){
    const load=fetch("./art/"+key+".mp3").then(r=>{
      if(!r.ok)throw Error(key);
      return r.arrayBuffer();
    }).then(bytes=>ac.decodeAudioData(bytes)).then(buf=>
      key==="opening40" || key==="victory40" ? buf : loopBuffer(buf)
    ).catch(()=>null);
    prepared.set(key,load);
  }
  return prepared.get(key);
}
export function battleMusic(war,left,resumed=false){
  if(war)musicTheme("war40");
  else if(!inBattle() || theme==="war40")musicTheme(resumed?"play":"opening40");
  if(!vol?.sound || !vol.bgm)return;
  if(!war && left<=16)prepare("war40");
  if(vol.bgm && theme!=="victory40")prepare("victory40");
}
function classicAfter(track){
  if(current===track && theme==="opening40" && !track.paused)musicTheme("play");
}
async function startTrack() {
  const key=theme, url="./art/"+key+".mp3";
  const opening=key==="opening40", loop=!opening && key!=="victory40";
  const track={key,volume:0};
  current=track;
  try{
    const buffer=await prepare(key);
    if(track!==current)return;
    prepared.delete(key);
    if(!buffer)throw Error("stream");
    const node=ac.createGain();
    node.gain.value=0;node.connect(ac.destination);
    let source,startedAt=0,offset=0,transition;
    Object.defineProperty(track,"volume",{get:()=>node.gain.value,set:v=>node.gain.value=v});
    track.paused=true;
    track.play=async()=>{
      if(!track.paused || track.finished)return;
      source=ac.createBufferSource();source.buffer=buffer;source.loop=loop;
      source.connect(node);
      const playing=source;
      source.onended=()=>{
        if(track.paused || playing!==source || track!==current)return;
        if(opening)classicAfter(track);
        else if(!loop)track.finished=true;
      };
      startedAt=ac.currentTime;track.paused=false;
      source.start(0,offset);
      // Audio-clock cue accounts for the opening's 1.42 s silent tail plus the crossfade.
      if(opening){
        transition=ac.createBufferSource();
        transition.buffer=ac.createBuffer(1,1,ac.sampleRate);
        transition.connect(node);
        transition.onended=()=>{if(playing===source)classicAfter(track)};
        transition.start(startedAt+Math.max(0,buffer.duration-offset-2.85));
      }
    };
    track.pause=()=>{
      if(track.paused)return;
      track.paused=true;
      offset+=ac.currentTime-startedAt;
      offset=loop?offset%buffer.duration:Math.min(offset,buffer.duration);
      if(transition){transition.onended=null;transition.stop();transition.disconnect()}
      source.onended=null;source.stop();source.disconnect();
    };
    if(vol.sound&&vol.bgm)track.play();
    players.add(track);
  }catch{
    if(track!==current)return;
    const a=new Audio(url);
    a.loop=loop;a.volume=0;a.key=key;
    if(opening){
      a.ontimeupdate=()=>{if(a.duration-a.currentTime<=2.85)classicAfter(a)};
      a.onended=()=>{if(current===a && theme===key)musicTheme("play")};
    }
    current=a;players.add(a);
    if(vol.sound&&vol.bgm)a.play().catch(()=>{});
  }
  if(opening)prepare("play");
  mix(key==="victory40"?350:key==="war40"?700:1450);
}
export function musicTheme(m) {
  if(m===theme)return;
  theme=m;
  if(m==="home" || m==="draft")hush();
  if(m==="home" || m==="finish" || m==="draft")prepared.clear();
  if(m==="victory40" || m==="war40"){
    for(const k of prepared.keys())if(k!==m && !(m==="war40" && k==="victory40"))prepared.delete(k);
  }
  if(m==="draft" && vol?.sound && vol.bgm)prepare("opening40");
  syncMusic();
  if(ac && !warmed){
    warmed=true;
    for(const key of ["recast42","mint43","store41","confirm41","barrel41","attention27","ticks27","heal25","hurt25","absorb25"])warm("./art/"+key+".mp3");
    for(const id of ["v72","v73","v74","v75",114])warm("./voices/"+id+".mp3");
  }
}
function syncMusic() {
  if (!vol) return;
  if (!vol.sound || !vol.voice) hush();
  if(!vol.sound||!vol.sfx)stopTicks();
  for(const v of voices)if(!v.fading){
    if(v.gainNode)v.gainNode.gain.value=vol.voice/100;
    if(v.audio)v.audio.volume=vol.voice/100;
  }
  if (!vol.sound || !vol.bgm) {
    current?.pause?.();
    mix(300);
    return;
  }
  if (current?.key !== theme) startTrack();
  else {
    if (current.paused) current.play().catch(() => {});
    mix();
  }
}
function hush(){
  for(const v of voices){ v.source?.stop(); v.audio?.pause(); cancelAnimationFrame(v.frame); }
  voices.clear();
  activeLines.clear();
}
function playLine(hero,id,boost=1){
  lastPlayed.set(hero,({v39:"v129",v58:"v184",v82:"v144"})[id]||id);
  const url="./voices/"+id+".mp3";
  const v={hero,order:++lineNumber};
  voices.add(v);
  function finish(){
    if(!voices.delete(v))return;
    if(activeLines.get(hero)===v)activeLines.delete(hero);
    v.gainNode?.disconnect();
    if(!voices.size)mix(550);
  }
  v.finish=finish;
  function fadeLine(old){
    if(old.fading)return;
      old.fading=true;
      if(old.source){
        const t=ac.currentTime, level=old.gainNode.gain;
        level.setValueAtTime(level.value,t);
        level.linearRampToValueAtTime(0,t+.26);
        old.source.stop(t+.27);
      }else{
        const start=performance.now(), level=old.audio.volume;
        const fade=now=>{
          if(!voices.has(old))return;
          const f=Math.min(1,Math.max(0,1-(now-start)/260));
          old.audio.volume=level*f;
          if(f)old.frame=requestAnimationFrame(fade);
          else {old.audio.pause();old.finish()}
        };
        old.frame=requestAnimationFrame(fade);
      }
  }
  function begin(){
    if(!voices.has(v))return false;
    v.started=true;
    // One independent channel per hero. Only replace a line once its successor starts.
    const old=activeLines.get(hero);
    if(old && old.order>v.order)fadeLine(v);
    else{
      activeLines.set(hero,v);
      if(old && old!==v)fadeLine(old);
    }
    mix(150);
    return true;
  }
  function fallback(){
    if(!voices.has(v))return;
    const a=v.audio=new Audio(url);
    a.volume=Math.min(1,vol.voice/100*boost);
    a.onplaying=()=>{if(!v.started)begin()};
    a.onended=a.onerror=finish;
    a.play().catch(finish);
  }
  if(!ac)return fallback();
  warm(url).then(buf=>{
    if(!buf)return fallback();
    if(!voices.has(v))return;
    const src=v.source=ac.createBufferSource(), gain=v.gainNode=ac.createGain();
    gain.gain.value=vol.voice/100*boost;
    src.buffer=buf;
    src.connect(gain);gain.connect(ac.destination);
    src.onended=finish;
    src.start(0,onset(buf));
    begin();
  });
}
const rotation = new Map(), lastPlayed=new Map();
export function cycleVoice(hero, ids, avoid) {
  const state=rotation.get(hero) || {bag:[]};
  if(!state.bag.length){
    const bag=state.bag=ids.slice();
    for(let i=bag.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [bag[i],bag[j]]=[bag[j],bag[i]];
    }
    if(bag.length>1 && bag.at(-1)===state.last)
      [bag[0],bag[bag.length-1]]=[bag.at(-1),bag[0]];
    rotation.set(hero,state);
  }
  const bag=state.bag;
  if(avoid && bag.at(-1)===avoid){
    const alt=bag.findIndex(id=>id!==avoid && id!==state.last);
    if(alt>=0)[bag[alt],bag[bag.length-1]]=[bag.at(-1),bag[alt]];
    else bag.push(ids.find(id=>id!==avoid && id!==state.last) || ids.find(id=>id!==avoid));
  }
  return state.last=bag.pop();
}
export function say(hero, key, important = false) {
  if (!vol?.sound || !vol.voice) return;
  const bank = clips[hero];
  if (!bank) return;
  const ids = Object.entries(bank)
    .filter(([k]) => (key==="随机牌" ? /^牌[0-9]+$/.test(k) : key instanceof RegExp ? key.test(k) : k === key))
    .map((x) => x[1]);
  if (!ids.length) return;
  playLine(hero,key==="随机牌" ? cycleVoice(hero,ids,lastPlayed.get(hero)) : ids[Math.floor(Math.random()*ids.length)],key==="受伤时"?1.25:1);
}
function music() {
  rustle(3, 710, 0.026, 0, "ambient");
  seq = setTimeout(music, 6500);
}
for (const event of ["pointerdown", "touchend", "pageshow", "visibilitychange"])
  addEventListener(
    event,
    () => {
      if (ac && ac.state !== "running" && !document.hidden)
        ac.resume().catch(() => {});
    },
    { passive: true },
  );

function paper(touch=false){

  const pitch=.93+Math.random()*.14;
  rustle(touch?.115:.23,3600*pitch,touch?.31:.44);
  rustle(touch?.08:.16,1420*pitch,touch?.25:.38,touch?.022:.052);
  if(!touch){
    rustle(.09,4900*pitch,.18,.084);
    note(182*pitch,.105,"sine",.125,.071,74);
  }
}
const cues=new Map();
export function sample(key){
  if(!vol?.sound || !vol.sfx)return;
  const path="./art/"+key+".mp3";
  if(!ac)return;
  if(hot.has(path))cues.set(key,hot.get(path));
  if(!cues.has(key))cues.set(key,fetch(path).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)));
  cues.get(key).then(buf=>{
    if(!vol.sound || !vol.sfx)return;
    const src=ac.createBufferSource(),amp=ac.createGain();
    src.buffer=buf; amp.gain.value=vol.sfx/100*(key==="attention27"?1.42:key==="forge32"?1.15:1);src.connect(amp).connect(ac.destination);src.start(0,["mint43","store41","confirm41","barrel41","hurt25","heal25","absorb25"].includes(key)?onset(buf):0);
  }).catch(()=>{cues.delete(key);const a=new Audio(path);a.volume=vol.sfx/100;a.play().catch(()=>{})});
}
export function sound(f,delay=0) {
  if(f==="slide51"){
    const pitch=.95+Math.random()*.1;
    rustle(.17,4400*pitch,.76,delay);
    rustle(.135,1800*pitch,.56,delay+.026);
    rustle(.08,5200*pitch,.32,delay+.079);
    return;
  }
  if(f==="silent26")return;
  if(f==="hit"||f==="absorb"||f==="heal")return sample(({hit:"hurt25",absorb:"absorb25",heal:"heal25"})[f]);
  if(f==="moveCard"){
    paper(true);
    return;
  }
  if(f==="deal"||f==="bounty")return;
  if(f==="touchCard")return paper(true);
  if(f==="card"||f==="counter")return paper();
  if(f==="curtainCall"){
    note(144,.68,"sine",.15,0,65);
    [440,659,880].forEach((hz,i)=>note(hz,.7,"sine",.075,i*.115));
    return;
  }
  if (f === "correct" || f === "wrong") {
    (f === "correct" ? [554, 830, 1108] : [330, 196, 130]).forEach((hz, j) =>
      note(hz, 0.28, "triangle", 0.22, 0.09 * j),
    );
    return;
  }
  if (f === "beat") {
    note(155, 0.18, "sine", 0.25, 0, 52);
    rustle(0.12, 550, 0.09);
    return;
  }
  if (f === "clap") {
    rustle(0.22, 3600, 0.36);
    note(236, 0.24, "triangle", 0.24, 0.01, 61);
    note(1500, 0.42, "sine", 0.095, 0.035);
    return;
  }
  if(f==="recast")return; // Impact sound follows the displayed card.
  if (f === "click") {
    note(500, 0.09, "triangle", 0.11, 0, 970);
    return;
  }
  if (f === "tick") {
    note(960, 0.1);
    return;
  }
  if (f === "slash") {
    paper();
    rustle(0.25, 6200, 0.37);
    note(740, 0.23, "triangle", 0.16, 0.01, 2010);
    note(1920, 0.38, "sine", 0.055, 0.12, 1690);
    return;
  }
  if (f === "draw" || f === "drop" || f === "plant") {
    paper();
    rustle(.15,2250,.21,.113);
    return;
  }
  if (f === "coin" || f === "equip") {
    [1480, 2110, 2880].forEach((n, j) => note(n, 0.35, "sine", 0.14, j * 0.07));
    return;
  }
  if (f === "death" || f === "dying") {
    note(210, 0.65, "triangle", 0.3, 0, 42);
    rustle(0.7, 840, 0.42);
    return;
  }
  if (f === "block") {
    note(1780, 0.55, "sine", 0.12);
    rustle(0.2, 5600, 0.19);
    return;
  }
  let melody =
    f === "win"
      ? [392, 493, 587, 784, 987]
      : f === "lose"
        ? [330, 262, 220, 147]
        : f === "turn"
          ? [392, 587]
          : [494, 740, 988];
  melody.forEach((n, j) => note(n, 0.55, "sine", 0.085, j * 0.093));
}

let shopBuffer;
export async function purchaseSound(opening=false){
  if(!vol?.sound||!vol.sfx)return;
  const url="./art/purchase.mp3";
  try{
    if(!ac)throw Error();
    shopBuffer??=fetch(url).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b));
    const buffer=await shopBuffer;
    if(!vol.sound || !(opening?theme==="draft":inBattle()))return;
    const player=ac.createBufferSource(),gain=ac.createGain();
    player.buffer=buffer;
    gain.gain.value=vol.sfx/100;
    player.connect(gain).connect(ac.destination);
    player.start();
  }catch{
    shopBuffer=null;
    const a=new Audio(url);
    a.volume=vol.sfx/100;
    a.play().catch(()=>{});
  }
}
