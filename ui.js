import {boardFit,boardPoint} from "./viewport.js";
import {breakdown,settle,exportPoints,importPoints} from "./points.js";
import { purchaseSound, sample, warmVoices, warmImpacts } from "./sound.js";
import { heroFX, configureCue, voiceEvent } from "./signature.js";
import { table } from "./board.js";
import { handSign, reveal, gestures, duelSeats } from "./duel.js";
import {
  H,
  M,
  herb,
  book,
  deck,
  asset,
  runes,
  runeText,
  spells,
  spellText,
  goals,
} from "./data.js";
import {
  create, luxPoints, result,
  actionSeat,
  play,
  maxLife, healLimit,
  dmg, forged, weaponStats,
  reach,
  distance,
  attacks, fixedSlot, bonusShield, shields, weaponSlash,
  canRecast,
  mystLimit,
  handLimit,
  useLimit,
  name,
  stock,
  rune,
} from "./engine.js";
import { begin, end, spots } from "./scene.js";
import { say, sound, soundOn, musicTheme, battleMusic, tickLast, stopTicks } from "./sound.js";
const el = (id) => document.getElementById(id);
const world = el("world"),
  content = el("content"),
  topbar = el("top"),
  modal = el("layer"),
  tip = el("tip"),
  floating = el("float");
const read = (k, def) => {
  try {
    return JSON.parse(localStorage.getItem("arena1." + k)) ?? def;
  } catch {
    return def;
  }
};
const set = (k, v) => {
  try {
    if (v == null) localStorage.removeItem("arena1." + k);
    else localStorage.setItem("arena1." + k, JSON.stringify(v));
  } catch {
    notify("浏览器存储不可用，此局暂时无法保存");
  }
};
let cfg = {
    sound: true,
    speed: 1,
    eco: navigator.maxTouchPoints>0 && matchMedia("(any-pointer:coarse)").matches,
    level: 0,
    scenery: 3,
    bgm: 34,
    voice: 82,
    sfx: 70,
    ambient: 50,
    ...read("cfg", {}),
  },
  // The former 3x setting is now 2.5x.
  speedMigrated=cfg.speed===3&&(cfg.speed=2.5),
  page = "home",
  g,
  me,
  it,
  input,
  journal,
  seq = 0,
  autoT,
  clock,
  started,
  limit,
  paused = 0,
  pausedAt,
  waiting = false,
  picked = [],
  armed = null,
  filters = "全部",
  selected = 0,
  zoom,
  resumeLimit = null,
  toastT,
  drag,
  glowT,
  underlay,
  ghost = false;
let responseDue = false,
  spec = false,
  video = false,
  backtrack = null;
const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const ico = {
  home: '<path d="M3 11l9-8 9 8M5 10v11h5v-7h4v7h5V10"/>',
  recast:
    '<path d="M20 10a8 8 0 0 0-14-3L3 10m0 0V4m0 6h6m-5 4a8 8 0 0 0 14 3l3-3m0 0v6m0-6h-6" />',
  play: '<path d="M8 4L21 12 8 20Z" fill="currentColor"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 4q8 8 0 16"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  back: '<path d="M19 5L5 19M5 5l14 14"/>',
  book: '<path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14M5 9l4 .5m6 0 4-.5M5 13l4 .5m6 0 4-.5"/>',
  gear: '<path d="m9 4 1-2h4l1 2 2 1 2-.3 2 3.4-1.5 2v3.8l1.5 2-2 3.4-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2-3.4 1.5-2v-3.8L3 8.1l2-3.4L7 5Z"/><circle cx="12" cy="12" r="3.7"/>',
  hero: '<path d="M3 6l3 1 1-2 5-2 5 2 1 2 3-1-2 6v5l-5 4v-7l4-4-6 2-6-2 4 4v7l-5-4v-5Z"/>',
  cards:
    '<rect x="7" y="3" width="13" height="18" rx="2" transform="rotate(12 14 12)"/><path d="m4 18-2-13 5-.6m7 4-3 3 2 4 3-3z"/>',
  log: '<path d="M4 5h16M4 12h16M4 19h16"/>',
  pause: '<path d="M10 5 3 12l7 7M4 12h11a6 6 0 0 1 6 6" stroke-linecap="round"/>',
  sword:
    '<path d="M4 21 17 8l3-5-5 2L3 18m2-6 7 7m8 2L7 8 4 3l5 2 12 13m-2-6-7 7" />',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
};
const I = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  (ico[k] || "") +
  "</svg>";
const btn = (id, t, cls = "") =>
  '<button class="btn ' + cls + '" data-do="' + id + '">' + t + "</button>";
const round = (id, t, k) =>
  '<button aria-label="' +
  t +
  '" title="' +
  t +
  '" class="round" data-do="' +
  id +
  '">' +
  I(k || id) +
  "</button>";
const sign = (n, v = "") => '<span class="tag ' + v + '">' + n + "</span>";
const type = (x) =>
  x?.type === "武器" || x?.type === "防具" ? "装备" : x?.type;
// Portrait landmarks in a 170 x 238 card reference. Keep the title and rules outside the crop.
const faces = {
  87: [81, 45],
  88: [113, 69],
  89: [63, 56],
  90: [92, 52],
  91: [108, 49],
  92: [86, 56],
  93: [98, 40],
  94: [110, 54],
  95: [77, 57],
  96: [101, 54],
  98: [85, 80, 64],
  99: [134, 78, 50],
  100: [106, 53],
  101: [81, 54],
  102: [142, 85, 49],
  103: [91, 48, 39],
  104: [126, 116, 34],
  105: [84, 56],
  106: [94, 58],
  108: [137, 76],
  109: [76, 54],
  110: [96, 72, 97],
  111: [93, 54],
};
function faceVars(id) {
  const [x, y, w = 43] = faces[id] || [85, 70];
  return (
    "--portraitZoom:" +
    17000 / w +
    "%;--portraitX:" +
    (100 * (Math.max(6 + w / 2, Math.min(x, 164 - w / 2)) - w / 2)) /
      (170 - w) +
    "%;--portraitY:" +
    (100 * (Math.max(28 + w / 2, Math.min(y, 133 - w / 2)) - w / 2)) /
      (238 - w) +
    "%;"
  );
}
// Face centre, relative face area and source aspect ratio of the clean illustrations.
const focus = {
87:[51,18,221,1.78],88:[63,39,221,1.70],89:[41,27,277,2],90:[50,12,265,1.79],
91:[70,26,216,1.70],92:[49,30,240,2],93:[59,14,265,1.78],94:[72,22,197,1.7],
95:[50,20,255,1.69],96:[59,20,205,1.63],98:[66,30,138,1.64],99:[55,29,237,2.17],
100:[60,25,172,1.65],101:[48,23,212,1.7],102:[73,23,238,1.71],103:[68,24,185,1.66],
104:[65,59,145,1.86],105:[74,20,259,1.78],106:[60,19,182,1.78],108:[52,25,170,1.69],
109:[45,25,262,1.73],110:[64,37,142,2],111:[52,26,214,1.69],120:[78,35,235,1.636]
};
function artStyle(id){
 if(!focus[id])return faceVars(id);
 const [x,y,z,ratio]=focus[id];
 const align=(a,m,center)=>Math.min(100,Math.max(0,(a*m-center*100)/(m-100)));
 const wide=ratio*125/1.17;
 return "--artX:"+align(x,wide,50)+"%;--artY:"+align(y,125,34)+"%;--faceX:"+align(x,z*ratio,50)+"%;--faceY:"+align(y,z,40)+"%;--zoomFace:"+z+"%;";
}
const crop = (id, h = false, extra = "") =>
  '<span class="pic original ' +
  (h ? (focus[id]?"heroArt cleanArt ":"heroArt ") : "itemArt ") +
  extra +
  " art" +
  id +
  '" style="background-image:url(' +
  asset(id) +
  ");" +
  (h ? artStyle(id) : "") +
  '"></span>';
const portrait = (p) => crop(p.hero, true);
const heroCard = (id) => {
  let h = H[id];
  return (
    '<article class="paper heroPaper"><div class="illustration">' +
    crop(id, true) +
    "<strong>" +
    h.job +
    "</strong><b>♥ ♥ ♥ ♥</b></div><h2>" +
    h.title +
    " · " +
    h.n +
    '</h2><div class="rulesText">' +
    h.skills
      .map(
        ([t, k, d]) =>
          "<p><b>" +
          esc(t) +
          "</b> " +
          (k ? sign(k, k === "大招" ? "ult" : "") : "") +
          " " +
          (page === "match" ? rich(d) : d) +
          "</p>",
      )
      .join("") +
    "</div></article>"
  );
};
function isCard(c) {
  return c && M[c.id];
}
function forgePlus(c,stat){
  const n=forged(c,stat);
  return n ? '<em class="forgePlus">+'+n+'</em>' : "";
}
function mystCard(c) {
  let m = M[c.id],
    col = c.color || m.copies[0] || "混";
  return (
    '<article class="paper itemPaper c' +
    col +
    '"><div class="illustration">' +
    crop(c.id) +
    "<strong>" +
    m.type +
    "</strong><b>" +
    (col==="混"?"金":col) +
    "</b></div><h2>" +
    m.n +
    '</h2><div class="rulesText">' +
    (m.atk
      ? "<h4>伤害 " +
        m.atk +
        forgePlus(c,"攻") +
        "　攻击距离 " +
        m.range +
        forgePlus(c,"距") +
        "</h4>"
      : "") +
    "<p>" +
    brief(m.text) +
    "</p>" +
    (c.faded
          ? "<b>保护已消耗</b>"
          : "") +
    "</div></article>"
  );
}
const tagCard = (c) =>
  'data-card="' +
  c.id +
  "_" +
  c.color +
  "_" +
  (c.faded ? 1 : 0) +
  "_" +
  (c.broken ? 1 : 0) +
  "_" +
  (c.forge || "") +
  '"';
function handHTML(key) {
  const kind = key === "杀" ? "red" : key === "闪" ? "blue" : "wild";
  return (
    '<span class="handFace ' +
    kind +
    '"><span class="ink"></span><i>' +
    key +
    "</i><small><b></b>1</small></span>"
  );
}
const effects = {
  4: "夺牌",
  6: "强化杀",
  8: "防御",
  10: "夺牌",
  12: "摸牌",
  13: "救援",
  15: "多目标",
  16: "伤害",
  18: "回复",
  21: "回复／加伤",
  24: "穿透",
  25: "复活",
  26: "分牌",
  28: "选牌",
  30: "摸牌",
  32: "强化／杀",
  34: "回复／伤害",
  36: "伤害",
  38: "减伤",
  40: "破防",

  44: "加伤",
  45: "摸牌",
  48: "反制",
  52: "强制命中",
  53: "伤害",
  55: "弃牌",
  59: "弃牌",
  61: "回复",
  62: "伤害",
  64: "回复／代价",
  68: "强化",
  72: "借刀",
  74: "追击",
  75: "夺牌",
  77: "连杀",
  121:"护盾",122:"重伤",123:"判定",
  97: "伤害",
  112: "摸牌",

};
const smallCard = (c) =>
  '<span class="mini c' +
  c.color +
  (c.copy ? " copy" : "") +

  '" ' +
  tagCard(c) +
  ">" +
  crop(c.id) +
  "<i>" +
  (c.color==="混"?"金":c.color) +
  "</i><b>" +
  M[c.id].n +
  '</b><span class="kindTag">' +
  M[c.id].type +
  '</span><span class="effectTag">' +
  (effects[c.id] || "功能") +
  "</span></span>";
const spellImage = (i, detail = spellText[i]) =>
  '<span data-hint="' +
  esc(spells[i] + " · " + detail) +
  '" class="spell s' +
  i +
  '"><img src="art/' +
  spells[i] +
  (i === 0 ? ".jpg" : ".png") +
  '" alt="' +
  spells[i] +
  '"></span>';
// Single, centred glyphs share one coordinate system in draft and combat.
const runeShapes=[
  '<path d="M50 88C41 77 7 58 7 34C7 9 39 5 50 27C61 5 93 9 93 34C93 58 59 77 50 88Z"/>',
  '<path d="M50 6L59 21L56 24L62 33L55 41L60 48L54 57L61 64L50 78L39 64L46 57L40 48L45 41L38 33L44 24L41 21Z"/>'+[1,-1].map(k=>'<path transform="translate('+(k<0?100:0)+' 0) scale('+k+' 1)" d="M31 26L21 45L26 57L34 61L31 48L40 58L39 68L47 76L45 94L38 80L27 82L18 73L13 74L7 55L12 39L22 33L15 45L17 54L19 40Z"/>').join(""),
  '<path d="M48 5L56 17L58 28L78 39L70 46L55 43L39 24ZM35 24L47 43L45 49L32 41L27 30ZM19 35L30 43L24 47L16 41ZM21 49L43 56L48 75L57 85L48 95L40 88L34 69L17 54ZM53 54L62 49L83 52L77 60L61 60ZM57 65L72 65L58 82L53 75Z"/>',
  '<path d="M50 4L56 18L50 36L44 18ZM9 17L22 18L36 15L41 22L31 31ZM91 17L78 18L64 15L59 22L69 31ZM16 34L32 39L34 46L44 52L35 57L29 54L18 59L24 45ZM84 34L68 39L66 46L56 52L65 57L71 54L82 59L76 45ZM36 57L46 63L50 72L54 63L64 57L56 80L50 96L44 80Z"/>',
  '<g fill="none" stroke="currentColor" stroke-width="6.4" transform="rotate(-42 50 50)"><ellipse cx="50" cy="50" rx="25" ry="44"/><ellipse cx="50" cy="50" rx="13" ry="43"/><path d="M26 23Q2 48 24 77M74 23Q98 48 76 77M50 25V66"/></g>'
];
const runeImage=i=>'<span data-hint="'+esc(runes[i]+" · "+runeText[i])+'" class="rune glyph27 r'+i+'"><svg viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">'+runeShapes[i]+'</svg></span>';
const hp = (p) =>
  '<span role="meter" aria-label="生命值" aria-valuemin="0" aria-valuenow="' +
  p.hp +
  '" aria-valuemax="' +
  maxLife(p) +
  '" class="healthStrip ' +
  (p.hp >= 3 ? "healthy" : p.hp === 2 ? "worn" : "critical") +
  '">' +
  '<i class="full"></i>'.repeat(Math.max(0,p.hp)) +
  '<i class="barrier"></i>'.repeat(shields(p)) +
  '<i class="empty"></i>'.repeat(Math.max(0,healLimit(p)-p.hp)) +
  '<i class="fractured34" aria-label="破碎血槽，无法回复"></i>'.repeat(p.fractures||0) +
  "</span>";
function stand(p) {
  if (p.dead) return '<span class="buried">' + name(p) + "</span>";
  const ult = H[p.hero].skills.find((o) => o[1] === "大招");
  const turnMessage = input?.who === p.id && p.id !== 0 ? turnLabel(input) : "";
  return (
    '<div class="standFrame">' +
    portrait(p) +
    (turnMessage ? '<div class="seatTurn" data-turn="' + turnMessage + '">' + turnMessage + "</div>" : "") +
    '<div class="standCaption">' +
    (ult
      ? '<i class="ultLamp ' +
        (p.ult ? "spent" : "ready") +
        '" role="img" aria-label="' +
        esc(ult[0]) +
        (p.ult ? "已用" : "可用") +
        '"></i>'
      : "") +
    "<strong>" +
    name(p) +
    "</strong></div>" +
    manaStrip(p) +
    hp(p) +
    (p.id ? inventory(p) : "") +
    "</div>"
  );
}
function manaStrip(p) {
  const cap = g.active === p.id ? useLimit(p) : useLimit({ ...p, more: 0 }),
    left = Math.max(0, cap - (g.active === p.id ? p.spent : 0));
  return (
    '<div class="manaStrip" data-hint="神秘牌剩余次数 ' +
    left +
    " / " +
    cap +
    '">' +
    Array.from(
      { length: cap },
      (_, i) => '<i class="' + (i < left ? "full" : "") + '"></i>',
    ).join("") +
    "</div>"
  );
}
let rotated=false,fitFrame;
const phoneMedia=matchMedia("(pointer: coarse), (any-pointer: coarse) and (max-width: 1100px)");
function fit() {
  const phone=phoneMedia.matches;
  const css=getComputedStyle(document.documentElement);
  const safe=side=>phone?parseFloat(css.getPropertyValue("--safe-"+side))||0:0;
  const v=phone?window.visualViewport:null;
  const view=boardFit(v?.width||innerWidth,v?.height||innerHeight,
    {left:safe("left"),right:safe("right"),top:safe("top"),bottom:safe("bottom")},phone);
  rotated=view.rotated;zoom=view.scale;
  document.body.classList.toggle("phone57",phone);
  document.body.classList.toggle("turned57",rotated);
  world.style.left=(view.x+(v?.offsetLeft||0))+"px";
  world.style.top=(view.y+(v?.offsetTop||0))+"px";
  world.style.transform="translate(-50%,-50%) "+(rotated?"rotate(90deg) ":"")+"scale("+zoom+")";
  document.body.style.setProperty("--zoom",zoom);
}
function scheduleFit(){
  cancelAnimationFrame(fitFrame);fitFrame=requestAnimationFrame(fit);
}
fit();
addEventListener("resize",scheduleFit);
addEventListener("pageshow",scheduleFit);
window.visualViewport?.addEventListener("resize",scheduleFit);
window.visualViewport?.addEventListener("scroll",scheduleFit);
phoneMedia.addEventListener?.("change",scheduleFit);
function notify(t) {
  el("toast").textContent = t;
  el("toast").classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => el("toast").classList.remove("on"), 2850);
}
// Reduce visual samples without slowing decisions, audio or animation completion.
const frameDefaults=new WeakMap();
function sampleFrames(anim){
  const e=anim.effect;if(!e?.getTiming)return;
  if(!cfg.eco){if(frameDefaults.has(e)){e.updateTiming({easing:frameDefaults.get(e)});frameDefaults.delete(e)}return}
  if(frameDefaults.has(e))return;
  const t=e.getTiming();
  if(!Number.isFinite(t.duration)||t.duration<40)return;
  frameDefaults.set(e,t.easing);
  e.updateTiming({easing:"steps("+Math.max(1,Math.round(t.duration*.03))+",end)"});
}
// Script animations and transitions never fire animationstart, so sample them too.
const nativeAnimate=Element.prototype.animate;
Element.prototype.animate=function(...args){const anim=nativeAnimate.apply(this,args);sampleFrames(anim);return anim};
document.addEventListener("transitionrun",ev=>{
  if(cfg.eco&&ev.target.getAnimations)for(const a of ev.target.getAnimations())sampleFrames(a);
},true);
document.addEventListener("animationstart",ev=>{
 if(cfg.eco&&ev.target.getAnimations)for(const a of ev.target.getAnimations())sampleFrames(a);
},true);
function syncSpeed43(){
  const button=topbar.querySelector('[data-do="speed"]');
  if(button)button.textContent=cfg.speed+"倍";
}
function top() {
  const tools =
    (page === "match"
      ? round("log", "对局记录","clock") +
        round("pause", "选项","log") +
        btn("speed", cfg.speed + "倍", "tiny")
      : page==="draft" ? '<button class="draftExit40" data-do="home">'+I("home")+'回到主界面</button>' : "") +
    btn("eco",cfg.eco?"30帧 ✓":"30帧","tiny")+
    round(
      "sound",
      cfg.sound ? "关闭声音" : "开启声音",
      cfg.sound ? "sound" : "mute",
    ) +
    round("full", "切换全屏");
  topbar.innerHTML = '<button class="round menuHandle" type="button" aria-label="选项" aria-controls="gameTools" aria-expanded="false"><i></i></button><div id="gameTools" hidden>'+tools+'</div>';
}
function toggleTools(show) {
  const box = el("gameTools");
  if (!box) return;
  box.hidden = !show;
  topbar.querySelector(".menuHandle").setAttribute("aria-expanded",String(show));
}
topbar.addEventListener("click", e=>{
  if(e.target.closest(".menuHandle")){
    e.stopPropagation();
    toggleTools(el("gameTools").hidden);
  }
});
document.addEventListener("click", e=>{
  if(!e.target.closest(".menuHandle")) toggleTools(false);
},true);
document.addEventListener("keydown", e=>{
  if(e.key==="Escape" && el("gameTools") && !el("gameTools").hidden){
    e.stopImmediatePropagation();
    toggleTools(false);
    topbar.querySelector(".menuHandle").focus();
  }
},true);
function freezeClocks(){
  document.querySelectorAll(".seatTime i,.pickClock i").forEach(n=>n.getAnimations().forEach(a=>a.pause()));
}
// Decision journals started before 58.1 keep their original rules until the match ends.
const latestRunes=[...runeText],latestFlash=spellText[2];
const oldSkills581=[["热诚", "被动", "每次使用杀造成伤害，摸一张神秘牌。"], ["追击", "大招", "摸一张手牌。击杀或助攻后刷新。"], ["果决", "被动", "手牌均为万能牌。神秘牌可作杀或闪，计入神秘牌使用次数，无金币属性。"], ["星体束缚", "可选", "可令以杀造成伤害者跳过下次摸牌，以神秘牌造成伤害者跳过下次出牌。不同效果可并存，同类不叠加。"], ["调和命运", "大招", "令一名英雄跳过下个回合，期间不可选定。"], ["巨神之力", "被动", "仅首次摸牌阶段，选择将手牌补至 6 张或神秘牌补至 4 张。之后每个摸牌阶段摸 2 张手牌。"]];
const rows581=oldSkills581.map(([n])=>herb.flatMap(h=>h.skills).find(row=>row[0]===n));
const latestSkills581=rows581.map(row=>[...row]);
function matchText581(current){
  runeText.splice(0,5,...(current?latestRunes:['生命上限 +1，初始生命为 4','弃牌时可多留 1 张手牌','每回合可多用 1 张神秘牌','可单张购买，每回合可分两次购买','弃牌时可多留 1 张神秘牌']));
  spellText[2]=current?latestFlash:latestFlash.split('可反制目标')[0];
  rows581.forEach((row,i)=>row.splice(0,3,...(current?latestSkills581:oldSkills581)[i]));
}
function home() {
  matchText581(true);
  backtrack = null;
  underlay = false;
  waiting = false;
  input = null;
  stop();
  end();
  close(true);
  page = "home";
  g = null;
  world.className = "home";
  musicTheme("home");
  top();
  content.innerHTML = mainScreen();
}
function open(html, cls = "") {
  clearArrows();
  if (!modal.children.length && page === "match") {
    stopTicks();
    pausedAt = performance.now();
    paused = 1;
    freezeClocks();
    clearTimeout(autoT);
  }
  modal.className = "on " + cls;
  tip.innerHTML = "";
  modal.innerHTML = '<div class="pane">' + html + "</div>";
}
function close(force = false) {
  modal.innerHTML = "";
  modal.className = "";
  tip.innerHTML = "";
  if (paused && !force) {
    const elapsed = performance.now() - pausedAt;
    started += elapsed;
    if (backtrack) backtrack.started += elapsed;

    paused = 0;
    resumeTask();
  }
  paused = 0;
}
function heading(t) {
  return (
    '<div class="heading"><h1>' +
    t +
    "</h1>" +
    round("close", "关闭", "back") +
    "</div>"
  );
}
const tabs = (arr, key, pref) =>
  '<div class="tabs">' +
  arr
    .map((v, i) => btn(pref + ":" + i, v, v === key ? "selected" : ""))
    .join("") +
  "</div>";
const ledger=()=>read("points54",{score:0,entries:{}});
const signed=n=>n>0?"+"+n:String(n);
function modes54(){
  open(heading("选择模式")+'<div class="mode54">'+btn("rank54","积分模式","rank54")+btn("training54","训练模式","train54")+'</div>',"compact");
}
function rank54(){
  const saved=read("rankSave54"), book=ledger();
  close(true);
  page="rank";world.className="home ranked56";top();
  content.innerHTML=astral()+'<section class="league56" aria-label="积分模式">'+
    btn("return56","‹　返回","back56")+
    '<h1>积分模式</h1><div class="laurel56"><span>当前积分</span><strong style="font-size:'+Math.min(132,550/String(book.score).length)+'px">'+book.score+'</strong><small>已结算　'+Object.keys(book.entries).length+'　局</small></div>'+
    btn(saved?"continue54":"go54",saved?"继续对局":"选择英雄","enter56")+
    '<nav>'+btn("out55","导出积分","tiny")+btn("in55","导入积分","tiny")+'</nav></section>';
}
function transfer55(out){
  if(!out&&read("rankSave54"))return notify("请先完成本机积分对局");
  open(heading(out?"导出积分":"导入积分")+'<div class="mode54 transfer55"><span>'+
    (out?"在新设备导入此码，恢复积分和结算记录":"粘贴继承码，核对后再替换本机积分")+
    '</span><textarea id="code55" aria-label="积分继承码" spellcheck="false" autocapitalize="off" '+(out?"readonly":"")+
    '></textarea><span id="status55" role="status">仅包含已结算的对局，不会自动同步</span><div class="rankActions">'+
    btn("enter54","返回","tiny")+btn(out?"copy55":"preview55",out?"复制继承码":"核对积分","gold")+'</div></div>',"compact");
  if(out)el("code55").value=exportPoints(ledger());
}
function quick54(){
  if(!g?.ranked||!me.dead||g.finished||!paused)return;
  close(true);paused=0;stop();
  let n=it.next(input.def);
  while(!n.done)n=it.next(n.value.def);
  dispatch(n);
}
function start() {
  const labels = ["正常", "硬核"];
  const choice = cfg.level ? 1 : 0;
  open(
    heading("开始游戏") +
      '<div class="lobby difficulty47"><h3>选择对手难度</h3>' +
      tabs(labels, labels[choice], "difficulty") +
      btn("go", "选择英雄", "gold huge") +
      (read("game25") ? btn("resume", "读取存档") : "") +
      "</div>",
    "compact",
  );
}
function library(heroes = true) {
  const list = heroes ? herb : book;
  let typeList = [
    "全部",
    ...new Set(list.map((x) => (heroes ? x.job : type(x)))),
  ];
  let data = list.filter(
    (x) => filters === "全部" || (heroes ? x.job : type(x)) === filters,
  );
  if (!data.find((x) => x.id === selected)) selected = data[0].id;
  open(
    heading(
      (heroes ? "英雄图鉴" : "神秘牌图鉴") +
        " <small>" +
        (heroes ? herb.length+" 位英雄" : book.length + " 种 · " + deck.length + " 张") +
        "</small>",
    ) +
      '<div class="collection"><div>' +
      tabs(typeList, filters, "filter") +
      '<section class="album">' +
      data
        .map(
          (x) =>
            '<button class="tile ' +
            (x.id === selected ? "chosen" : "") +
            '" data-do="item:' +
            x.id +
            '">' +
            crop(x.id, heroes) +
            "<b>" +
            x.n +
            "</b>" +
            (heroes ? "" : "<i>×" + x.copies.length + "</i>") +
            "</button>",
        )
        .join("") +
      '</section></div><aside id="reading"></aside></div>',
    heroes ? "heroes" : "items",
  );
  modal.dataset.types = JSON.stringify(typeList);
  readCard();
}
function readCard() {
  let m = M[selected];
  el("reading").innerHTML = H[selected]
    ? heroCard(selected)
    : mystCard({ id: selected }) +
      '<p class="colorrow">' +
      [...m.copies].map((x) => sign(x==="混"?"金":x, "c" + x)).join("") +
      "</p>";
}
function rules() {
  const sections = [
    [
      "身份与胜利",
      "每局五人。随机顺序选将，各自只知道自己的行动顺位。对局开始时，执政官作为一号位先手，随后顺时针行动。仅执政官亮明身份，其他身份仅本人可见，阵亡后仍然保密，终局结算时公开。",
      "执政官和护卫消灭反派及潜客即获胜。执政官阵亡且反派仍有人存活，反派获胜。潜客最后独活时独胜。若反派已全部阵亡，护卫和潜客继续决斗。救援结束确认阵亡后，若胜负已定，立即进入结算。",
    ],
    [
      "手牌与距离",
      "初始 4 点生命，坚韧初始 5 点。灰格为护盾，先抵挡伤害，再扣生命。额外护盾可叠加，先于固定槽消耗。默认三杀三闪，起手自选四张。主宰起手选五张，并获得一张神秘牌。执政官的手牌均为万能牌，摸牌阶段先自选两张手牌，再从神秘牌库底摸一张神秘牌，手牌最多六张。手牌背面均为一金币，花费、使用和弃置后回到自己的手牌库。",
      "每回合默认可使用一次杀。距离按存活英雄的最短座次计算。受到杀时可打出闪抵挡，响应打出的杀不扣主动次数。",
    ],
    [
      "购买与弃牌",
      "常规回合可用至少 2 张手牌，从牌库顶等量购买一次神秘牌，仅剩最后一张时可单买。精密允许分两次购买。默认每回合可使用三张神秘牌。回合外响应不占次数。",
      "弃牌阶段手牌、神秘牌各保留三张。武器和防具各一件。武器可卸下或替换。",
    ],
    [
      "重铸",
      "每回合可重铸一次，不占神秘牌次数。普通英雄可重铸幕刃缔约、锻造和钢铁弩炮。",
      "主动重铸每张牌补摸一张神秘牌。普通弃置、弃牌阶段和被拆牌均不补摸。黑默丁格可一次重铸任意张神秘牌，全部重铸再补摸一张手牌。",
    ],
    [
      "临死与赏金",
      "从自己开始依次救援。每名英雄首次被金币买活需 2 金币，之后需 3 金币，启迪持有者支付时只需 2 金币，回复至 1 点生命。致命伤害不触发受伤技能。腐败药水可多次救援。",
      "未救活者阵亡，佛耶戈可通过君命接管阵亡者的资源。对局继续时自动领取赏金，首杀摸 2 张手牌，之后每次击杀摸 1 张。受牌库和消耗战限制。仅在其他英雄的常规回合结束时可传送，额外回合跳过摸牌，不能买牌或再次传送，不提前结算延迟效果。",
    ],
    [
      "消耗战",
      "最后十张显示倒计数。牌库耗尽后，禁止从手牌库摸牌。转移手牌时保留原牌面，仅万能牌可自选杀或闪。消耗战转来的万能牌保留万能属性。",
      "每个有出牌阶段的普通回合至少出牌或弃置一张牌，否则受到 1 点无来源伤害。可主动弃牌或卸下装备，单独发动技能不算。",
    ],
    [
      "操作与时间",
      "点击手牌再选目标，或拖向目标后松开。右键或 Esc 取消。悬停查看详情，点击英雄查看公开信息。",
      "每次决策 20 秒，成功行动后重置。普通响应 10 秒，判定 5 秒，闪现、传送、法杖庇护 5 秒。可随时暂停。传送先到先得，获得全新出牌次数。",
    ],
    [
      "符文与召唤师技能",
      ...runes.map((v, i) => v + " · " + runeText[i]),
      ...spells.map((v, i) => v + " · " + spellText[i]),
    ],
  ];
  open(
    heading("游戏规则") +
      '<section class="guide">' +
      sections
        .map(
          ([h, ...a]) =>
            "<section><h3>" +
            h +
            "</h3>" +
            a.map((x) => "<p>" + x + "</p>").join("") +
            "</section>",
        )
        .join("") +
      "</section>",
    "guidebook",
  );
}
const scenery=[["雾隐峡谷","rift"],["经典舞台","stage"],["流萤秘境","arena-cf1"],["落日圣坛","arena-f4a"]];
function backdrop(i){return "url(art/"+(scenery[i]||scenery[3])[1]+".webp)"}
function setBackdrop(){world.style.setProperty("--arena-art",backdrop(cfg.scenery))}
setBackdrop();
function settings() {
  open(
    heading("设置") +
      '<div class="lobby"><h3>播放速度</h3>' +
      tabs(
        ["正常速度", "两倍速度", "2.5倍速度"],
        ["正常速度","两倍速度","2.5倍速度"][cfg.speed===2.5?2:cfg.speed-1],
        "rate",
      ) +
      "<p>仅加快 AI 和动画，保留玩家的思考时间。</p>" +
      '<h3>对局背景</h3><div class="scenery">'+scenery.map(([name],i)=>
        '<button data-do="scenery:'+i+'" aria-pressed="'+(i===(cfg.scenery||0))+'" style="background-image:'+backdrop(i)+'"><span>'+name+'</span></button>'
      ).join("")+"</div>"+
      [
        ["bgm", "背景音乐"],
        ["voice", "英雄语音"],
        ["ambient", "环境音"],
        ["sfx", "游戏音效"],
      ]
        .map(
          ([k, t]) =>
            "<label>" +
            t +
            '<input type="range" min="0" max="100" value="' +
            cfg[k] +
            '" data-opt="' +
            k +
            '"><output>' +
            cfg[k] +
            "</output></label>",
        )
        .join("") +
      btn("close", "完成", "gold") +
      "</div>",
    "compact",
  );
}
function pause() {
  open(
    heading("选项") +
      '<div class="lobby"><p>对局和倒计时已暂停，进度已保存在本机。</p>' +
      btn("close", "返回对局", "gold") +
      btn("settings", "设置") +
      btn("rules", "游戏规则") +
      btn("home", "退出游戏至主菜单") +
      "</div>",
    "compact",
  );
}
const portraits = [...herb,...book,{id:97},{id:0},{id:1},{id:60}].map((h) => {
  const im = new Image();
  im.src = asset(h.id);
  return im;
});
for(const url of [...[0,1,2,10,11,12].map(i=>"./art/duel"+String(i).padStart(2,"0")+".png"),...spells.map((v,i)=>"./art/"+v+(i?".png":".jpg")),asset(2), "./art/"+(scenery[cfg.scenery]||scenery[3])[1]+".webp"]){
 const im=new Image();im.src=url;portraits.push(im);
}
async function enterHeroes() {
  musicTheme("draft");
  const progress = document.createElement("div");
  progress.className = "heroLoading";
  progress.innerHTML =
    "正在等待英雄们就位<progress value='0' max='" +
    portraits.length +
    "'></progress>";
  world.append(progress);
  const session = g;
  await Promise.allSettled(
    portraits.map(async (im) => {
      try {
        await im.decode();
      } catch {
        im.src = im.src.split("?")[0] + "?retry";
        await im.decode();
      } finally {
        progress.lastChild.value++;
      }
    }),
  );
  progress.remove();
  if (g === session && page === "draft") dispatch({ value: input });
}
function intro() {
  let role = me.role;
  open(
    '<div class="roleIntro"><small>你的身份</small><strong>' +
      role +
      "</strong><p>" +
      goals[role] +
      "</p><p>你是 " +
      actionSeat(g, me.id) +
      " 号位 · 第 " +
      actionSeat(g, me.id) +
      " 个行动</p><p>英雄选择顺序随机，执政官先手</p>" +
      btn("draft", "选择英雄", "gold huge") +
      "</div>",
    "compact",
  );
}
let loadout = {},
  focusHero = null;
function astral() {
  return (
    '<div class="orbital" aria-hidden="true"><svg viewBox="0 0 1600 900"><defs><linearGradient id="flow"><stop stop-color="#0ad8ff" stop-opacity="0"/><stop offset=".54" stop-color="#63edff"/><stop offset="1" stop-color="#20a9ef" stop-opacity="0"/></linearGradient></defs>' +
    Array.from(
      { length: 46 },
      (_, i) =>
        '<path d="M-300 ' +
        (630 + 6 * i) +
        "Q 240 " +
        (330 - i * 10) +
        " 750 " +
        (492 + i * 3) +
        " T 1920 " +
        (320 - i * 10) +
        '" stroke="url(#flow)" opacity="' +
        (0.03 + 0.05 * Math.sin(i / 5) ** 2) +
        '" stroke-width="' +
        (i % 11 === 0 ? 3 : 1) +
        '" fill="none"/>',
    ).join("") +
    "</svg>" +
    Array.from(
      { length: 66 },
      (_, i) =>
        '<i style="left:' +
        ((i * 137) % 100) +
        "%;top:" +
        ((i * 29) % 99) +
        "%;animation-delay:-" +
        i * 0.71 +
        's"></i>',
    ).join("") +
    "</div>"
  );
}
function crest() {
  return '<div class="legacyLogo"><svg viewBox="0 0 900 360" aria-hidden="true"><defs><linearGradient id="alloy" x2="0" y2="1"><stop stop-color="#936433"/><stop offset=".22" stop-color="#ffeeaf"/><stop offset=".52" stop-color="#af7532"/><stop offset=".83" stop-color="#ffdf91"/><stop offset="1" stop-color="#765526"/></linearGradient><radialGradient id="onyx"><stop stop-color="#193e4c"/><stop offset="1" stop-color="#020b16"/></radialGradient></defs><g fill="url(#onyx)" stroke="url(#alloy)"><path stroke-width="7" d="M60 97Q126 101 162 62H340Q450 -17 560 62H738Q774 101 840 97L800 138V208Q805 257 721 269H556L450 323L344 269H179Q95 257 100 208V138Z"/><path stroke-width="2" d="M88 110Q132 108 168 76H346Q450 0 554 76H732Q768 108 812 110L788 139V208Q786 250 718 256H552L450 306L348 256H182Q114 250 112 208V139Z"/><path d="M450 2L473 37L450 67L427 37Z M450 271L479 300L450 348L421 300Z" fill="#04657c" stroke-width="4"/><path d="M450 11L462 37L450 55L438 37ZM450 280L466 301L450 331L434 301Z" fill="#8ceefb"/></g></svg><h1>联盟杀</h1></div>';
}
function mainScreen() {
  return (
    astral() +
    '<section class="atrium">' +
    crest() +
    '<button class="enterGame" data-do="start">开始游戏</button><nav>' +
    [
      ["heroes", "英雄图鉴", "hero"],
      ["cards", "神秘牌图鉴", "cards"],
      ["rules", "游戏规则", "book"],
      ["settings", "设置", "gear"],
    ]
      .map(
        ([k, t, i]) => '<button data-do="' + k + '">' + I(i) + t + "</button>",
      )
      .join("") +
    '</nav></section>'
  );
}
function gearSelect(k, labels, ico) {
  const all = k === "rune" && (me.hero || focusHero) === 106;
  return (
    '<div class="preGear"><strong>' +
    (k === "rune" ? "符文" : "召唤师技能") +
    "</strong>" +
    labels
      .map(
        (n, i) =>
          '<button aria-pressed="' +
          (all || loadout[k] === i) +
          '" data-do="pre' +
          k +
          ":" +
          i +
          '" ' +
          (!me.hero || all || (me.hero && k === "rune" && input.kind === "spell")
            ? "disabled"
            : "") +
          ">" +
          ico(i) +
          "<span>" +
          n +
          "</span><small>"+esc((k==="rune"?runeText:spellText)[i])+"</small></button>",
      )
      .join("") +
    "</div>"
  );
}
function extraCard581(){
 if(!g.v581||g.v582||me.wild||!(me.hero===106||loadout.rune===1))return "";
 return '<div class="seventh581">主宰 · 固定手牌库 '+["4 杀 3 闪","3 杀 4 闪"].map((v,i)=>'<button class="btn" data-do="preseventh:'+i+'" aria-pressed="'+(loadout.seventh===i)+'">'+v+'</button>').join("")+'</div>';
}
function prep() {
  const holder = el("prep");
  if (holder)
    holder.innerHTML =
      gearSelect("rune", runes, runeImage) +
      gearSelect("spell", spells, spellImage)+extraCard581();
}
function crossScene(duration=950) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const veil = document.createElement("div");
  veil.className = "riftVeil";
  world.append(veil);
  veil.animate(
    [
      { opacity: 0.96, transform: "scale(1.045)" },
      { opacity: 0, transform: "scale(1)" },
    ],
    { duration, easing: "ease-in-out" },
  ).onfinish = () => veil.remove();
}
function draft(a) {
  if (!content.querySelector(".selectionHall") || a.kind === "draw")
    crossScene(a.kind==="draw"?390:950);
  if (a.kind === "draw") {
    warmImpacts(g.ps.map(p=>p.hero));
    content.innerHTML =
      astral() +
      '<section class="setup"><h1>起手牌</h1><div id="timer"></div><div id="prompt"></div></section>';
    promptBox(a);
    return;
  }
  const hero = a.kind === "hero",
    mine = a.who === 0,
    id = me.hero || focusHero || a.opts.find((o) => o.hero)?.hero || 87;
  const state = !mine
    ? "等待其他玩家选择英雄"
    : hero
      ? "选择你的英雄"
      : a.kind === "rune"
        ? "选择符文和召唤师技能"
        : me.hero === 106
          ? "全符文生效 · 选择召唤师技能"
          : "选择召唤师技能";
  if(!hero){
    crossScene(500);
    content.innerHTML=astral()+'<section class="selectionHall load581"><header><b>'+state+'</b><div id="timer"></div></header><div id="prep"></div><div id="confirmHero">'+draftCommit(a)+'</div></section>';
    prep();return;
  }
  content.innerHTML =
    astral() +
    '<section class="selectionHall"><header><b>' +
    state +
    '</b><div id="timer"></div></header><aside class="seatList"><h2>按顺序选择英雄</h2>' +
    g.draftOrder
      .map((id) => g.ps[id])
      .map(
        (x) =>
          '<div class="' +
          (x.id === a.who ? "pickingNow" : "") +
          '"><div>' +
          (x.hero ? portrait(x) : "<em>◇</em>") +
          "</div><span>" +
          (x === me ? "你 · " + actionSeat(g, me.id) + " 号位" : "其他玩家") +
          "<b>" +
          (x.hero ? name(x) : x.id === a.who ? "选择中" : "待选择") +
          "</b></span></div>",
      )
      .join("") +
    "<p>第 " +
    actionSeat(g, me.id) +
    " 个行动　<strong>" +
    me.role +
    "</strong></p><small>" +
    goals[me.role] +
    '</small></aside><div class="draftTiles">' +
    herb
      .map((h) => {
        const taken = g.ps.some((p) => p.hero === h.id);
        return (
          '<button class="' +
          (taken ? "fadedTile " : "") +
          (h.id === (me.hero || focusHero) ? "lockedPick" : "") +
          '" data-hover="' +
          h.id +
          '" ' +
          (hero && mine && !taken
            ? 'data-do="draftPick:' + h.id + '"'
            : "disabled") +
          ">" +
          crop(h.id, true) +
          "<span>" +
          h.n +
          "</span></button>"
        );
      })
      .join("") +
    '</div><aside id="selected">' +
    heroCard(id) +
    '</aside><div id="confirmHero">' +
    draftCommit(a) +
    "</div></section>";
  prep();
}
function draftCommit(a) {
  if (a.who) return "";
  if (a.kind === "hero")
    return (
      '<button class="enterGame" data-do="lockHero:' +
      focusHero +
      '" ' +
      (!focusHero ? "disabled" : "") +
      ">确认英雄</button>"
    );
  const ready =
    (a.kind === "spell" || loadout.rune != null) && loadout.spell != null && (!extraCard581()||loadout.seventh!=null);
  return (
    '<button class="enterGame" data-do="lockGear" ' +
    (ready ? "" : "disabled") +
    ">确认配置</button>"
  );
}
function finale(win) {
  const title = g.winner === "平局" ? "平局" : win ? "胜利" : "败北";
  return (
    astral() +
    '<section class="scoreHall"><h1>' +
    title +
    "</h1><p>第 " +
    g.round +
    " 轮　·　" +
    (g.winner === "平局"
      ? "无人幸存"
      : g.winner === "潜客"
        ? "潜客独胜"
        : g.winner + "阵营获胜") +
    "</p><table><thead><tr>" +
    (g.ranked?["英雄","身份","造成伤害","击杀","胜负分","击杀加分","本局积分"]:["英雄", "身份", "造成伤害", "治愈量", "使用手牌", "使用神秘牌"])
      .map((v) => "<th>" + v + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    g.ps
      .map((p, i) => {
        const t = g.stats[i],points=breakdown(p.role,g.winner,p.kills);
        return (
          '<tr class="' +
          (i ? "" : "yourScore") +
          '"><td>' +
          portrait(p) +
          name(p) +
          (i ? "" : "　· 你") +
          "</td><td>" +
          p.role +
          "</td>" +
          (g.ranked?[t.damage,p.kills,signed(points.base),signed(points.bonus),signed(points.total)]:[t.damage, t.healing, t.hand, t.secret])
            .map((v) => "<td>" + v + "</td>")
            .join("") +
          "</tr>"
        );
      })
      .join("") +
    "</tbody></table>"+(g.ranked?'<small class="total54">当前积分　'+g.scoreAfter+'</small><div>':"<small>伤害和治愈按实际生命变化计。手牌包含购买、买活与响应，不计弃置和转移。</small><div>") +
    btn("home", "返回主界面") +
    btn(g.ranked?"enter54":"training54", "再来一局", "gold") +
    "</div></section>"
  );
}
let notes = {};
const marks = ["?", "执", "护", "反", "潜"],
  labels = ["清除备注", "执政官", "护卫", "反派", "潜客"];
function noteButton(j) {
  const i = notes[j] === 1 ? 0 : notes[j] || 0;
  return (
    '<button class="roleNote mark' +
    i +
    '" data-do="note:' +
    j +
    '" aria-label="身份备注" title="身份备注 · ' +
    (i ? labels[i] : "未标记") +
    '">' +
    marks[i] +
    "</button>"
  );
}
function openNotes(j) {
  const [x, y] = spots[j],
    m = document.createElement("div");
  m.id = "noteMenu";
  m.style.left = Math.min(1310, x - 72) + "px";
  m.style.top = y - (j ? 166 : 130) + "px";
  m.innerHTML = marks
    .map((n, i) => i===1 ? "" : btn("mark:" + (10 * j + i), i ? labels[i] : "×", "mark" + i))
    .join("");
  world.append(m);
}
document.addEventListener(
  "pointerdown",
  (e) => {
    if (!e.target.closest("#noteMenu,.roleNote")) el("noteMenu")?.remove();
  },
  true,
);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") el("noteMenu")?.remove();
});
function iconRef(label, html, kind, desc = "") {
  return (
    '<span class="miniRef ' +
    kind +
    '" role="img" aria-label="' +
    esc(label) +
    '" data-hint="' +
    esc(label + (desc ? " · " + desc : "")) +
    '">' +
    html +
    "</span>"
  );
}
function avatar(i) {
  const p = g?.ps[i];
  return p ? iconRef(name(p), portrait(p), "person") : "";
}
const refs = new Map();
for (const [id, m] of Object.entries(M))
  refs.set(m.n, () => iconRef(m.n, crop(+id), "object", m.text));
for (const [id, h] of Object.entries(H)) {
  refs.set(h.n, () => iconRef(h.n, crop(+id, true), "person"));
  h.skills.forEach(([n, k, d], i) =>
    refs.set(n, () =>
      iconRef(
        n,
        crop(+id, true) + "<i>" + ["✦", "◆", "✧", "✹"][i % 4] + "</i>",
        "person technique slot" + i,
        d,
      ),
    ),
  );
}
spells.forEach((n, i) =>
  refs.set(n, () => iconRef(n, spellImage(i), "magic", spellText[i])),
);
runes.forEach((n, i) =>
  refs.set(n, () => iconRef(n, runeImage(i), "magic", runeText[i])),
);
for (const n of ["杀", "闪", "万能"])
  refs.set(n, () =>
    iconRef(
      n,
      n,
      "basic " + (n === "杀" ? "attack" : n === "闪" ? "dodge" : "wild"),
    ),
  );
const keywords = new RegExp(
  [...refs.keys()]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((n) => n.replace(/[^一-龥a-zA-Z0-9]/gu, (c) => "\\" + c))
    .join("|"),
  "g",
);
function brief(v) {
  return esc(
    String(v ?? "")
      .replace(/[【】]/g, "")
      .replace(/\s*·\s*/g, " ")
      .trim(),
  );
}
function rich(v) {
  const t = String(v ?? "").replace(/[【】]/g, "");
  if (t.includes('<span class="miniRef')) return t;
  return esc(t).replace(keywords, (n, i, s) =>
    n === "杀" && /[击斩猎刺暗必]/.test(s[i - 1] || "") ? n : refs.get(n)(),
  );
}
function secretCounter(id){
  return document.querySelector('[data-seat="'+id+'"] .inventory span:last-child b');
}
function flight(a, ms) {
  const to = a.transfer ? a.target : a.who,
    zone = a.ordinary ? "hand" : "secret",
    [x, y] = a.transfer
      ? cardPoint(a.who, a.weaponMove ? "weapon" : zone)
      : a.pool
        ? [800, 383]
        : [800, 85],
    docking = to !== 0 && !a.wearable && zone === "secret",
    gap = docking ? Math.min(110/cfg.speed, ms*.42/Math.max(1,a.qty-1)) : 85/cfg.speed,
    [tx, ty] = cardPoint(to, a.wearable ? "weapon" : zone);
  return Array.from({ length: a.qty }, (_, i) => {
    const dx = i - (a.qty - 1) / 2,
      lag = gap*i;
    return (
      '<div class="flight ' +
      (a.transfer
        ? to === 0 && !a.wearable
          ? "gift localArrive"
          : "gift"
        : a.guardDraw
          ? "deliver guardMotion"
          : "deliver") +
      (docking ? ' dockSecret' : '') + (a.why==="阶段神秘牌"?" phaseDraw47":a.fx==="deal"?" purchase51":"") +
      '" style="--sx:' +
      (a.departures?.[i]?.[0]??x) +
      "px;--sy:" +
      (a.departures?.[i]?.[1]??y) +
      "px;--tx:" +
      (docking ? tx : tx + dx * (to ? 15 : 65)) +
      "px;--ty:" +
      ty +
      "px;--mx:" +
      ((a.guardDraw ? (tx < 800 ? 555 : 1045) : 800) + dx * 127) +
      "px;--ms:" +
      (ms - (docking ? gap*(a.qty-1) : lag) - 15) +
      "ms;--lag:" +
      lag +
      'ms">' +
      (a.faces
        ? handHTML(a.faces[i])
        : a.loot
          ? smallCard(a.loot[i])
          : "<i></i>") +
      "</div>"
    );
  }).join("");
}

let promptWatcher;
function watchOptions(){
  promptWatcher?.disconnect();
  let owner, last="", active, glow;
  promptWatcher=new MutationObserver(()=>{
    const panel=el("decision")?.hasChildNodes()?el("decision"):
      el("notice")?.querySelector("button")?el("notice"):
      el("prompt")?.querySelector(":scope>.inline,:scope>.ask:not(.plantPick,.rps)");
    if(!panel || !waiting || !isMine() || page!=="match"){
      last="";active=null;glow?.cancel();return;
    }
    const key=panel.textContent+"|"+[...panel.querySelectorAll("button")].map(b=>b.dataset.do+":"+b.disabled).join(",");
    if(last===key && active===panel && owner===input)return;
    owner=input;active=panel;last=key;
    glow?.cancel();
    glow=panel.animate([
      {filter:"none"},
      {offset:.15,filter:"brightness(2) drop-shadow(0 0 15px #65f2ff)"},
      {offset:.41,filter:"brightness(1.1) drop-shadow(0 0 3px #71e9ff)"},
      {offset:.62,filter:"brightness(1.65) drop-shadow(0 0 12px #71e9ff)"},
      {filter:"none"}
    ],{duration:880,easing:"ease-out"});
  });
  for(const id of ["decision","notice","prompt"])
    promptWatcher.observe(el(id),{childList:true,subtree:true,attributes:true,attributeFilter:["disabled"]});
}
function arena() {
  const curtain=world.querySelector(".draftCurtain");
  if(curtain){
    curtain.animate([{opacity:1},{opacity:0}],{duration:740,delay:350,fill:"forwards"}).onfinish=()=>curtain.remove();
  }else crossScene();
  page = "match";
  g.chosenDraw = false;

  sources.secret = new WeakMap();
  world.className = "battle";
  world.insertAdjacentHTML("beforeend",'<aside id="skillDock39"></aside>');
  battleMusic(g.attr,g.pile.length,g.turn>0);
  warmVoices(g.ps.map(p=>p.hero));
  top();
  content.innerHTML =
    table() +
    '<div id="field"></div><div id="ground"></div><div id="decision"></div><div id="seats"></div><div id="hud"></div><div id="seatTimers"></div><div id="notice"></div><div id="history"></div><div id="palms"></div><div id="prompt"></div><div id="targetLine"></div>';
  watchOptions();
  begin(el("field"), g);
  el("history").addEventListener(
    "scroll",
    () => {
      tip.innerHTML = "";
      prevTip = null;
    },
    { passive: true },
  );
  el("history").addEventListener("mouseleave", () => {
    tip.innerHTML = "";
    refreshTrail();
  });
}
const isMine = () => input?.who === 0 && !me?.dead && !g?.spectate;
function opt(test) {
  return input?.kind === "action" && isMine() ? input.opts.findIndex(test) : -1;
}
const hintOp = (o, i) =>
  i >= 0 ? ' data-do="act:' + i + '" data-op="' + i + '"' : "";
let counts = [],
  replyDrag;
function inventory(p) {
  const now = [p.hand.length, p.m.length],
    old = counts[p.id] || now;
  counts[p.id] = now;
  return (
    '<div class="inventory">' +
    now
      .map(
        (v, i) =>
          '<span class="' +
          (v !== old[i] ? "changed" : "") +
          '"><b>' +
          v +
          "</b>" +
          ["手牌", "神秘牌"][i] +
          "</span>",
      )
      .join("") +
    "</div>"
  );
}
function answering() {
  return (
    isMine() &&
    input.kind === "respond" &&
    (input.requested || input.bladeChoice || input.ward || input.title?.startsWith("先驱"))
  );
}
function respondingSeat(a) {
  if (!a) return -1;
  // Hidden opportunities such as a ward do not reveal the holder until played.
  if (a.kind === "respond" && (a.who === 0 || a.requested)) return a.who;
  if (
    a.kind === "fx" &&
    (a.reply ||
      a.hand ||
      a.fx === "request" ||
      a.requested ||
      a.fx === "rescueGold" ||
      a.fx === "revive" ||
      a.spellId === 3 ||
      (a.fx === "block" && a.spellId === 2))
  )
    return a.who;
  return -1;
}
function fireBorder() {
  return (
    '<span class="fire" role="img" aria-label="点燃">' +
    Array.from(
      { length: 19 },
      (_, i) =>
        '<i style="--h:' +
        (14 + ((i * 17) % 24)) +
        "px;--delay:-" +
        (i % 7) * 0.13 +
        's"></i>',
    ).join("") +
    "</span>"
  );
}
const sources = { steel: [], secret: new WeakMap() };
function locationOf(node) {
  const b = node.getBoundingClientRect(),
    w = world.getBoundingClientRect();
  return [...boardPoint(w,zoom,rotated,b.left+b.width/2,b.top+b.height/2),
    (rotated?b.height:b.width)/zoom];
}
function fanSnapshot(type) {
  return [...el("palms").querySelectorAll(".fan." + type + " .leaf")].map(
    (node) => ({ node, point: locationOf(node), key: node.cardKey }),
  );
}
const cardMotions=new Set(["fromOwner","coinReveal","throwCard","flyFrom","showRecast","inspectPath","deckDraw","toss","dealPurchase","gift","portraitGift","toLife","plantArc","mintTurn","prizeFlip","giftIn","deliver","guardFlight"]);
world.addEventListener("animationstart",e=>{
  if(e.animationName==="deliver"&&!paused){if(e.target.classList.contains("phaseDraw47"))sample("confirm41");sound(e.target.classList.contains("purchase51")?"slide51":"touchCard");return}
  if(!paused && cardMotions.has(e.animationName) && !e.target.closest(".pickTail") &&
    (e.animationName!=="coinReveal" || e.target.classList.contains("flipSteel")))sound("moveCard");
});
function settleFan(type, previous, keys) {
  const steel = type === "steel";
  const leaves = [...el("palms").querySelectorAll(".fan." + type + " .leaf")];
  let sequence = 0;
  leaves.forEach((leaf, index) => {
    const key = keys[index],
      old = previous.find((item) => !item.used && item.key === key);
    leaf.cardKey = key;
    const [x, y] = locationOf(leaf),
      tilt = parseFloat(leaf.style.getPropertyValue("--tilt"));
    if (old) {
      old.used = true;
      const n = old.node,
        changed =
          n.style.getPropertyValue("--dx") !==
          leaf.style.getPropertyValue("--dx");
      const prevTilt = parseFloat(n.style.getPropertyValue("--tilt"));
      n.className = "leaf";
      n.style.cssText = leaf.style.cssText;
      n.replaceChildren(
        ...leaf.childNodes,
        ...n.querySelectorAll(".arrivalBack,.healFlashFace"),
      );
      leaf.replaceWith(n);
      if (!changed) return;
      n.getAnimations().forEach((a) => a.cancel());
      n.animate(
        [
          {
            translate: old.point[0] - x + "px " + (old.point[1] - y) + "px",
            rotate: prevTilt - tilt + "deg",
          },
          { translate: "0px 0px", rotate: "0deg" },
        ],
        { duration: 420, easing: "cubic-bezier(.22,.65,.2,1)" },
      );
      return;
    }
    const origin = steel
      ? sources.steel.shift()
      : sources.secret.get(key) || g.secretGift;
    if (!steel) delete g.secretGift;
    if (!steel) sources.secret.delete(key);
    const [sx, sy, width] =
      origin || (steel ? [spots[0][0], spots[0][1] - 116, 66] : [800, 85, 94]);
    const delay = sequence++ * (!steel && input.purchase ? 105 : 72),
      duration = origin ? 690 : 860;
    const incoming=input;
    if(steel && incoming.fx==="draw" && incoming.why==="摸牌")
      incoming.landing=performance.now()+duration+delay;
    if(!steel && incoming.why==="阶段神秘牌" && sequence===1 && !incoming.confirmed){
      incoming.confirmed=true;
      sample("confirm41");
    }
    const arrival=leaf.animate(
      [
        {
          translate: sx - x + "px " + (sy - y) + "px",
          rotate: -tilt + "deg",
          scale: String(width / leaf.offsetWidth),
        },
        { translate: "0px 0px", rotate: "0deg", scale: "1" },
      ],
      {
        duration,
        delay,
        fill: "backwards",
        easing: "cubic-bezier(.29,.07,.2,1)",
      },
    );
    if(!steel){
      incoming.lastArrival51=arrival;
      if(incoming.purchase || incoming.why==="阶段神秘牌"){
        const table=g;
        arrival.ready.then(()=>{
          if(g===table && page==="match" && !paused)
            sound("slide51",Math.max(0,delay-(arrival.currentTime||0))/1000);
        },()=>{});
      }else if(sequence===1)sound("moveCard");
    }else if(sequence===1)sound("moveCard");
    if(!origin && steel && input.fx==="draw" && input.why==="治疗"){
      const face=document.createElement("span");
      face.className="healFlashFace";face.innerHTML=handHTML("闪");
      leaf.append(face);
      face.animate([{opacity:1},{opacity:1,offset:.88},{opacity:0}],{duration,delay,fill:"both"}).onfinish=()=>face.remove();
    }else if (!origin) {
      const back = document.createElement("span");
      back.className = "pickBack arrivalBack " + type;
      leaf.append(back);
      // Keep the face completely hidden until the gold back reaches edge-on.
      if(steel){
        const front=leaf.querySelector(".held");
        front?.animate([{rotate:"y -90deg",visibility:"hidden"},{rotate:"y -90deg",visibility:"visible",offset:.52},{rotate:"y 0deg",visibility:"visible"}],
          {duration:420,delay:delay+170,fill:"backwards"});
        back.animate([{transform:"perspective(900px) rotateY(0)"},{transform:"perspective(900px) rotateY(90deg)"}],
          {duration:218,delay:delay+170,fill:"both",easing:"ease-in"}).onfinish=()=>back.remove();
        return;
      }
      back.animate(
        [{ transform: "rotateY(0)" }, { transform: "rotateY(90deg)" }],
        { duration: 210, delay: delay + 295, fill: "both" },
      ).onfinish = () => back.remove();
    }
  });
}
function attacksNow(p){
  return p.dead || g.active!==p.id || g.stage==="弃牌" || g.stage==="结束" ? 0 : isFinite(attacks(p))?attacks(p):"∞";
}
const originalSpots=spots.slice();
let counts26=[];
const secretTotals=new WeakMap();
function showSecretGain(p){
  if(input?.fx==="inspect" && input.who===p.id && !input.success)return;
  const old=secretTotals.get(p),qty=p.m.length-(old?.n??p.m.length);
  secretTotals.set(p,{n:p.m.length,hero:p.hero});
  if(qty<=0 || old.hero!==p.hero || p.dead || g.stage==="起手牌")return;
  const table=g,root=el("seats");
  const display=()=>{
    if(page!=="match"||g!==table||root!==el("seats")||p.dead)return;
    const counter=p.id?secretCounter(p.id):el("palms")?.querySelector(".secretMeter span:first-child b");
    if(!counter)return;
    const [x,y]=locationOf(counter);
    const node=document.createElement("div");
    node.className="handCountFX secretGain50";
    node.style.cssText="left:"+x+"px;top:"+y+"px";
    const number=document.createElement("b");
    number.textContent="+"+qty;
    node.append(number);
    world.append(node);
    number.onanimationend=()=>node.remove();
    setTimeout(()=>node.remove(),2100);
  };
  if(!p.id && input.lastArrival51){
    input.lastArrival51.finished.then(display,display);
  }else if(p.id && input.fx==="draw" && !input.ordinary && !input.transfer && !input.purchase && !input.recast && input.why!=="护卫"){
    input.onDock51=display;
    const event=input;
    requestAnimationFrame(()=>{
      if(!event.onDock51)return;
      event.onDock51=null;display();
    });
  }else display();
}
function refresh(aimOnly = false) {
  replyDrag = null;
  if (page !== "match") return;
  spots.splice(0,5,...originalSpots);
  for(const p of g.ps)if(p.vesselSeat!=null){
    spots[p.id]=originalSpots[p.vesselSeat];spots[p.vesselSeat]=originalSpots[p.id];
  }
  world.classList.toggle("war", g.attr);
  battleMusic(g.attr,g.pile.length);
  if (g.attr && !g.warAnnounced) {
    g.warAnnounced = true;
    if (g.ps.some((p) => p.hero === 110 && !p.dead)) say(110, "进入消耗战时");
  }
  const acting = isMine() && input.kind === "action",
    a = acting ? input : null;
  const aiming =
    armed?.hire?.victims.map(target=>({target})) || armed?.op?.targets ||
    ((input?.kind === "aim" ||
      input?.kind === "target" ||
      input?.kind === "multi") &&
    isMine()
      ? input.opts.filter((o) => o.target != null)
      : []);
  el("seats").innerHTML = g.ps
    .map((p, j) => {
      const [x, y] = spots[j],
        valid = aiming.some((o) => o.target === j),
        cur = g.active === j;
      const body=g.ps.find(owner=>owner.vesselSeat===j)?.body41;
      if(body)return '<div class="seat body41 '+(spots[j]===originalSpots[0]?"mine":"")+'" style="left:'+x+'px;top:'+y+'px">'+stand(body)+'</div>';
      const eq = (c, slot) =>
        '<span class="eq ' +
        (c ? "filled" : "") +
        (c?.copy ? " copy" : "") +

        '" ' +
        (c ? tagCard(c) : "") +
        ">" +
        (c
          ? crop(c.id) +
            (slot==="sword"
              ? '<em class="weapon32" aria-label="伤害 / 攻击距离">'+weaponStats(c).join("/")+'</em>'
              : "") + (c.faded ? '<small class="spent32">已耗</small>' : "")
          : I(slot)) +
        "</span>";
      return (
        '<div style="left:' +
        x +
        "px;top:" +
        y +
        'px" class="seat ' +
        (cur ? "turn " : "") +
        (p.spirit || p.guarded || p.unlimited || p.vessel || p.hide
          ? "charged charge" + p.hero + " "
          : "") +
        (respondingSeat(input) === j ? "respondSeat " : "") +
        (valid ? "valid " : "") +
        (p.dead ? "grave " : p.hp<=0?"dying27 ":"") +
        (spots[j]===originalSpots[0] ? "mine" : "") +
        '" data-seat="' +
        j +
        '"><div class="ring"></div>' +
        stand(p) +
        (!p.dead&&p.hp<=0?'<span class="critical27" data-hint="临死状态 · 等待救援，未获救则阵亡">临死状态</span>':"") +
        (p.dead ? "" : j && j !== g.boss
          ? noteButton(j)
          : '<span class="myIdentity ' +
            (j === g.boss ? "chief" : "") +
            '">' +
            (j === g.boss ? "执" : esc(p.role)) +
            "</span>") +
        (j && !p.dead && !me.dead
          ? '<span class="rangeBadge">距离 <b>' +
            distance(g, me, p) +
            "</b></span>"
          : "") +
        statusRail(p) +
        (p.hero === 101 && !p.dead && (!p.ult || p.singing)
          ? '<span class="contractCount ' +
            (input.fx === "soul" && j === input.who ? "spending" : "") +
            '" data-hint="契约层数 ' +
            p.stack +
            '">契约 <b>' +
            p.stack +
            "</b></span>"
          : "") +
        (p.dead
          ? '<span class="tomb">†</span>'
          : '<div class="auras">' +
            (p.burn !== null ? fireBorder() : "") +
            (p.stasis || p.vessel || p.untouch || p.hide
              ? '<span class="untouch">' +
                (p.stasis
                  ? "调和命运"
                  : p.vessel
                    ? "君命"
                    : p.hide
                      ? "游击队"
                      : "阿尔法突袭") +
                "</span>"
              : "") +
            "</div>") +
        '<button class="hitbox" data-do="seat:' +
        j +
        '" data-info="' +
        j +
        '" aria-label="' +
        name(p) +
        '"></button>' +
        (p.dead
          ? ""
          : '<div class="eqlist">' +
            eq(p.weapon, "sword") +
            eq(p.armor, "hero") +
            '</div><div class="badges">' +
            '<div class="foeLimit" data-hint="剩余可用杀次数">'+crop(0)+'<b>'+attacksNow(p)+'</b></div>'+
            (j?'<span class="summonerSlot '+(p.spell?"used":"")+'">'+spellImage(p.s)+'</span>':
             '<button class="spellbtn '+(p.spell?"used":"")+'" '+hintOp(null,opt(o=>o.action==="spell"))+'>'+spellImage(p.s)+'</button>')+
            (p.hero===106?'<span class="omni" data-hint="全知全能 · 同时拥有五种符文">✧</span>':runeImage(p.r))+
            '</div>') +
        "</div>"
      );
    })
    .join("");
  for(const label of el("seats").querySelectorAll('.effectBadge b')){
    if(label.clientWidth && label.scrollWidth>label.clientWidth){
      const size=parseFloat(getComputedStyle(label).fontSize);
      label.style.fontSize=Math.max(9,Math.floor(10*size*(label.clientWidth-1)/label.scrollWidth)/10)+"px";
    }
  }
  for(const [id,flight] of barrelFlights42){
    const badge=el("seats").children[id]?.querySelector('[aria-label^="火药桶"]');
    if(badge)landBarrel42(badge,flight);
  }
  const regular=g.normalSeat ?? g.boss;
  const upcoming=g.normalSeat==null ? g.ps[g.boss] :
    Array.from({length:5},(_,i)=>g.ps[(regular+i+1)%5]).find(p=>!p.dead);
  const turnPreview=upcoming && !g.finished
    ? '<div class="next29"><span>下回合</span>'+avatar(upcoming.id)+'<b>'+esc(name(upcoming))+'</b></div>' : "";
  el("hud").innerHTML = turnPreview +
    '<div class="pack" style="--layers:' +
    Math.ceil(g.pile.length / 5) +
    '">' +
    Array.from(
      { length: Math.ceil(g.pile.length / 5) },
      (_, j) => '<div style="--n:' + j + '"></div>',
    ).join("") +
    '</div><div class="deckTop ' +
    (g.pile.length <= 10 ? "low" : "") +
    '" data-do="deck">' +
    ((g.attr ? "消耗战" : "神秘牌库") + " · " + g.pile.length + " 张") +
    "</div>";
  if(counts26.game!==g){counts26=[];counts26.game=g}
  for(const p of g.ps){
    const count=shields(p),old=counts26[p.id]??count;
    counts26[p.id]=count;
    if(count===old||p.dead)continue;
    const node=document.createElement("div"),[x,y]=spots[p.id];
    node.className="shieldChange "+(count>old?"gain":"break");
    node.style.left=x+"px";node.style.top=(y-95)+"px";
    node.innerHTML='<svg viewBox="0 0 80 90"><path d="M40 4L73 17V43Q71 71 40 85Q9 71 7 43V17Z" fill="#325570b0" stroke="currentColor" stroke-width="4"/><path d="'+(count>old?'M22 44H58M40 26V62':'M46 6L31 37L49 46L32 81')+'" stroke="currentColor" fill="none" stroke-width="5"/></svg><b>护盾 '+(count>old?"+":"−")+Math.abs(count-old)+'</b>';
    world.append(node);setTimeout(()=>node.remove(),1150);
  }
  const actButton = (label, i, css = "") =>
    '<button class="btn ' +
    css +
    '" ' +
    (i >= 0 ? 'data-do="act:' + i + '"' : "disabled") +
    ">" +
    label +
    "</button>";
  let vals = H[me.hero],
    ar = attacksNow(me),
    counted = [96, 99].includes(me.hero);
  const skill = (o, j) => {
    if (o[0] === "废料回收") return "";
    const ix = opt((z) => z.skill===j && !z.c);
    if ((!o[1] || o[1] === "可选" || o[1] === "被动") && ix < 0) return "";
    let empty = o[1] === "大招" && me.ult;
    return (
      '<button data-hint="' +
      esc(o[0] + " · " + o[1] + "　" + o[2]) +
      '" class="ability ' +
      (ix >= 0 ? "lit" : "") +
      '" ' +
      (ix >= 0 ? 'data-do="act:' + ix + '"' : "") +
      ">" +
      rich(o[0]) +
      "<small>" +
      (empty ? "已用" : me.hero===89&&j===2?"大招 "+luxPoints(g,me)+"/2":o[1]) +
      "</small></button>"
    );
  };
  const rec = opt((o) => o.action === "recast"),
    b = opt((o) => o.action === "buy"),
    endAt = opt((o) => o.action === "end"),
    exhausted = endAt>=0 && a.opts.every(o=>["end","weapon","armor","discard"].includes(o.action)),
    finishButton = endAt>=0 ? actButton(me.vessel?"结束出牌":"结束回合",endAt,"gold") : "";

  // During aiming keep live card nodes and their in-flight transitions.
  if (aimOnly && acting) {
    for (const card of el("palms").querySelectorAll(".held")) {
      const secret = card.closest(".secret");
      const active = armed && (secret
        ? !!armed.op.c && armed.op.c === me.m[Number(card.dataset.do?.split(":")[1])]
        : armed.i === Number(card.dataset.op) && armed.pos === steelIndex(card));
      card.classList.toggle("aimed", !!active);
    }
  } else {
  const reply = (test) => (answering() ? input.opts.findIndex(test) : -1);
  const card = (
    s,
    i,
    other = "",
    tag = "",
    r = -1,
    pos = null,
    alternate = -1,
  ) =>
    '<button class="held ' +
    (i >= 0 || (pos!==null&&b>=0) ? "playable " : "") +
    (r >= 0
      ? "responding "
      : i >= 0 || (pos !== null && b >= 0)
        ? "live "
        : "") +
    ((i >= 0 && armed?.i === i && (pos === null || armed.pos === pos)) ||
    (alternate >= 0 && armed?.i === alternate)
      ? "aimed"
      : "") +
    '" ' +
    (r >= 0
      ? 'data-do="ans:' + r + '" data-reply="' + r + '"'
      : pos !== null && b >= 0 && i < 0
        ? 'data-do="payHand:' + pos + '"'
        : hintOp(null, i)) +
    (i < 0 && other && r < 0 ? ' data-hint="' + esc(other) + '"' : "") +
    ">" +
    s +
    "</button>" +
    tag;
  const fan = (list, type) => {
    let n = list.length,
      secret = type === "secret",
      step = Math.min(
        secret ? 140 : 103,
        (secret ? 375 : 362) / Math.max(n - 1, 1),
      );
    return (
      '<div class="fan ' +
      type +
      (n >= 4 ? " packed" : "") +
      '">' +
      list
        .map((s, j) => {
          const dx = step * (j - (n - 1) / 2);
          return (
            '<div class="leaf" style="--dx:' +
            dx +
            "px;--dy:" +
            (dx * dx) / (secret ? 1610 : 1530) +
            "px;--tilt:" +
            dx / (secret ? 22 : 20) +
            'deg">' +
            s +
            "</div>"
          );
        })
        .join("") +
      "</div>"
    );
  };
  const normals = me.hand.map((x, pos) =>
    card(
      handHTML(x),
      opt((o) => o.hand === x),
      x === "闪"
        ? "受到杀时可以打出闪，也可支付 1 金币"
        : x === "万能"
          ? "可作杀、闪或 1 金币"
          : "可出杀或支付 1 金币",
      "",
      reply((o) => o.hand === x),
      pos,
    ),
  );
  if (me.echoGear)
    normals.push(
      card(
        smallCard(me.echoGear),
        opt((o) => o.action === "echoGear"),
      ),
    );
  const magic = me.m.map((x, k) => {
    const i = opt((o) => o.c === x && o.action !== "asKill"),
      j = opt((o) => o.c === x && o.action === "asKill");
    return card(
      (weaponSlash(me,x)?face26({card:x,overlay:"杀"}):
       smallCard(x)),
      i,
      "",
      "",
      reply((o) => o.card === x),
      null,
      j,
    );
  });
  const extras = acting
    ? a.opts
        .map((o, i) =>
          ["armor", "weapon", "clear", "discard"].includes(o.action)
            ? actButton(rich(o.label), i, "tiny extra-"+o.action)
            : "",
        )
        .join("")
    : "";
  const usage = Array.from(
    { length: useLimit(me) },
    (_, i) =>
      '<i class="' +
      (i < (g.active === 0 ? me.spent : 0) ? "on" : "") +
      '"></i>',
  ).join("");

  const oldSteel = fanSnapshot("steel"),
    oldSecret = fanSnapshot("secret");
  if(input?.who===0&&["drop","recast"].includes(input.fx)&&!input.slot){
    input.origins??=input.cards.map(c=>{
      const old=oldSecret.find(o=>!o.marked&&typeof c!=="string"&&o.key?.id===c.id&&o.key?.color===c.color&&o.key?.uid===c.uid);
      if(!old)return null;
      old.marked=true;
      return locationOf(old.node.querySelector(".held")||old.node);
    });
  }
  if (input?.fx === "inspect" && input.who === 0)
    input.departure ??= oldSecret.find(
      (it) => it.key === input.inspection,
    )?.point;
  el("palms").innerHTML = me.dead
    ? '<div class="actions">' + btn("home", "返回主界面") + "</div>"
    : '<div class="runespace">' +
      vals.skills.map(skill).join("") +
      "</div>" +
      '<div class="meter secretMeter"><span>神秘牌 <b>' +
      me.m.length +
      '</b></span><span class="usage" data-hint="本回合已使用 ' +
      (g.active === 0 ? me.spent : 0) +
      " / " +
      useLimit(me) +
      " 张，结束时可留 " +
      mystLimit(me) +
      ' 张">' +
      usage +
      '</span></div>' +
      '<div class="meter steelMeter"><span>手牌 <b>' +
      me.hand.length +
      ' / '+(me.v581&&!me.v582&&rune(me,1)?7:6)+'</b></span><span data-hint="剩余可用杀次数" class="killLeft">' +
      crop(0) +
      "<b>" +
      (ar === Infinity ? "∞" : ar) +
      "</b></span>" +
      (counted && me.hero===99 ? "连击 "+me.cycle+"/4" : "") +
      "</div>" +
      '<div class="actions">' +
      (exhausted ? "" : finishButton) +
      '</div><div class="extras">' +
      extras +
      "</div>" +
      fan(magic, "secret") +
      fan(normals, "steel");
  settleFan("steel", oldSteel, me.hand);
  settleFan("secret", oldSecret, me.m);
  for(const player of g.ps)showSecretGain(player);

  if (!magic.length && !me.dead)
    el("palms").insertAdjacentHTML(
      "beforeend",
      '<div class="emptyDeck">' +
        I("cards") +
        "<span>" +
        (g.attr ? "牌库耗尽" : "暂无神秘牌") +
        "</span></div>",
    );
  if (acting)
    document.querySelectorAll(".secret .held").forEach((b, k) => {
      const c = me.m[k];
      if (!c || c.id === 97) return;
      b.dataset.do = "chooseSecret:" + k;
      if(me.hero===95)delete b.dataset.op;
      if (
        (rec >= 0 && canRecast(g, me, c)) ||
        opt((o) => o.action === "asKill" && o.c === c) >= 0
      )
        b.classList.add("live", "playable");
    });
  if(isMine() && input.kind==="respond")document.querySelectorAll(".secret .held").forEach((b,k)=>{
    if(input.opts.some(o=>o.card===me.m[k])||input.ward===me.m[k])b.classList.add("responding");
  });
  if (isMine() && (input?.ward || input?.guardGear)) {
    const c = input.ward || input.guardGear;
    document
      .querySelectorAll(".secret .held")
      [me.m.indexOf(c)]?.classList.add("live", "playable");
  }
  }
  refreshTrail();
  if (acting)
    el("notice").innerHTML = armed
      ? (armed.op.c ? "选择目标" : "选择目标 · "+brief(armed.op.label)) +
        (armed.op.action === "slash" &&
        armed.pos != null &&
        armed.pos >= 0 &&
        b >= 0
          ? btn("payArmed", "购买神秘牌", "tiny")
          : "") +
        "　" +
        btn("cancel", "取消", "tiny")
      : exhausted ? finishButton : "";
}
function isCardPick(a) {
  return (
    a?.title?.startsWith("种蘑菇") ||
    (!!a?.opts?.some((o) => o.card || o.back || o.hand) &&
      !a.requested &&
      !a.bladeChoice &&
      !a.ward &&
      !a.spellPrompt &&
      !["action", "drop", "aim", "target"].includes(a.kind))
  );
}
function handPick(a) {
  return (
    a.kind === "draw" || a.opts?.every((o) => o.hand || o.back === "steel")
  );
}
function clearArrows(){
  el("targetLine")?.replaceChildren();
  world.querySelectorAll(".replayArrow").forEach(n=>n.remove());
}
function picker(a) {
  clearArrows();
  const root = el("prompt");
  if (root.querySelector(".pickStage") && root.current === a) return;
  root.current = a;
  for(const note of world.querySelectorAll("#replayFX .quickNote,#float .quickNote,.manaPopup")){
    note.animate([{opacity:getComputedStyle(note).opacity},{opacity:0}],{duration:115,fill:"forwards"}).onfinish=()=>note.remove();
  }
  const n = a.opts.length,
    cols = n <= 7 ? n : Math.ceil(n / Math.ceil(n / 8)),
    roomy =
      a.kind !== "draw" && a.opts.some((o) => o.card || o.back === "secret"),
    size = roomy
      ? n <= 7
        ? Math.min(222, Math.floor((1490 - 32 * (cols - 1)) / cols))
        : n <= 16
          ? 151
          : 106
      : n <= 7
        ? 180
        : n <= 16
          ? 139
          : 106;
  root.innerHTML =
    '<section class="pickStage ' +
    (roomy ? (n <= 7 ? "roomy" : "roomy rows") : "") +
    '" style="--cols:' +
    cols +
    ";--size:" +
    size +
    'px"><div class="shade"></div><div class="pickBody"><h2>' +
    brief(a.title) +
    ' <small></small><span class="pickClock"><i></i><b></b></span></h2><div class="pickCards">' +
    a.opts
      .map((o, i) => {
        const html = a.title.startsWith("种蘑菇")
          ? '<span class="pickBack secret"><i>' + esc(o.label) + "</i></span>"
          : o.back
            ? '<span class="pickBack ' +
              o.back +
              '"><i>' +
              (o.back === "steel" ? "手牌" : "神秘牌") +
              "</i></span>"
            : o.card
              ? smallCard(o.card)
              : o.hand
                ? '<span class="flipSpace" style="--stagger:'+((page==="draft"?510:210)+Math.min(i*55,275))+'ms"><span class="flipSteel"><span class="pickBack steel"></span>'+handHTML(o.hand)+'</span></span>'
                : '<span class="pickSkip">' + rich(o.label) + "</span>";
        return (
          '<div class="pickSlot"><button data-do="pickCard:' +
          i +
          '" aria-pressed="false" aria-label="' +
          esc(o.label) +
          '">' +
          html +
          '</button>' +
          (a.royalPick ? "" : '<button class="btn gold pickChoose" data-do="takePick:'+i+'">选择</button>') +
          '</div>'
        );
      })
      .join("") +
    "</div>" +
    (a.royalPick ? '<button class="btn gold pickChoose royalConfirm" data-do="royalConfirm" disabled>确认选择</button>' : "") +
    (page==="draft" && a.kind==="draw" ? '<div class="initialSeat"><strong>第 '+actionSeat(g,me.id)+' 顺位</strong>请根据您的顺位和战术选择初始手牌</div>' : "") +
    "</div>" +
    (a.min === 0
      ? '<button class="pickPass" data-do="pickPass">不放置</button>'
      : "") +
    '<button class="peek" data-do="peek">返回</button></section>';
  if((a.royalPick || a.title?.startsWith("宝藏发掘")) && a.who===0 && !a.shopOpened){a.shopOpened=true;sample("store41")}
  if(page==="draft" && a.kind==="draw" && (n===6||n===7) && !a.coinIntro){
    a.coinIntro=true;
    const stage=root.firstElementChild;
    stage.classList.add("mint","landing");
    stage.inert=true;
    stage.querySelectorAll(".flipSpace").forEach((node,i)=>{
      node.style.setProperty("--stagger",(1170+i*68)+"ms");
      node.style.setProperty("--fall",(180+i*78)+"ms");
      node.style.setProperty("--reach",(1310-i*195)+"px");
      node.insertAdjacentHTML("beforeend",'<i class="mintCoin"></i>');
    });
    const last=stage.querySelectorAll(".flipSteel")[n-1];
    const finish=()=>{
      if(!stage.isConnected || input!==a || !stage.inert)return;
      stage.inert=false;
      stage.classList.remove("landing");
      started=performance.now();
    };
    last.addEventListener("animationend",e=>{if(e.animationName==="mintTurn")finish()});
    setTimeout(finish,2400);
    setTimeout(()=>{if(stage.isConnected && !paused)sample("mint43")},607);
  }
  paintPick();
}
function paintPick() {
  const stage = el("prompt")?.querySelector(".pickStage");
  if (!stage) return;
  stage.querySelector("h2>small").textContent =
    input.max != null ? picked.length + " / " + input.max : "";
  const royal = stage.querySelector(".royalConfirm");
  if (royal) royal.disabled = picked.length !== input.max;
  stage.querySelectorAll(".pickSlot").forEach((slot, i) => {
    const selected = picked.includes(i);
    slot.classList.toggle("lit", selected);
    slot.firstElementChild.setAttribute("aria-pressed", String(selected));
    const confirm = slot.querySelector(".pickChoose");
    if(confirm)confirm.hidden = !(
      selected &&
      !handPick(input) &&
      picked.length >= (input.min ?? 1)
    );
  });
}
function pickAction(key, i) {
  const stage = el("prompt")?.querySelector(".pickStage");
  if (!stage || paused || !waiting || stage.classList.contains("leaving"))
    return;
  if (key === "pickPass" && input.min === 0) {
    next([]);
    return;
  }
  if (key === "clearPick") {
    picked = [];
    paintPick();
    return;
  }
  if (key === "peek") {
    const hide = stage.classList.toggle("peekMode");
    stage.querySelector(".peek").textContent = hide ? "进入" : "返回";
    stage.querySelector(".pickBody").inert = hide;
    tip.innerHTML = "";
    return;
  }
  if (stage.classList.contains("peekMode")) return;
  if (key === "pickCard") {
    const flip=stage.querySelectorAll(".pickSlot")[i]?.querySelector(".flipSteel");
    if(flip)for(const anim of flip.getAnimations())if(anim.playState==="running")anim.finish();
    if (picked.includes(i)) picked = picked.filter((j) => j !== i);
    else {
      if (picked.length >= (input.max ?? 1)) picked.shift();
      picked.push(i);
    }
    paintPick();
    if (!handPick(input) || picked.length !== (input.max ?? 1)) return;
  } else if(key==="royalConfirm"){
    if(!input.royalPick || picked.length!==input.max)return;
  } else if (!picked.includes(i) || picked.length < (input.min ?? 1)) return;
  if(input.who===0 && (input.royalPick || input.title.startsWith("宝藏发掘")))sample("confirm41");
  const a = input,
    choice = a.min != null ? [...picked] : picked[0];
  clearInterval(clock);

  const draw = a.kind === "draw",
    gain =
      a.kind === "secretsMulti" ||
      (a.kind === "secrets" && /宝藏发掘|密钥/.test(a.title)),
    duration = draw || gain ? 0 : 180;
  if (draw || gain) {
    if(!a.royalPick)sound("draw");
    for (const id of picked) {
      const pt = locationOf(
        stage.querySelectorAll(".pickSlot")[id].firstElementChild,
      );
      if (draw) sources.steel.push(pt);
      else if (a.opts[id].card) sources.secret.set(a.opts[id].card, pt);
    }
  }
  stage.classList.add("leaving");
  if(page==="match" && !duration){
    const tail=stage.cloneNode(true);
    const current=stage.querySelector(".pickClock i");
    if(current)tail.querySelector(".pickClock i").style.transform=getComputedStyle(current).transform;
    tail.querySelectorAll(".lit").forEach(el=>el.style.visibility="hidden");
    tail.querySelectorAll(".flipSteel").forEach(el=>el.style.animation="none");
    tail.classList.add("pickTail");
    tail.inert=true;
    world.append(tail);
    tail.animate([{opacity:1},{opacity:0}],{duration:280,fill:"both"}).onfinish=()=>tail.remove();
  }
  if (!duration) {
    if (draw) g.chosenDraw = true;
    next(choice);
    return;
  }
  setTimeout(() => {
    if (a !== input) return;
    if (paused) {
      stage.remove();
      return;
    }

    next(choice);
  }, duration);
}
function drawCount(a) {
  const [x, y] = spots[a.who];
  return (
    '<div class="handCountFX" style="left:' +
    (x - 39) +
    "px;top:" +
    (y - 23) +
    'px"><b>+' +
    a.qty +
    "</b></div>"
  );
}
function statusRail(p) {
  if (p.dead) return p.pendingBlast?'<div class="effectRail" style="--pitch:34px"><span class="effectBadge" aria-label="火药桶" style="--tone:#ff9c47">'+portrait(g.ps[p.marks])+'<b>火药桶</b></span></div>':"";
  const tags = [];
  function tag(title, source, desc, color = "#ffbb69") {
    const from = g.ps[source] || p;
    const label = title + " · 来源 " + name(from) + " · " + desc;
    tags.push(
      '<span class="effectBadge" style="--tone:' +
        color +
        '" data-hint="' +
        esc(label) +
        '" aria-label="' +
        esc(label) +
        '">' +
        portrait(from) +
        "<b>" +
        esc(title) +
        "</b></span>",
    );
  }
  if (p.burn != null)
    tag(
      "点燃",
      p.burn,
      "无法回复生命，回合结束受到 1 点伤害。仍可救援。",
      "#ff7657",
    );
  if (p.marks != null)
    tag(
      "火药桶",
      p.marks,
      H[103].skills.find((s) => s[0] === "枪火谈判")[2],
      "#ff9c47",
    );
  if (p.shield != null)
    tag("护盾 ×"+bonusShield(p), p.shield, "抵挡 1 点伤害，持盾期间杀的伤害 +1。", "#ffe579");
  if(p.hero===99){
    const count=input.fx==="slash"&&input.who===p.id?input.strikeNo:p.cycle;
    tag("已使用杀："+count+"/4",p.id,H[99].skills.find(x=>x[0]==="双重打击")[2],count===4?"#ffcf46":"#9ce8bc");
  }
  if(p.hero===96){
    const firing=input.who===p.id&&input.strikeNo&&(input.fx==="slash"||input.hand==="杀");
    tag(firing?"第 "+input.strikeNo+" 枪":"下一枪 · "+(p.cycle+1),p.id,"使用、响应打出和虚拟杀共用枪序。响应不扣主动次数。",p.cycle===3&&!firing?"#ffbb4f":"#ead3ab");
  }
  if(p.hero===120){
    tag("斩钢闪 "+(g.active===p.id?(p.windDue?2:p.played%2):0)+"/2",p.id,H[120].skills[0][2],"#74eaff");
    tag("浪客 "+(p.dodges||0)+"/3",p.id,H[120].skills[1][2],"#81e6b8");
    if(p.ult)tag("破甲",p.id,"杀伤害 +1 且无视防具。", "#ffcc70");
  }
  if (p.show) tag("窃听", p.revealedBy, H[91].skills[1][2], "#b4aaff");
  if (p.boost)
    tag(
      "幕刃 +" + p.boost,
      p.id,
      "攻击与距离各永久增加 " + p.boost + "。",
      "#ec97bd",
    );
  if (g.active === p.id && p.more)
    tag("法力 +" + p.more, p.id, M[45].text, "#85cfff");
  if (p.debt) tag(M[64].n, p.id, M[64].text, "#ef8df9");
  if(p.lessHand||p.lessMyst)tag("星体束缚",p.bardSource,"下次摸牌："+[p.lessHand&&"手牌−1",p.lessMyst&&"神秘牌−1"].filter(Boolean).join("、"),"#b5a0ff");
  if(p.stasisPending)tag("调和命运",p.stasisSource,"常规回合结束时不可被选定。","#fdd575");
  if (p.skipDraw || p.skipPlay)
    tag(
      "星体束缚",
      p.bardSource,
      "下回合跳过" +
        (p.skipDraw ? "摸牌" : "") +
        (p.skipPlay ? "出牌" : "") +
        "阶段。",
      "#b5a0ff",
    );
  if (p.stasis)
    tag("调和命运", p.stasisSource, g.v581?"不可被选定。":"不可被选定，跳过下一回合。", "#fdd575");
  for (const s of g.ps) {
    if(g.v581&&s.dead)continue;
    for (const [list, title, desc, tone] of [
      [s.delays, M[34].n, "来源英雄下回合准备阶段受到 1 点伤害。", "#52e0be"],
      [s.repeat, "绝念斩", "来源英雄下回合准备阶段受到 1 点伤害。", "#ff8ea2"],
    ]) {
      const n = list.filter((i) => i === p.id).length;
      if (n) tag(title + (n > 1 ? " ×" + n : ""), s.id, desc, tone);
    }
    if(s===p && s.wall===-2)tag("禁军之墙",s.id,"与所有英雄的距离永久固定为 3。","#ecc36f");
    else if (s.wall === p.id || (s === p && s.wall >= 0))
      tag(
        "禁军之墙",
        s.id,
        "与" +
          name(s === p ? g.ps[s.wall] : s) +
          "的距离固定为 3。",
        "#ecc36f",
      );
  }
  for (const [key, title] of Object.entries({
    guarded: "新月护卫",
    untouch: "阿尔法突袭",
    spirit: "灵体",
    hide: "游击队",
    unlimited: "血统",
    vessel: "君命",
  }))
    if (p[key])
      tag(
        title,
        p.id,
        herb.flatMap((h) => h.skills).find((s) => s[0] === title)?.[2] ||
          "不可被选定",
        "#7ed5ff",
      );

  if (p.fireNext) tag("闪现", p.id, spellText[2], "#fbdf6d");
  if (g.active === p.id && g.stage.includes("出牌"))
    for (const [key, id] of [
      ["twin", 6],
      ["power", 21],
    ])
      if (p[key]) tag(M[id].n, p.id, M[id].text, "#a5e689");
  if (!tags.length) return "";
  return (
    '<div class="effectRail" style="--pitch:' +
    Math.min(34, (p.id ? 155 : 116) / tags.length) +
    'px">' +
    tags.join("") +
    "</div>"
  );
}
function cardPoint(id, zone) {
  const [x, y] = spots[id];
  if (zone === "weapon" || zone === "armor")
    return [
      x + (spots[id]===originalSpots[0] ? -232 : -29) + (zone === "armor" ? 58 : 0),
      y + (spots[id]===originalSpots[0] ? -138 : 42),
    ];
  if (!id) return [zone === "hand" ? 855 : 290, 802];
  if(zone==="secret"){
    const counter=secretCounter(id);
    if(counter?.offsetWidth)return locationOf(counter).slice(0,2);
  }
  return [x + (zone === "hand" ? -39 : 39), y - 23];
}
function mushroomFX(a, ms) {
  const plant = a.fx === "plant",
    n = plant ? a.qty : 1;
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = cardPoint(plant ? a.who : a.target, "secret"),
      off = (i - (n - 1) / 2) * 146;
    return (
      '<div class="mushFX ' +
      (plant ? "planting" : "springing") +
      '" style="--ms:' +
      ms +
      "ms;--x:" +
      x +
      "px;--y:" +
      y +
      "px;--mid:" +
      (800 + off) +
      "px;--angle:" +
      off / 26 +
      'deg"><div>' +
      smallCard({ id: 97, color: "混" }) +
      "</div><i>" +
      crop(97) +
      "</i></div>"
    );
  }).join("");
}
function promptBox(a) {
  if(a.kind==="respond" && a.title?.startsWith("兰顿之兆 ·")){
    el("prompt").replaceChildren();
    el("notice").innerHTML=rich("兰顿之兆")+"　"+btn("ans:"+a.opts.findIndex(o=>o.val===true),"发动","gold tiny")+btn("ans:"+a.auto,"放弃","tiny");
    return;
  }
  if(a.kind==="target"&&a.title.startsWith("低语")){
    el("prompt").innerHTML='<div class="inline aimHint encoreHint">'+esc(a.title)+'　超时自动开枪</div>';
    return;
  }
  if(a.encore && a.kind==="target"){
    el("prompt").innerHTML='<div class="inline aimHint encoreHint">谢幕 · '+a.encore+' 点伤害　请选择目标并确认　超时自动选择</div>';
    return;
  }
  if(a.kind==="rps"){signChoices42(a);return}
  if(!a.ward && a.spellPrompt==null && !a.guardGear &&
     (a.kind==="respond" || a.kind==="choose") && a.min==null && a.opts.length<=5 &&
     a.opts.every(o=>o.target==null&&!o.card&&!o.hand&&!o.back)){
    el("notice").innerHTML='<span>'+brief(a.title)+'</span>'+a.opts.map((o,i)=>btn("ans:"+i,esc(o.label==="混"?"金":o.label),o.val==null||o.val===false?"tiny":"gold tiny")).join("");
    return;
  }
  if (
    ["aim", "target", "multi"].includes(a.kind) &&
    a.opts.some((o) => o.target != null)
  ) {
    const skip = a.opts.findIndex((o) => o.target == null);
    el("prompt").innerHTML =
      '<div class="inline aimHint">' +
      brief(a.title) +
      (skip >= 0 ? btn("ans:" + skip, "放弃") : "") +
      (backtrack ? btn("rewind", "取消") : "") +
      (a.kind === "multi"
        ? '<span class="submit">' + btn("confirm", "确定", "gold") + "</span>"
        : "") +
      "</div>";
    updateSelection();
    return;
  }
  if (isCardPick(a)) {
    picker(a);
    return;
  }
  if (a.guardGear) {
    el("notice").innerHTML =
      '<span ' +
      tagCard(a.guardGear) +
      ">" +
      rich(M[a.guardGear.id].n) +
      " " +
      esc(M[a.guardGear.id].n) +
      "</span>" +
      btn("ans:0", "立即装备", "gold") +
      btn("ans:1", "留在手里");
    return;
  }
  if(a.ward){
    el("notice").innerHTML=esc(a.title)+"　"+btn("passWard","放弃","tiny");
    return;
  }
  if (a.spellPrompt != null) {
    const i = a.spellPrompt;
    el("notice").innerHTML =
      '<div class="spellAsk">' +
      avatar(a.source) +
      (a.threat ? " " + brief(a.threat) : "") +
      '<button class="castSpell" data-do="ans:0" aria-label="' +
      spells[i] +
      '" data-hint="' +
      esc(spells[i] + " · " + (a.healText||spellText[i])) +
      '">' +
      spellImage(i, a.healText||spellText[i]) +
      '</button><button class="btn tiny" data-do="ans:1" aria-label="放弃">放弃</button></div>';
    return;
  }

  let multi = a.min != null;
  let list = a.opts
    .map((o, i) => {
      let label =
        o.hand && multi
          ? handHTML(o.hand)
          : o.card
            ? smallCard(o.card)
            : o.target != null
              ? portrait(g.ps[o.target]) +
                (o.label === name(g.ps[o.target])
                  ? ""
                  : "<span>" + rich(o.label) + "</span>")
              : o.label === "混"
                ? "金"
                : rich(o.label);
      if (o.back) label = '<i class="blindCard ' + o.back + '"></i>' + o.label;

      return (
        '<button class="choice ' +
        (o.card || (o.hand && multi) ? "hascard " : "") +
        (o.target != null ? "hasface " : "") +
        (o.val === false || o.val === null ? "pass" : "") +
        '" data-do="' +
        (multi ? "toggle" : "ans") +
        ":" +
        i +
        '" ' +
        (o.card ? tagCard(o.card) : "") +
        ">" +
        label +
        "</button>"
      );
    })
    .join("");
  el("prompt").innerHTML =
    '<section class="ask ' +
    a.kind +
    (a.title.includes("种蘑菇") ? " plantPick" : "") +
    '"><h2>' +
    brief(a.title) +
    '</h2><div class="options">' +
    list +
    "</div>" +
    (multi
      ? '<div class="submit">' +
        (backtrack ? btn("rewind", "取消") : "") +
        btn("confirm", "确定", "gold") +
        "</div>"
      : "") +
    "</section>";
  if (multi) updateSelection();
}
function updateSelection() {
  if (input.opts?.some((o) => o.target != null)) {
    const ids = picked.map((k) => input.opts[k]?.target);
    document
      .querySelectorAll(".seat")
      .forEach((node) =>
        node.classList.toggle("pickedTarget", ids.includes(+node.dataset.seat)),
      );
  }
  el("prompt")
    .querySelectorAll(".choice")
    .forEach((el, i) => el.classList.toggle("sel", picked.includes(i)));
  let b = el("prompt").querySelector('.submit [data-do="confirm"]');
  if (b) {
    b.disabled = picked.length < input.min;
    b.textContent =
      (input.title.startsWith("重铸 ·")
        ? "重铸"
        : picked.length === 0 && !input.min
          ? "放弃"
          : "确定") +
      "　" +
      picked.length +
      " / " +
      input.max;
  }
}
function line(p, targets, center = false, replyIndex = -1) {
  const layer = el("targetLine");
  if (!layer) return;
  const [x, y0] = spots[p],
    y = y0 - 88;
  const pts = center
    ? [[replyIndex<0?800:800-163-replyIndex*128, 450]]
    : [...new Set([targets].flat())]
        .filter((t) => t !== p && spots[t])
        .map((t) => [spots[t][0], spots[t][1] - 88]);
  const paths = pts
    .map(([a, b]) => {
      const d = Math.hypot(a - x, b - y);
      if (d < 45) return "";
      const ux = (a - x) / d,
        uy = (b - y) / d,
        cut = center
          ? (replyIndex<0?1:.68)*Math.min(83 / Math.abs(ux), 114 / Math.abs(uy))
          : Math.min(86 / Math.max(Math.abs(ux), Math.abs(uy)), d * 0.37);
      const beginAt = Math.min(
        87 / Math.max(Math.abs(ux), Math.abs(uy)),
        d * 0.36,
      );
      const len = Math.max(0, d - cut - 23);
      return (
        '<g transform="translate(' +
        x +
        " " +
        y +
        ") rotate(" +
        (Math.atan2(uy, ux) * 180) / Math.PI +
        ')"><path d="M' +
        beginAt +
        " 0 H" +
        len +
        '" class="routeBase" pathLength="1" stroke="#693015" stroke-width="15"/><path d="M' +
        beginAt +
        " 0 H" +
        len +
        '" pathLength="1" class="routeBeam" stroke="#fff49b" stroke-width="9"/><path d="M0 0 -32 -14 -25 0 -32 14 Z" transform="translate(' +
        (d - cut) +
        ' 0)" class="routeHead" stroke="#a94112" stroke-width="4" fill="#fff2a3" stroke-linejoin="round"/></g>'
      );
    })
    .join("");
  layer.innerHTML = paths
    ? '<svg viewBox="0 0 1600 900">' + paths + "</svg>"
    : "";
}
function stop() {
  promptWatcher?.disconnect();
  stopTicks();
  world.querySelector(".draftCurtain")?.remove();
  document.getElementById("noteMenu")?.remove();
  clearTimeout(autoT);
  clearInterval(clock);
  clearTimeout(glowT);
  seq++;
  flushVisuals();
  queuedBarrel=null;
  barrelFlights42.clear();
  clearTimeout(dockTimer);
  el("signs42")?.remove();
  el("skillDock39")?.remove();
  world.querySelectorAll(".instantHeal39,.barrelFlight,.secretGain50").forEach(node=>node.remove());
  floating.innerHTML = "";
  tip.innerHTML = "";
  armed = drag = null;
}
function storeGame() {
  if (g && !g.finished && journal)
    set(g.ranked?"rankSave54":"game25", {
      seed: g.seed,v581:!!g.v581,v582:!!g.v582,ranked:g.ranked,rev58:g.rev58,rev57:g.rev57,rev56:g.rev56,rev55:g.rev55,rev54:g.rev54,
      level: g.level,
      upgradeAt: g.upgradeAt,
      bladeAt: g.bladeAt,
      passiveAt: g.passiveAt,
      rev46:g.rev46,
      rev47:g.rev47,
      rev48:g.rev48,
      rev49:g.rev49,
      rev11: g.rev11,
      rev13: g.rev13,
      rev16: g.rev16,
      rev17: g.rev17,
      oldDeck33:g.oldDeck33,rev32:g.rev32,rev30:g.rev30,openingCount:g.openingCount,rev27:g.rev27,rev19: g.rev19,rev21:g.rev21,rev22:g.rev22,rev23:g.rev23,rev24:g.rev24,
      legacyDraft: !!g.legacyDraft,
      deck16: g.deck16,
      rev12: g.rev12,
      loadout,
      deckChange: g.deckChange,
      notes: { ...notes },
      decisions: journal,
    });
}
function loadGame(saved, remaining = null, ranked = !!saved?.ranked) {
  backtrack = null;
  stop();
  end();
  close(true);
  sources.steel = [];
  started = 0;
  paused = 0;
  resumeLimit = remaining;
  underlay = false;
  spec = false;
  video = false;
  page = "draft";
  loadout = {};
  focusHero = null;
  if(saved && remaining===null)musicTheme("draft");
  world.className = "picking";
  const deckChange = saved ? (saved.deckChange ?? saved.decisions.length) : -1;
  g = create(
    saved?.seed ?? Date.now(),
    ranked?0:(saved?.level ?? cfg.level),
    deckChange >= 0,
    saved ? (saved.deck16 ?? true) : false,
    !!(saved?.rev22??saved?.decisions?.length),
    !!(saved?.rev27??saved?.decisions?.length),
    saved ? saved.oldDeck33??true : false,
  );
  g.ranked=ranked;g.v581=saved?!!saved.v581:true;g.v582=saved?!!saved.v582:true;matchText581(g.v581);
  if(g.v581&&!g.v582){runeText[1]="起手 5 张，手牌库共 7 张";runeText[2]="开局摸 1 张神秘牌，每回合可用 4 张";}
  g.rev58=saved?.rev58??saved?.decisions?.length??0;g.old58=g.rev58>0;
  g.rev57=saved?.rev57??saved?.decisions?.length??0;g.old57=g.rev57>0;
  g.rev56=saved?.rev56??saved?.decisions?.length??0;g.old56=g.rev56>0;
  g.rev55=saved?.rev55??saved?.decisions?.length??0;g.old55=g.rev55>0;
  g.rev54=saved?.rev54??saved?.decisions?.length??0;
  g.old54=g.rev54>0;
  g.rev32=saved?.rev32 ?? saved?.decisions?.length ?? 0; g.old32=g.rev32>0;
  g.rev30=saved?.rev30 ?? saved?.decisions?.length ?? 0; g.old30=g.rev30>0;
  g.openingCount=saved ? (saved.openingCount ?? 3) : 4;
  g.rev27=saved?.rev27??saved?.decisions?.length??0;g.old27=g.rev27>0;
  g.rev22=saved?.rev22??saved?.decisions?.length??0;
  g.old22=g.rev22>0;
  g.rev24=saved?.rev24??saved?.decisions?.length??0;g.old24=g.rev24>0;
  g.rev23=saved?.rev23??saved?.decisions?.length??0;g.old23=g.rev23>0;
  g.deck16 = saved ? (saved.deck16 ?? true) : false;
  g.legacyDraft = saved ? (saved.legacyDraft ?? true) : false;
  g.rev21=saved?.rev21??saved?.decisions?.length??0;
  g.old21=g.rev21>0;
  if(g.old21)for(const p of g.ps)p.oldRunes=true;
  g.rev19 = saved?.rev19 ?? saved?.decisions?.length ?? 0;
  g.old19 = g.rev19 > 0;
  g.rev17 = saved?.rev17 ?? saved?.decisions?.length ?? 0;
  g.old17 = g.rev17 > 0;
  g.deckChange = deckChange;
  g.rev16 = saved?.rev16 ?? saved?.decisions?.length ?? 0;
  g.old16 = g.rev16 > 0;
  g.rev13 = saved?.rev13 ?? saved?.decisions?.length ?? 0;
  g.old13 = g.rev13 > 0;
  g.rev12 = saved?.rev12 ?? saved?.decisions?.length ?? 0;
  g.old12 = g.rev12 > 0;
  g.rev11 = saved?.rev11 ?? saved?.decisions?.length ?? 0;
  g.old11 = g.rev11 > 0;
  loadout = { ...saved?.loadout };
  notes = { ...saved?.notes };
  function retire() {
    g.pile = g.pile.filter((c) => c.id !== 13 && c.id !== 112);
    if (!g.pile.length) g.attr = true;
  }
  if (deckChange === 0) retire();
  g.upgradeAt = saved?.upgradeAt ?? saved?.decisions?.length ?? 0;
  g.legacy = g.upgradeAt > 0;
  g.bladeAt = saved?.bladeAt ?? saved?.decisions?.length ?? 0;
  g.oldBlade = g.bladeAt > 0;
  g.passiveAt = saved?.passiveAt ?? saved?.decisions?.length ?? 0;
  g.manualPassives = g.passiveAt > 0;
  g.rev46=saved?.rev46 ?? saved?.decisions?.length ?? 0;
  g.old46=g.rev46>0;
  g.rev47=saved?.rev47 ?? saved?.decisions?.length ?? 0;
  g.old47=g.rev47>0;
  g.rev48=saved?.rev48 ?? saved?.decisions?.length ?? 0;
  g.old48=g.rev48>0;
  g.rev49=saved?.rev49 ?? saved?.decisions?.length ?? 0;
  g.old49=g.rev49>0;
  trail = [];
  trailQueue = [];
  clearTimeout(trailClock);
  trailClock = null;
  recent = [];
  pinned = null;
  replies = [];
  clearDecision();
  counts = [];
  it = play(g);
  me = g.ps[0];
  top();
  journal = saved?.decisions || [];
  input = null;
  picked = [];
  content.innerHTML = "";
  let n = it.next();
  for (const [index, d] of journal.entries()) {
    while (!n.done && n.value.kind === "fx") {
      if (n.value.fx !== "roll" || index < journal.length)
        rememberPlay(n.value);
      n = it.next();
    }
    if (n.done) break;
    if(index+1>=g.rev21&&g.old21){
      g.old21=false;
      for(const p of g.ps)delete p.oldRunes;
    }
    if (index + 1 >= g.rev19) g.old19 = false;
    if (index + 1 >= g.rev17) g.old17 = false;
    if (index + 1 >= g.rev16) g.old16 = false;
    if (index + 1 >= g.rev13) g.old13 = false;
    if (index + 1 >= g.rev12) g.old12 = false;
    if (index + 1 >= g.rev11) g.old11 = false;
    if (index + 1 >= g.passiveAt) g.manualPassives = false;
    if (index + 1 >= g.bladeAt) g.oldBlade = false;
    if (index + 1 >= g.upgradeAt) g.legacy = false;
    if(index+1>=g.rev58)g.old58=false;
    if(index+1>=g.rev57)g.old57=false;
    if(index+1>=g.rev56)g.old56=false;
    if(index+1>=g.rev55)g.old55=false;
    if(index+1>=g.rev54)g.old54=false;
    if(index+1>=g.rev49)g.old49=false;
    if(index+1>=g.rev48)g.old48=false;
    if(index+1>=g.rev47)g.old47=false;
    if(index+1>=g.rev46)g.old46=false;
    if(index+1>=g.rev32) g.old32=false;
    if(index+1>=g.rev30) g.old30=false;
    n = it.next(d);
    if(g.old27&&index+1>=g.rev27){
      g.old27=false;
      g.pile=g.pile.filter(c=>c.id!==42);
      for(const x of g.ps){
        x.m=x.m.filter(c=>c.id!==42);
        if(x.last?.c?.id===42)x.last=null;
        if(x.noD){x.noD=false;if(x.wild)x.hand=x.hand.map(()=>"万能")}
      }
    }
    if(index+1>=g.rev24)g.old24=false;
    if(index+1>=g.rev23)g.old23=false;
    if (index + 1 === deckChange) retire();
    if(g.old22 && index+1>=g.rev22){
      g.old22=false;
      g.pile=g.pile.filter(c=>c.id!==114);
      if(!g.pile.length)g.attr=true;
      for(const x of g.ps){
        x.m=x.m.filter(c=>c.id!==114);
        if(x.weapon){delete x.weapon.broken;delete x.weapon.brokenBy}
        if(x.last?.c?.id===114)x.last=null;
      }
      recent=recent.filter(e=>e.card?.id!==114);
      g.log=g.log.filter(line=>!/(断刀斩|武器损坏|修复了)/.test(line));
      if(g.pending?.loot?.m)g.pending.loot.m=g.pending.loot.m.filter(c=>c.id!==114);
    }
  }
  g.old46=false;
  g.old47=false;
  g.old48=false;
  g.old49=false;g.old54=false;
  if (!saved) {
    input = n.value;
    intro();
    storeGame();
  } else dispatch(n);
}
const resolveOrigins53=new WeakMap();
function rememberXin53(c){
  const node=[...el("palms").querySelectorAll(".secret .leaf")].find(n=>n.cardKey===c);
  if(!node)return;
  const face=node.querySelector(".held")||node;
  resolveOrigins53.set(c,[...locationOf(face),parseFloat(node.style.getPropertyValue("--tilt"))||0]);
}
function next(d) {
  if (paused || !input) return;
  stopTicks();
  clearInterval(clock);
  clearTimeout(autoT);
  if(page==="draft" && input.kind==="draw" && input.who===0 && !world.querySelector(".draftCurtain")){
    const curtain=document.createElement("div"), pending=input;
    curtain.className="riftVeil draftCurtain";
    curtain.style.pointerEvents="auto";
    world.append(curtain);
    setTimeout(()=>{
      if(input!==pending || paused || !curtain.isConnected){curtain.remove();return}
      next(d);
    },330);
    return;
  }
  if(page==="match" && input.kind!=="fx" && input.who===0){
    if(me.hero===95 && armed?.op?.action==="asKill")rememberXin53(armed.op.c);
    waiting=false;
    el("notice")?.replaceChildren();
  }
  clearDecision();
  if (
    input.fx === "inspect" &&
    (input.success ? input.target : input.who) === 0
  )
    sources.secret.set(input.inspection, [800, 450, 216]);
  if (input.transfer && input.target === 0 && !input.wearable) {
    const pts = [...floating.querySelectorAll(".gift")].map(locationOf);
    if (input.ordinary) sources.steel = pts;
    else if (pts.length) g.secretGift = pts[0];
  }
  floating.innerHTML = "";
  armed = null;
  drag = null;
  underlay = false;
  picked = [];
  if (el("prompt")) el("prompt").innerHTML = "";
  if (el("targetLine")) el("targetLine").innerHTML = "";
  backtrack = input.kind==="aim" && input.title?.includes("强征") ? backtrack :
    input.kind === "action" && input.who === 0
      ? { index: journal.length, started, limit }
      : null;
  if (input.kind !== "fx") {
    if (input.kind === "hero" && input.who === 0 && input.opts[d])
      say(input.opts[d].val, "开局选择英雄确认时", input.who === 0);
    if (input.who === 0 && ["rune", "spell"].includes(input.kind))
      loadout[input.kind] = d;
    journal.push(d);
    storeGame();
  }
  const selectedCopy=input.who===0 && input.kind==="pay" && input.title.startsWith("故技重施")
    ? el("palms")?.querySelectorAll(".steel .leaf")[d?.[0]] : null;
  const n = it.next(d);
  if(selectedCopy && me.m.at(-1)?.copy)sources.secret.set(me.m.at(-1),locationOf(selectedCopy));
  dispatch(n);
}
function auto(ms, fn) {
  if(cfg.eco&&ms>40)requestAnimationFrame(()=>{
    if(cfg.eco&&world.getAnimations)for(const anim of world.getAnimations({subtree:true}))sampleFrames(anim);
  });
  const id = seq;
  autoT = setTimeout(() => {
    if (!paused && id === seq) fn();
  }, ms);
}
function dispatch(n) {
  if (n.done) {
    stop();
    if(g.ranked){
      const id=String(g.seed),book=settle(ledger(),id,breakdown(me.role,g.winner,me.kills).total);
      g.scoreAfter=book.entries[id];
      set("points54",book);
      if(ledger().entries[id]!=null)set("rankSave54",null);
    }else set("game25",null);
    page = "finish";
    top();
    let win =
      g.winner === me.role || (g.winner === "执政官" && me.role === "护卫");
    if(!win)sound("lose");
    world.className = "finished";
    musicTheme(win ? "victory40" : "finish");
    content.innerHTML = finale(win);
    return;
  }
  const previous=input;
  input = n.value;
  // Present the conversion with the actual strike/response, retaining the log entry.
  if(page==="match" && input.hero===95 && input.fx==="ability" && input.text==="果决"){
    configureCue(input);
    rememberPlay(input);
    return next();
  }
  if(page==="match" && input.hero===95 && input.overlay && input.card){
    input.skillName="果决";
    if(input.who===0){
      if(!resolveOrigins53.has(input.card))rememberXin53(input.card);
      input.xinStart=resolveOrigins53.get(input.card);
      resolveOrigins53.delete(input.card);
    }
  }
  if(input.barrelNo){
    const badge=el("seats")?.children[input.target]?.querySelector('[aria-label^="火药桶"]');
    if(badge)input.blastOrigin=locationOf(badge);
  }
  // Submit the existing card decision so saves and replay retain the exact card.
  if(queuedBarrel && input.kind==="secrets" && input.who===0 && input.title.startsWith("枪火谈判")){
    const choice=input.opts.findIndex(o=>o.card===queuedBarrel);
    queuedBarrel=null;
    if(choice>=0)return next(choice);
  }
  if(input.kind==="action")queuedBarrel=null;
  if(input.ordinary && input.transfer && input.who===0 && el("palms")){
    const before=fanSnapshot("steel");
    input.departures=input.faces.map(face=>{
      const i=before.findIndex(b=>b.key===face||b.key==="万能");
      return i>=0?before.splice(i,1)[0].point:null;
    });
  }
  if(el("seatTimers"))el("seatTimers").replaceChildren();
  if(page==="match"){
    if(input.kind==="rps"||input.fx==="roll"){
      clearArrows();
      world.classList.add("judging");
      if(input.kind==="rps"&&!input.secondRoll){
        el("signs42")?.remove();
        if(input.who!==0 && input.opponent!==0)signChoices42(input,true);
      }
    }else if(!input.title?.includes("先驱") && !input.text?.includes("先驱") && input.fx!=="judgeWin" && input.fx!=="drop"){
      if(world.classList.contains("judging"))el("skillDock39")?.replaceChildren();
      el("signs42")?.remove();
      world.classList.remove("judging");
    }else if(input.title?.includes("先驱")||input.fx==="drop")el("signs42")?.remove();
  }
  responseDue = previous?.fx === "request" && previous.who === input.who && input.kind === "respond" && !!input.requested;
  waiting = false;
  started = performance.now();
  if (
    input.who !== 0 ||
    !(
      ["pay", "multi"].includes(input.kind) &&
      /^(强征 · |购买 |选择目标 · |重铸 · )/.test(input.title)
    )
  )
    backtrack = null;
  if (
    page === "draft" &&
    (input.fx === "start" || (g.stage !== "选将" && g.stage !== "起手牌"))
  )
    arena();
  if (page === "match") {
    // Hold the previous health strip until its impact can be presented.
    const queuedHeal=input.fx==="heal" && (visuals.length || input.who!==0 || input.skillName==="橘子疗法" || pinned || g.active!==0 || input.angel);
    if(busyVisual && (input.barrelNo || queuedHeal || ["hit","absorb","revive","death"].includes(input.fx))){
      input.awaitPresentation=true;
      resumeTask();
      return;
    }
    const localPick = input.who===0 && (isCardPick(input) || (input.fx==="draw" && (input.purchase || input.chosen)));
    if(busyVisual && !localPick && (input.ward || input.title?.startsWith("低语") || ["draw","secrets","secretsMulti"].includes(input.kind) ||
       ["draw","refill","deal","trap"].includes(input.fx))){
      input.awaitPresentation=true;
      resumeTask();
      return;
    }
    refresh();
    if (me.dead && !spec && !(g.ranked&&result(g.ps))) {
      spec = true;
      storeGame();
      open(
        '<div class="roleIntro"><h1>你已阵亡</h1><p>其余玩家身份仍然保密。</p>' +
          (g.ranked?btn("quick54","快速结算","gold")+btn("close","观战"):
          btn("close", "继续观战", "gold")+btn("home", "返回主界面")) +
          "</div>",
        "compact",
      );
      return;
    }
  }
  if (input.kind !== "fx") storeGame();
  resumeTask();
}
function turnLabel(a) {
  if (a.fx === "endTurn") return "回合结束";
  if (a.fx === "turn")
    return a.text.includes("跳过")
      ? a.text.replace(/^.*跳过/, "跳过")
      : "回合开始";
  return "";
}
// Private response windows share a clock so nobody can infer a hidden card.
function seatClocks(duration = 0) {
  const root = el("seatTimers");
  if (!root) return;
  const a = input;
  const shared = a.fx==="wardWait" || a.ward || a.race || a.bladeChoice || a.rescueTarget != null;
  const ids = a.kind==="rps"?[a.who]:shared ? g.ps.filter(p=>!p.dead).map(p=>p.id)
    : a.kind === "rps" ? [a.who,a.opponent] : [a.who];
  const label = a.kind==="rps" ? "猜拳" : shared ? "等待响应"
    : a.kind==="action" ? "出牌" : a.kind==="draw" ? "摸牌"
    : a.kind==="drop" ? "弃牌" : a.kind==="respond" || a.requested ? "响应" : "选择";
  root.innerHTML = [...new Set(ids)].filter(id=>spots[id]).map(id=>{
    const [x,y]=spots[id];
    const mine=id===0 && isMine();
    return '<div class="seatTime '+(mine?'personal':'')+'" style="left:'+(x-87)+'px;top:'+(y-(spots[id]===originalSpots[0]?176:212))+'px"><i></i><span>'+
      (mine ? (shared?"请响应":"请"+label) : shared ? label : label+" · 思考中")+
      '</span><b></b></div>';
  }).join("");
  root.classList.toggle("rpsTime",a.kind==="rps"||world.classList.contains("judging"));
  root.classList.remove("urgent");
  if(duration) root.querySelectorAll("i").forEach(n=>n.animate(
    [{transform:"scaleX(1)"},{transform:"scaleX(0)"}],{duration,fill:"forwards"}));
}
function runClock(bar,left,total){
  bar.animate([{transform:"scaleX("+Math.min(1,Math.max(0,left/total))+")"},{transform:"scaleX(0)"}],{duration:Math.max(0,left*1000),fill:"both"});
}
function updateClocks(left,total){
  const root=el("seatTimers");
  if(!root)return;
  root.classList.toggle("urgent",left<=3);
  for(const row of root.children){
    if(!row.firstElementChild.getAnimations().length) runClock(row.firstElementChild,left,total);
    row.lastElementChild.textContent=Math.max(0,Math.ceil(left))+"s";
  }
}
function resumeTask() {
  if (!input || !g || page === "finish") return;
  clearInterval(clock);
  clearTimeout(autoT);
  let a = input,
    p = g.ps[a.who];
  if(a.awaitPresentation){
    if(busyVisual){auto(45,resumeTask);return}
    delete a.awaitPresentation;
    started=performance.now();
    refresh();
    if(a.kind!=="fx")storeGame();
  }
  if (a.kind === "fx") {
    if(a.hero===103 && a.skillName==="枪火谈判" && a.fx==="ability" && !a.text.includes("引爆"))voiceEvent(a);
    if((a.royalPick || a.title?.startsWith("宝藏发掘")) && a.who===0){
      configureCue(a);
      dockSkill(abilityPanel(a));
      rememberPlay(a);
      voiceEvent(a);
      next();
      return;
    }
    if(a.fx==="armorGuard"){
      if(busyVisual){auto(45,resumeTask);return}
      rememberPlay(a);
      const slot=el("seats").children[a.who]?.querySelector(".eqlist .eq:last-child");
      if(slot){
        const [x,y,w]=locationOf(slot);
        const pulse=document.createElement("div");
        pulse.className="armorGuard36";
        pulse.style.cssText="left:"+x+"px;top:"+y+"px;width:"+w+"px;height:"+w+"px";
        pulse.innerHTML="<b>减伤 "+a.reduced+"</b>";
        world.append(pulse);
        setTimeout(()=>pulse.remove(),1200);
      }
      auto(440,()=>next());return;
    }
    if(a.fx==="dry"){
      if(busyVisual){auto(40,resumeTask);return}
      rememberPlay(a);
      floating.innerHTML='<div class="dry27">'+avatar(a.who)+'<strong>低语 · 无合法目标</strong><span>本次未开枪，枪序不变</span></div>';
      auto(2600,()=>next());return;
    }
    if(a.fx==="wardWait"){
      if(busyVisual){auto(45,resumeTask);return}
      const span=(850+Math.random()*1750)/cfg.speed;
      seatClocks(5000);
      auto(span,()=>next());return;
    }
    if(a.converting){voiceEvent(a);auto(0,()=>next());return}
    if(a.fx==="judgeWin"){voiceEvent(a);auto(0,()=>next());return}
    if(["bounty","hit","absorb","death"].includes(a.fx)&&busyVisual){auto(45,resumeTask);return}
    if(a.fx==="coin"&&!a.purchasePlayed){a.purchasePlayed=true;purchaseSound()}
    if (a.resolved) {
      rememberPlay(a);
      auto(0, () => next());
      return;
    }
    if(a.fx==="draw" && a.triggerType && a.who===0)voiceEvent(a);
    if (a.ordinary && !a.transfer && a.who === 0 && g.chosenDraw) {
      a.pickedUp = true;
      g.chosenDraw = false;
    }
    if(a.fx==="draw"&&a.why==="赏金"){
      rememberPlay(a);
      auto(0,()=>next());
      return;
    }
    if (a.fx === "draw" && a.why === "护卫" && !a.ordinary) {
      auto(0, () => next());
      return;
    }
    if (a.who === 0 && ["deal", "refill"].includes(a.fx)) {
      rememberPlay(a);
      if(a.fx!=="deal")sound("draw");
      if (a.fx === "deal") el("notice").innerHTML = summary(a);
      auto(0, () => next());
      return;
    }
    // The fan owns arrival animations. A settled draw needs no presentation timer.
    if(a.fx==="draw" && a.who===0 && a.why==="摸牌" && !g.old46 && !g.attr){
      rememberPlay(a);
      if(a.hero===91){configureCue(a);voiceEvent(a);dockSkill(abilityPanel(a))}
      auto(Math.max(0,(a.landing||0)-performance.now()-90),()=>next());
      return;
    }
    if(a.fx==="draw" && a.who===0 && a.why==="阶段神秘牌"){
      rememberPlay(a);
      next();
      return;
    }
    if (a.fx==="draw" && a.who===0 && (a.purchase || a.recast || (a.pickedUp && a.why==="摸牌"))) {
      if(!a.purchase && !a.recast) rememberPlay(a);
      next();
      return;
    }
    if (a.purchase || a.recast) {
      auto(0, () => next());
      return;
    }
    if (page === "match") {
      if (
        busyVisual &&
        ((a.hero===96&&a.strikeNo) || a.barrel || a.skillName==="橘子疗法" || a.fx==="curtainCall" || a.pin ||
          pinned ||
          ["rescueGold", "revive", "recast", "refill", "drop"].includes(a.fx) ||
          g.ps[a.who]?.singing ||
          ["inspect", "mana"].includes(a.fx) ||
          a.fx === "plant" ||
          a.fx === "deal" ||
          a.transfer ||
          a.fx === "endTurn" ||
          a.fx === "turn" ||
          a.fx === "start" ||
          a.who !== 0)
      ) {
        auto(80, resumeTask);
        return;
      }
      effect(a);
    } else auto(40, () => next());
    return;
  }
  let human = a.who === 0 && !me.dead;
  if (page === "draft") {
    if(a.kind==="seventh"){auto(10,()=>next(human?(loadout.seventh??a.def):a.def));return}
    if (human && ["rune", "spell"].includes(a.kind) && loadout.locked) {
      auto(10, () => next(loadout[a.kind] ?? a.auto));
      return;
    }
    if (a.kind === "hero" || human) draft(a);
    else {
      auto(24, () => next(a.def));
      return;
    }
  }
  if (!human) {
    if(responseDue || (a.kind==="rps" && (a.opponent===0 || a.secondRoll))){
      auto(0,()=>next(a.def));
      return;
    }
    let o = a.opts[a.def],
      wait =
        2.05 *
        (a.kind === "hero"
          ? 730
          : a.kind === "action"
            ? o?.action === "end"
              ? 930
              : o?.action === "cast"
                ? 2050 + (a.opts.length % 5) * 170
                : 1110 + (a.opts.length % 4) * 145
            : a.kind === "respond"
              ? 780
              : 550);
    const botDelay = .68*(a.ward?(850+Math.random()*1750)/cfg.speed:a.requested
      ? (950 + Math.random() * 650) / cfg.speed
      : wait / cfg.speed);
    if (page === "match") {
      seatClocks(a.ward?5000:botDelay);
      el("targetLine").innerHTML = "";
    }
    auto(botDelay, () => next(a.def));
    return;
  }
  waiting = true;
  if (page === "match") seatClocks();
  if (page === "match" && a.kind !== "action") {
    el("notice").textContent = "";
    if (directMode()) {
      directPanel();
    } else if (a.kind==="respond" && a.title?.startsWith("先驱")){
      el("notice").innerHTML='<span>先驱 · 选择一张神秘牌重判</span>'+btn("ans:"+a.auto,"放弃","tiny");
    } else if (a.ward) {promptBox(a);
    } else if (answering()) {
      el("notice").innerHTML =
        "请打出" +
        rich(a.requested||a.title) +
        "　" +
        btn("ans:" + a.auto, "放弃", "tiny");
    } else promptBox(a);
  }
  if(page==="match"&&!a.alerted&&(["respond","rps"].includes(a.kind)||a.title?.startsWith("低语"))){a.alerted=true;sample("attention27")}
  // Only cancellation resumes the previous decision. A new prompt owns its full budget.
  limit =
    a.kind === "action"
      ? (resumeLimit ?? 20)
      : page === "draft" && a.kind === "rune"
        ? 30
        : a.time;
  resumeLimit = null;
  let ticking27=false;
  const tick = () => {
    if (paused || el("prompt")?.querySelector(".landing")) return;
    let left = limit - (performance.now() - started) / 1000;
    if (el("timer") && !el("prompt")?.querySelector(".pickStage"))
      el("timer").innerHTML =
        '<div class="timebar ' +
        (left < 3 ? "urgent" : "") +
        '"><div style="width:' +
        Math.min(
          100,
          Math.max(0, (left / (a.kind === "action" ? 20 : limit)) * 100),
        ) +
        '%"></div><b>' +
        I("clock") +
        Math.max(0, Math.ceil(left)) +
        "</b></div>";
    const pickClock=el("prompt")?.querySelector(".pickClock");
    if(pickClock){
      const bar=pickClock.firstElementChild;
      if(bar.getAnimations().some(a=>a.playState==="paused"))bar.getAnimations().forEach(a=>a.cancel());
      if(!bar.getAnimations().length)runClock(bar,left,limit);
      pickClock.classList.toggle("lastTicks",left<=3);
      pickClock.lastElementChild.textContent=Math.max(0,Math.ceil(left))+"s";
    }
    if(page==="match") updateClocks(left,a.kind==="action"?20:limit);
    if(!ticking27&&left<=5&&left>0){
      ticking27=true;
      tickLast(left);
    }
    if (left <= 0 && backtrack) {
      rewind(true);
      return;
    }
    if (left <= 0 || (a.race && performance.now() - started > a.race)) {
      if (a.race && left > 0) notify("其他英雄抢先使用了传送");
      if (page === "draft" && human && ["rune", "spell"].includes(a.kind)) {
        loadout.locked = true;
        next(loadout[a.kind] ?? a.auto);
      } else next(a.auto);
    }
  };
  clock = setInterval(tick, 100);
  tick();
}
let trail = [];

function summary(a) {
  if(a.fracture)return damageText(a)+" · "+rich(M[122].n)+" 破碎血槽 ×"+a.fracture;
  if(a.treasure)return avatar(a.who)+" 通过 "+rich("宝藏发掘")+" 获得 1 张神秘牌";
  if(a.counterWard!=null)return avatar(a.who)+rich(M[48].n)+" 反制 "+avatar(a.counterWard)+rich(M[48].n);
  if(a.wardAlly)return avatar(a.who)+" 打出 "+rich(M[48].n)+" 保护 "+avatar(a.target);
  if (a.fx==="refill" && a.text.includes("重铸")) return avatar(a.who)+" 重铸补摸 1 张神秘牌";
  if(a.hireTargets)return avatar(a.who)+rich("强征")+" → "+avatar(a.target)+" → "+a.hireTargets.map(avatar).join("");

  if(a.spellId!=null)return avatar(a.who)+" 发动"+spells[a.spellId]+" "+rich(spells[a.spellId])+(a.target!=null&&a.target!==a.who?" → "+avatar(a.target):"")+(a.detail?" "+esc(a.detail):"");
  if (a.fx === "draw" && ["巨神之力", "凝汇"].includes(a.why))
    return (
      avatar(a.who) +
      " " +
      a.why +
      " · 补 " +
      a.qty +
      " 张" +
      (a.ordinary ? "手牌" : "神秘牌") +
      "，共 " +
      (a.ordinary ? g.ps[a.who].hand : g.ps[a.who].m).length +
      " 张"
    );
  if(a.overlay && a.card)return avatar(a.who)+" "+rich(M[a.card.id].n)+" 作 "+rich(a.overlay)+" → "+(a.answerTo?rich(M[a.answerTo].n):(a.recipients||[a.target]).map(avatar).join(""));
  if (a.answerTo)
    return (
      avatar(a.who) +
      " 打出 " +
      rich(a.as || a.hand || M[a.card.id].n) +
      " → " +
      rich(M[a.answerTo].n)
    );
  if (a.inspection)
    return (
      avatar(a.target) +
      " 搜查 " +
      avatar(a.who) +
      " " +
      rich(M[a.inspection.id].n) +
      (a.success ? " 猜中并获得" : " 猜错归还")
    );
  if (a.cardOwner != null)
    return (
      avatar(a.cardOwner) + " " + rich(M[a.card.id].n) + " · " + esc(a.text)
    );
  if(a.fx==="absorb")return avatar(a.target)+" 护盾抵挡 "+a.num+" 点伤害";
  if (a.fx === "hit") return damageText(a);
  if (a.fx === "soul")
    return (
      avatar(a.who) +
      " 安魂曲 → " +
      avatar(a.target) +
      " 剩余 " +
      a.remaining +
      " 层"
    );
  if (a.fx === "ability" && a.who != null) {
    const who = name(g.ps[a.who]),
      text = String(a.text || "")
        .replace(who, "")
        .trim();
    return (
      avatar(a.who) +
      " " +
      brief(text) +
      (a.target != null &&
      a.target !== a.who &&
      !text.includes(name(g.ps[a.target]))
        ? " → " + avatar(a.target)
        : "")
    );
  }
  if (a.fx === "endTurn") return avatar(a.who) + " 回合结束";
  if (a.fx === "deal")
    return (
      avatar(a.who) +
      " 购买了 " +
      a.qty +
      ' 张 <img class="deckThumb" src="art/60.webp" alt="神秘牌">'
    );
  if (a.fx === "trap")
    return (
      avatar(a.target) +
      " " +
      brief(a.reason) +
      "摸到 " +
      avatar(a.who) +
      " 的蘑菇"
    );
  const what = a.card
    ? M[a.card.id].n
    : a.hand ||
      (a.fx === "slash" ? "杀" : a.fx === "recast" ? "重铸 ×" + a.qty : "");
  if (a.fx === "drop")
    return (
      avatar(a.who) +
      " 弃置 " +
      a.cards.map((c) => rich(typeof c === "string" ? c : M[c.id].n)).join("")
    );
  if (a.fx === "counter" && a.why === "清除火药桶")
    return avatar(a.who) + rich("使用杀清除火药桶");
  if (a.fx === "recast")
    return (
      avatar(a.who) + " 重铸 " + a.cards.map((c) => rich(M[c.id].n)).join("")
    );
  if (a.transfer)
    return (
      avatar(a.who) +
      rich((a.faces || a.loot.map((c) => M[c.id].n)).join("")) +
      " → " +
      avatar(a.target)
    );
  if (!what) return rich(a.text);
  const targets = [...new Set(a.recipients || [a.target])].filter(
    (i) => i != null && i !== a.who,
  );
  const to = targets.length
    ? " → " + targets.map(avatar).join("")
    : a.card?.id === 26
      ? " → 全场"
      : "";
  return avatar(a.who) + rich(what) + to;
}
let pinned = null,
  replies = [],
  recent = [],
  selection = [],
  accept = null;
function textTip(title, html) {
  return (
    '<div class="infobox">' +
    (title ? "<strong>" + esc(title) + "</strong>" : "") +
    html +
    "</div>"
  );
}
function cardHint(a) {
  return (
    (a.text || "") +
    (a.detail
      ? " · " + a.detail
      : a.spellId != null
        ? " · " + spellText[a.spellId]
        : "") +
    (a.hand === "闪"
      ? " · 响应杀，抵挡一次攻击。"
      : a.hand === "杀" || a.fx === "slash"
        ? " · 主动攻击目标，也可打出响应武斗等效果。"
        : "")
  );
}
function face26(c){
  if(!c.card)return handHTML(c.hand||"杀");
  return smallCard(c.card)+(c.overlay?'<span class="over26">'+c.overlay+'</span>':"");
}
function fadeReply(node){
  const [x,y,w]=locationOf(node),h=node.getBoundingClientRect()[rotated?"width":"height"]/zoom;
  node.getAnimations().forEach(a=>a.cancel());
  node.classList.add("leaving41");
  node.classList.remove("responseCard");
  world.append(node);
  node.style.cssText="position:absolute;pointer-events:none;animation:none;transition:none;z-index:8;left:"+x+"px;top:"+y+"px;width:"+w/.68+"px;height:"+h/.68+"px;margin:0;translate:-50% -50%";
  node.animate([{transform:"scale(.68)",opacity:1},{transform:"translate(-32px,-16px) scale(.51)",opacity:0}],{duration:380,easing:"ease-out",fill:"both"}).onfinish=()=>node.remove();
}
function ignite41(a){
  const [x,y]=a.blastOrigin||spots[a.target];
  const burst=document.createElement("div");
  burst.className="burst41";
  burst.style.cssText="left:"+x+"px;top:"+y+"px";
  burst.innerHTML='<b>火药桶</b><i></i>';
  world.append(burst);
  for(let i=0;i<22;i++){
    const spark=document.createElement("em"),angle=i*2.4,r=42+i%6*13;
    burst.append(spark);
    spark.animate([{opacity:1,transform:"scale(1)"},{opacity:0,transform:"translate("+Math.cos(angle)*r+"px,"+(Math.sin(angle)*r+20)+"px) rotate("+i*71+"deg) scale(.3)"}],{duration:480+i*13,easing:"ease-out",fill:"both"});
  }
  setTimeout(()=>burst.remove(),850);
}
function flyXin53(node,a,end,duration){
  const [x,y,w,angle]=a.xinStart;
  const start="translate("+(x-800)+"px,"+(y-450)+"px) rotate("+angle+"deg) scale("+w/node.offsetWidth+")";
  node.style.setProperty("animation","none","important");
  node.animate([{transform:start},{transform:end}],{duration,easing:"cubic-bezier(.22,.62,.24,1)"});
  node.querySelector(".mini")?.animate([{filter:"brightness(1)"},{filter:"brightness(.47)"}],{duration:duration*.45});
  node.querySelector(".over26")?.animate([{opacity:0},{opacity:1}],{duration:duration*.45,fill:"backwards"});
  sound("moveCard");
}
function updateGround() {
  const b = el("ground"),
    a = recent[0];
  if (!b) return;
  if(b.last!==a)b.querySelectorAll(".responseCard").forEach(fadeReply);
  if(b.last!==a)b.latest=null;
  if(!a){b.replaceChildren();b.last=null;return;}
  if (b.last === a) {
    renderReplies(b);
    return;
  }
  const returning=b.last?.barrel && !a.barrel && recent.includes(a) && b.last.previous===a;
  const previous=returning ? [...b.querySelectorAll(".played:not(.responseCard)")].slice(1).map(n=>getComputedStyle(n).transform) : [];
  b.last = a;
  const owner = a.cardOwner ?? a.who;
  const [x, y] = cardPoint(
    owner,
    a.card || a.as || a.fromSecret ? "secret" : "hand",
  );
  b.style.setProperty("--travel", cfg.speed === 1 ? "960ms" : cfg.speed===2.5?"380ms":"710ms");
  const source = el("seats")?.children[owner];
  if(!returning)source?.animate(
    [
      { filter: "brightness(1)" },
      { filter: "brightness(1.8) drop-shadow(0 0 16px #ffce62)", offset: 0.2 },
      { filter: "brightness(1)" },
    ],
    { duration: 920 },
  );
  b.style.setProperty("--gx", x - 800 + "px");
  b.style.setProperty("--gy", y - 450 + "px");
  b.innerHTML =
    recent
      .map(
        (c, i) =>
          '<div class="played ago' +
          i +
          '" ' +
          (c.card ? tagCard(c.card) : 'data-hint="' + esc(cardHint(c)) + '"') +
          ">" +
          face26(c) +
          (c.barrel?'<strong class="barrelLabel">火药桶</strong>':"")+
          '<div class="playedOwner">' +
          avatar(c.cardOwner ?? c.who) +
          "</div>" +
          "</div>",
      )
      .join("") +
    '<span class="playedBy">' +
    summary(a) +
    "</span>";
  if(a.xinStart&&!returning)flyXin53(b.querySelector(".ago0"),a,"none",cfg.speed===1?780:560);
  if(returning){
    [...b.querySelectorAll(".played")].forEach((node,i)=>{
      node.style.setProperty("animation","none","important");
      const end=getComputedStyle(node);
      node.animate([
        {transform:previous[i]||"translateX(330px) scale(.55)",opacity:previous[i]?1:0,filter:"brightness(.68)"},
        {transform:end.transform,opacity:1,filter:end.filter}
      ],{duration:460,easing:"cubic-bezier(.2,.7,.24,1)"});
    });
  }
  renderReplies(b);
}
function renderReplies(b) {
  if(!replies.length){
    b.latest=null;
    b.querySelectorAll(".responseCard").forEach(fadeReply);
    return;
  }
  if (b.latest === replies[0]) return;
  b.latest = replies[0];
  const old = [...b.querySelectorAll(".responseCard")];
  for (const node of old) if (!replies.includes(node.play)) fadeReply(node);
  replies.forEach((c, i) => {
    let node = old.find((n) => n.play === c);
    const end = "translateX(" + (-163 - i * 128) + "px) scale(.68)";
    if (!node) {
      node = document.createElement("div");
      node.className = "played responseCard";
      node.play = c;
      node.innerHTML =
        face26(c) +
        '<div class="playedOwner">' +
        avatar(c.cardOwner ?? c.who) +
        "</div>";
      if (!c.card) node.dataset.hint = cardHint(c);
      b.append(node);
      const [x, y] = cardPoint(
        c.cardOwner ?? c.who,
        c.card || c.as ? "secret" : "hand",
      );
      if(c.xinStart){
        node.style.transform=end;
        flyXin53(node,c,end,cfg.speed===1?760:490);
        return;
      }
      sound("moveCard");
      node.animate(
        [
          {
            transform:
              "translate(" + (x - 800) + "px," + (y - 450) + "px) scale(.32)",
            filter: "brightness(1.7)",
          },
          { transform: end, filter: "brightness(1)" },
        ],
        {
          duration: cfg.speed === 1 ? 760 : 490,
          easing: "cubic-bezier(.25,.05,.18,1)",
        },
      );
    }
    node.style.transform = end;
  });
}
function directMode() {
  if (!waiting || !isMine() || page !== "match") return "";
  if (
    input.kind === "drop" ||
    (input.kind === "pay" && /^(买活|弃置|故技重施)/.test(input.title))
  )
    return "pick";
  if (input.kind === "respond" && input.title.startsWith("救援 ·"))
    return "save";
  if (input.title === "弃置哪种牌？") return "discardType";
  return "";
}
function directPanel() {
  const mode = directMode(),
    a = input,
    save = mode === "save",
    type = mode === "discardType",
    max = save ? a.rescueCost : type ? 1 : a.max;
  const gold = a.opts.findIndex((o) => o.val === 2),
    potion = a.opts.findIndex((o) => o.val === 1 && o.card);
  let title = save
    ? (a.songRescue ? "安魂曲  " : "") +
      "救援 " +
      name(g.ps[a.rescueTarget]) +
      "  " +
      [gold >= 0 ? "选"+max+"张手牌" : "", potion >= 0 ? "腐败药水" : ""]
        .filter(Boolean)
        .join("或")
    : type
      ? "点选要弃置的牌"
      : a.title;
  const valid = save
    ? picked.length === max || picked[0] === -1
    : picked.length === max;
  el("notice").innerHTML =
    brief(title) +
    "　" +
    btn(
      "directOK",
      save && picked[0] === -1
        ? "使用腐败药水"
        : (save ? "买活" : type || a.kind === "drop" ? "弃置" : "确认") +
            " " +
            picked.length +
            "/" +
            max,
      "gold tiny",
    ) +
    (save ? btn("ans:" + a.auto, "放弃", "tiny") : "");
  el("notice").querySelector('[data-do="directOK"]').disabled = !valid;
  for (const field of ["steel", "secret"]) {
    const magic = field === "secret";
    document.querySelectorAll("." + field + " .leaf").forEach((leaf, i) => {
      const c = magic ? me.m[i] : me.hand[i];
      let k = save
        ? magic
          ? potion >= 0 && a.opts[potion].card === c
            ? -1
            : null
          : gold >= 0
            ? i
            : null
        : type
          ? magic
            ? me.m.filter((v) => v.id !== 97).indexOf(c)
            : i
          : magic
            ? a.opts.findIndex((o) => o.card === c)
            : a.opts[0]?.hand
              ? i
              : null;
      if (c == null || k == null || (!save && k < 0)) return;
      const code = type && magic ? 100 + k : k;
      leaf.dataset.direct = code;
      leaf.classList.toggle("eligible",!a.title.startsWith("故技重施")||!picked.length||picked.includes(code));
      leaf.classList.toggle("chosenLeaf", picked.includes(code));
    });
  }
}
function directTap(k) {
  const mode = directMode(),
    max = mode === "save" ? input.rescueCost : mode === "discardType" ? 1 : input.max;
  if (picked.includes(k)) picked = picked.filter((i) => i !== k);
  else if (k === -1 || picked[0] === -1 || max === 1) picked = [k];
  else if (picked.length < max) picked.push(k);
  else return notify("已选满，点击已选牌可撤选");

  directPanel();
}
function submitDirect() {
  const mode = directMode(),
    list = [...picked];
  if (mode === "save") {
    const use = list[0] === -1;
    next(input.opts.findIndex((o) => o.val === (use ? 1 : 2)));
    if (!use && input.kind === "pay") next(list);
  } else if (mode === "discardType") {
    next(list[0] >= 100 ? 1 : 0);
    if (input.kind === "drop") next([list[0] % 100]);
  } else if (mode === "pick") next(list);
}
let payment = null;
function showPayment() {
  const costs = input.opts.filter((o) => o.action === "buy").map((o) => o.n),
    min = Math.min(...costs);
  const indices = payment.slice(),
    n = indices.length,
    ix = opt((o) => o.action === "buy" && o.n === n);
  el("palms").classList.add("paying");
  el("hud").classList.toggle("goldDeck",n>0);
  document
    .querySelectorAll(".steel .leaf")
    .forEach((b, i) => b.classList.toggle("chosenLeaf", indices.includes(i)));
  const attack =
    n === 1
      ? opt((o) => o.action === "slash" && o.hand === me.hand[indices[0]])
      : -1;
  armed =
    attack >= 0 ? { op: input.opts[attack], i: attack, pos: indices[0] } : null;
  document.querySelectorAll(".seat").forEach((node) => {
    node.classList.remove("pickedTarget");
    node.classList.toggle(
      "valid",
      !!armed?.op.targets?.some((t) => t.target === +node.dataset.seat),
    );
  });
  offerDecision(n ? "已选 " + n + " 张" : "点选手牌支付", [
    ...(attack >= 0 && rune(me, 3)
      ? [["杀", () => activate(attack, indices[0])]]
      : []),
    [
      ix < 0 ? "再选 " + (min - n) + " 张可购买" : "购买神秘牌 ×" + n,
      ix < 0
        ? null
        : () => {
            next(ix);
            if (input.kind === "pay" && input.title.startsWith("购买 "))
              next(indices);
          },
    ],
  ]);
}
function clearDecision() {
  choosingBarrel=false;
  el("palms")?.querySelectorAll(".barrelReady").forEach(n=>n.classList.remove("barrelReady"));
  el("hud")?.classList.remove("goldDeck");
  payment = null;
  el("palms")?.classList.remove("paying");
  selection = [];
  accept = null;
  if (el("decision")) el("decision").innerHTML = "";
  document
    .querySelectorAll(".chosenLeaf")
    .forEach((n) => n.classList.remove("chosenLeaf"));
}
function offerDecision(title, actions) {
  let owner = input;
  accept = (i) => {
    if (input !== owner || paused || !waiting) return;
    let fn = actions[i]?.[1];
    if (fn) {
      if(fn!==undoHire) clearDecision();
      fn();
    }
  };
  el("decision").innerHTML =
    (title ? "<strong>"+(title.includes('<span class="miniRef') ? title : brief(title))+"</strong>" : "") +
    actions
      .map(([label, fn], i) =>
        fn
          ? btn("commit:" + i, label, "gold")
          : '<button disabled class="btn">' + label + "</button>",
      )
      .join("") +
    btn(
      "dismiss",
      title.includes("miniRef magic") || spells.includes(title) ? "×" : "取消",
    );
}
let choosingBarrel=false, queuedBarrel=null;
function barrelAction(){
  return me.hero===103 ? opt(o=>o.action==="skill" && o.skill===0) : -1;
}
function beginBarrel(card=null){
  const i=barrelAction();
  if(i<0 || !waiting)return;
  unarm();
  if(!card){
    choosingBarrel=true;
    el("palms").querySelectorAll(".secret .held").forEach((node,k)=>{
      if(me.m[k]?.id!==97)node.classList.add("barrelReady");
    });
    offerDecision("火药桶 · 选择神秘牌",[]);
    return;
  }
  const index=me.m.indexOf(card);
  if(index<0 || card.id===97)return;
  armed={i,op:input.opts[i],barrelCard:card};
  selection=[index];
  refresh(true);
  el("palms").querySelectorAll(".secret .leaf")[index]?.classList.add("chosenLeaf");
  offerDecision("火药桶 · 选择目标",[]);
}
function chooseSecret(k) {
  if (!waiting || !isMine() || input.kind !== "action") return;
  const c = me.m[k];
  if(choosingBarrel || armed?.barrelCard){
    if(armed?.barrelCard===c)unarm();
    else if(c && c.id!==97)beginBarrel(c);
    return;
  }
  const barrel=barrelAction()>=0;
  if (!barrel && me.spent >= useLimit(me)) {
    const meter = el("palms").querySelector(".secretMeter");
    meter.getAnimations().forEach(a=>a.cancel());
    meter.animate([0,1,0,1,0].map(v=>({
      backgroundColor:"rgba(150,14,20,"+(v*.93)+")",
      boxShadow:"0 0 16px rgba(255,45,28,"+v+")",
      filter:"brightness("+(1+v*.55)+")"
    })),{duration:900,easing:"ease-in-out"});
  }
  if (!c || c.id === 97) return;
  const r = opt((o) => o.action === "recast"),
    can = r >= 0 && canRecast(g, me, c);
  if (
    (me.hero !== 110 || !can) &&
    (selection.includes(k) || armed?.op?.c === c)
  ) {
    unarm();
    return;
  }
  const prev = me.hero === 110 && can ? selection.slice() : [];
  const list = prev.includes(k) ? prev.filter((i) => i !== k) : [...prev, k];
  if (!list.length) return unarm();
  const cards = list.map((i) => me.m[i]),
    first = cards[0];
  const play =
    list.length === 1 ? opt((o) => o.action === (weaponSlash(me,first)?"asKill":"cast") && o.c === first) : -1;
  const op = input.opts[play];
  const strike=me.hero===95?opt(o=>o.action==="asKill"&&o.c===first):-1;
  const xin=strike>=0;
  if (!xin && op?.targets && !(can && first.id===40)) {
    activate(play);
    if (!can && !barrel) {
      document.querySelectorAll(".secret .leaf")[k]?.classList.add("chosenLeaf");
      selection = list;
      return;
    }
  } else unarm();
  selection = list;
  document
    .querySelectorAll(".secret .leaf")
    .forEach((b, i) => b.classList.toggle("chosenLeaf", list.includes(i)));
  const actions = [];
  if (op && (xin || !op.targets || (can && first.id===40))) actions.push(["使用", () => activate(play)]);
  if(strike>=0)actions.push(["作杀",()=>activate(strike)]);
  if (barrel) actions.push(["火药桶",()=>beginBarrel(first)]);
  if (can)
    actions.push([
      "重铸" + (cards.length > 1 ? " ×" + cards.length : ""),
      () => {
        next(r);
        if (input?.title?.startsWith("重铸 ·"))
          next(cards.map((x) => input.opts.findIndex((o) => o.card === x)));
      },
    ]);
  if (!actions.length) {
    const reason =
      first.id === 48
        ? "受到奇策影响时可打出"
        : me.spent >= useLimit(me) && first.id !== 45
          ? "本回合神秘牌次数已用完"
          : first.id === 68
            ? "请先装备武器"
            : first.id === 18
              ? "没有可回复生命的目标"
              : first.id === 42 && me.noD
                ? "本局已使用过"
                : first.id === 64 && !g.pile.length
                  ? "牌库已耗尽"
                  : first.id === 97
                    ? "通过种蘑菇放置"
                    : "当前没有合法目标或不满足使用条件";
    offerDecision(reason, []);
    return;
  }
  offerDecision(
    cards.length > 1
      ? "已选 " + cards.length + " 张"
      : !xin && op?.targets ? "选择目标" : "",
    actions,
  );
}
let trailQueue = [],
  trailClock = null;
function logRow(a) {
  const row = document.createElement("button");
  row.dataset.do = "log";
  if (a.inspection)
    row.dataset.card = a.inspection.id + "_" + a.inspection.color;
  else if (a.card)
    row.dataset.card = [
      a.card.id,
      a.card.color,
      +!!a.card.faded,
      +!!a.card.broken,
      a.card.forge || "",
    ].join("_");
  else row.dataset.hint = cardHint(a);
  const source = a.source;
  if(source.barrelNo || source.barrel || source.fx==="ability" || source.spellId!=null || source.fx==="mark")
    row.dataset.tone="skill";
  else if(source.fx==="slash" || source.why==="清除火药桶")
    row.dataset.tone="slash";
  else if(source.fx==="card" || source.overlay || source.as || source.fromSecret)
    row.dataset.tone="secret";
  else if(source.skillName)row.dataset.tone="skill";
  let text = a.caption;
  if(source.fx==="heal"){
    const recipient=source.target??source.who;
    const origin=source.angel ? rich(M[25].n)+" " : source.skillName ? esc(source.skillName)+" " : "";
    text=(source.who!==recipient ? avatar(source.who)+" → " : "") + avatar(recipient)+" "+origin+
      (source.num>0 ? "回复 "+source.num+" 点生命" : "生命已满");
  }else if(source.shieldGain){
    const recipient=source.shieldTo??source.target??source.who;
    const cause=source.gear ? rich(M[source.gear].n) : esc(source.skillName||source.text);
    text=avatar(source.who)+" "+cause+(recipient!==source.who?" → "+avatar(recipient):"")+
      (source.restored?" 回复 ":" 获得 ")+source.shieldGain+" 点护盾";
  }else if(source.fx==="revive"){
    text+=" · 回复 "+source.num+" 点生命";
  }else if(source.barrel){
    text=avatar(source.who)+" 将 "+rich(M[source.card.id].n)+" 作为火药桶 → "+avatar(source.target);
  }else if (turnLabel(source)) text = avatar(source.who) + " " + turnLabel(source);
  else if (
    source.fx === "card" &&
    source.card &&
    !source.answerTo && !source.wardAlly &&
    source.cardOwner == null
  )
    text =
      avatar(source.who) +
      " 使用 " +
      rich(M[source.card.id].n) +
      " " +
      esc(M[source.card.id].n) +
      (source.recipients?.length
        ? " → " + source.recipients.map(avatar).join("")
        : "");
  else if (source.fx === "ability" && source.skillName && source.spellId==null)
    text =
      avatar(source.who) +
      " 发动 " +
      esc(source.skillName) +
      (source.recipients?.length
        ? " → " + source.recipients.map(avatar).join("")
        : "");
  else if (source.hand && source.why && !source.answerTo)
    text += " · " + esc(source.why);
  row.innerHTML = '<span class="eventRow">' + text + "</span>";
  return row;
}
function refreshTrail() {
  const board = el("history");
  if (!board || page !== "match") return;
  updateGround();
  if (trailClock) return;
  if (board.matches(":hover") && board.children.length) return;
  if (!trailQueue.length) {
    if (!board.children.length)
      for (const item of trail) board.append(logRow(item));
    return;
  }
  const reading = board.scrollTop > 2;
  const before = board.scrollHeight;
  const row = logRow(trailQueue.shift());
  if (!reading) row.className = "logArrival";
  board.prepend(row);
  if (reading) board.scrollTop += board.scrollHeight - before;
  trailClock = setTimeout(() => {
    trailClock = null;
    refreshTrail();
  }, 520);
}
function rememberPlay(a) {
  if(a?.fx==="judgeWin"||a?.fx==="wardWait") return;
  if (!a || a === trail[0]?.source) return;
  if (a.resolved || a.endDuel) {
    if (pinned?.card.id === (a.endDuel ? 16 : a.resolved) || (!pinned && a.resolved && replies.some(r=>r.wardRoot===a.resolved))) {
      pinned=null;
      replies=[];
      updateGround();
    }
    if(a.resolved)return;
  }
  if (a.fx === "request" || a.fx === "start") return;
  if (
    !a.converting && a.fx !== "trap" &&
    (a.card || a.hand || (a.fx === "slash"))
  ) {
    if(a.wardRoot){
      const root=recent.find(item=>item.card?.id===a.wardRoot);
      if(root && root!==recent[0])recent=[root,...recent.filter(e=>e!==root)].slice(0,3);
      if(!a.wardAlly)a.answerTo=a.counterWard!=null?48:a.wardRoot;
      replies=[a,...replies].slice(0,3);
    } else if (pinned && !a.pin) {
      if (a.replyCard === pinned.card) a.answerTo = pinned.card.id;
      replies = [a, ...replies].slice(0, 3);
    } else {
      pinned = a.pin ? a : null;
      replies = [];
      if(a.barrel)a.previous=recent[0];
      recent = [a, ...recent].slice(0, 3);
    }
    updateGround();
  }
  const entry = { ...a, source: a, caption: summary(a) };
  trail.unshift(entry);
  if (page === "match") trailQueue.push(entry);

  refreshTrail();
}
let visuals = [],
  busyVisual = false,
  visualClock;
function flushVisuals() {
  clearTimeout(visualClock);
  visuals = [];
  busyVisual = false;
  el("replayFX")?.remove();
}
function enqueueVisual(a, html, ms) {
  visuals.push({ a, html, ms });
  playVisual();
}
function forgePulse(a){
  if(a.forgePlayed || !(a.enhance || a.gainAtk || a.gainRange))return;
  a.forgePlayed=true;
  if(a.enhance==="攻"||a.enhance==="距")sample("forge32");
  const slot=el("seats")?.children[a.who]?.querySelector(".eqlist .eq");
  if(!slot)return;
  const [x,y]=locationOf(slot);
  const tag=document.createElement("b");
  tag.className="forgeRise32";
  tag.style.top=y+"px";
  const atk=a.gainAtk || Number(["攻","双"].includes(a.enhance));
  const range=a.gainRange || Number(["距","双"].includes(a.enhance));
  tag.textContent=[atk && "伤害 +"+atk,range && "攻击距离 +"+range].filter(Boolean).join("　");
  tag.style.left=Math.max(130,Math.min(1470,x))+"px";
  world.append(tag);
  tag.onanimationend=()=>tag.remove();
  slot.animate([{filter:"brightness(1)"},{filter:"brightness(2.2) drop-shadow(0 0 10px #ffca50)",scale:1.13,offset:.22},{filter:"brightness(1)",scale:1}],{duration:950});
}
function playCue(a){
 if(["blast","revive","rescueGold"].includes(a.fx))return "silent26";
 if(a.fx==="equip")return a.acquired?"equip":"silent26";
 if(a.fx==="card"&&!a.barrel&&["武器","防具"].includes(M[a.card?.id]?.type))return "equip";
 return a.hand==="杀"?"slash":a.fx==="refill"?"draw":a.fx;
}
function playVisual() {
  if (busyVisual || !visuals.length) return;
  const { a, html, ms } = visuals.shift();
  busyVisual = true;
  const box = document.createElement("div");
  box.id = "replayFX";
  box.innerHTML = html;
  if(world.querySelector(".pickStage"))box.querySelector(".quickNote")?.remove();
  if(world.matches(".judging,:has(.pickStage,.ask,#layer.on)"))box.querySelector(".replayArrow")?.remove();
  dockSkill(box.querySelector(".skillFlash")?.outerHTML||"");
  world.append(box);
  rememberPlay(a);
  forgePulse(a);
  if(a.fx!=="coin")sound(playCue(a));
  voiceEvent(a);
  visualClock = setTimeout(() => {
    box.remove();
    busyVisual = false;
    playVisual();
  }, ms);
}
function damageText(a) {
  const source =
    a.who != null && a.who !== a.target ? avatar(a.who) + " → " : "";
  return source + avatar(a.target) + " " + brief(a.cause) + " −" + a.num;
}
let dockTimer;
function dockSkill(html){
  const dock=el("skillDock39");
  if(!dock || !html.includes("skillFlash"))return;
  clearTimeout(dockTimer);
  dock.innerHTML=html;
  dockTimer=setTimeout(()=>{if(!world.classList.contains("judging"))dock.replaceChildren()},3800);
}
function abilityPanel(a) {
  if (a.fx === "trap")
    return (
      '<div class="plantCount trapCount">' +
      avatar(a.target) +
      " " +
      brief(a.reason) +
      "摸到蘑菇</div>"
    );
  if (a.fx === "plant")
    return (
      '<div class="plantCount">' +
      avatar(a.who) +
      " 埋入 <b>" +
      a.qty +
      "</b> 张蘑菇</div>"
    );
  const p = g.ps[a.who],
    spell = a.spellId;
  if (!p || a.fx === "soul") return "";
  const title = spell != null ? spells[spell] : a.skillName;
  if (!title) return "";
  const targets = [
    ...new Set(a.recipients?.length ? a.recipients : [a.target]),
  ].filter((id) => id != null && id !== p.id);
  const text = a.layers
    ? "契约累计 " + a.layers + " 层"
    : a.shatter
      ? "护盾消散"
      : a.fx === "draw"
        ? "摸 " + a.qty + " 张" + (a.ordinary ? "手牌" : "神秘牌")
        : title === "安魂曲"
          ? "逐层释放 " + p.stack + " 层契约"
          : title === "巨神之力"
            ? "首次摸牌，选择补满一种牌"
            : title === "护卫"
              ? "成为杀的目标，先摸一张神秘牌"
              : title === "点燃"
                ? "禁止回血，回合结束受到 1 点伤害"
                : title === "契约"
                  ? ""
                  : brief(a.detail || (spell != null ? spellText[spell] : "")).split(
                      /[。；]/,
                    )[0];
  return (
    '<div class="skillFlash compactSkill ' +
    (spell != null ? "summon glow" + spell : "") +
    '">' +
    (spell != null ? spellImage(spell, a.detail) : portrait(p)) +
    "<div><strong>" +
    (spell!=null?avatar(a.who)+esc(name(p))+" · ":"")+esc(title) +
    (targets.length ? " → " + targets.map(avatar).join("") : "") +
    "</strong>" +
    (text ? "<p>" + text + "</p>" : "") +
    "</div></div>"
  );
}
function recastView(a, ms) {
  const [x, y] = cardPoint(
    a.who,
    a.slot || (typeof a.cards[0] === "string" ? "hand" : "secret"),
  );
  return (
    '<div class="recastStage'+(a.fx==="recast"?" forge":"")+'" style="--ms:' +
    ms +
    "ms;--fromX:" +
    (x - 800) +
    "px;--fromY:" +
    (y - 435) +
    'px"><strong>' +
    avatar(a.who) +
    (a.fx === "drop" ? " 弃置 " : " 重铸 · 弃置 ") +
    a.qty +
    " 张</strong><div>" +
    a.cards
      .map(
        (c,i) =>
          '<div style="--i:'+i+'"><b class="rcFace">' +
          (typeof c === "string" ? handHTML(c) : smallCard(c)) +
          "</b>"+(a.fx==="recast"?Array.from({length:10},(_,k)=>'<em style="--a:'+(k*36+i*13)+'deg;--d:'+(95+(k%3)*38)+'px"></em>').join(""):"")+"</div>",
      )
      .join("") +
    "</div></div>"
  );
}
function goldRescue(a, ms) {
  const [x, y] = cardPoint(a.who, "hand"),
    [tx, ty] = spots[a.target];
  return Array.from({length:a.qty},(_,i)=>i-(a.qty-1)/2)
    .map(
      (i) =>
        '<div class="rescueFlight" style="--ms:' +
        ms * 0.9 +
        "ms;--delay:" +
        ms * (i + (a.qty-1)/2) * 0.045 +
        "ms;--sx:" +
        x +
        "px;--sy:" +
        y +
        "px;--mid:" +
        (800 + i * 150) +
        "px;--tx:" +
        tx +
        "px;--ty:" +
        (ty - 86) +
        'px"><i></i><b>₵</b></div>',
    )
    .join("");
}

const barrelFlights42=new Map();
function landBarrel42(tag,{start,duration}){
 const elapsed=performance.now()-start;
 if(elapsed>=duration)return;
 tag.animate([{opacity:0,scale:".65"},{opacity:0,scale:".65",offset:.65},{opacity:1,scale:"1.18",filter:"brightness(2)",offset:.84},{opacity:1,scale:"1"}],{duration,delay:-elapsed});
}
function flyBarrel(a){
 const card=el("ground")?.querySelector(".ago0:has(.barrelLabel)"),tag=el("seats")?.children[a.target]?.querySelector('[aria-label^="火药桶"]');
 if(!card||!tag||a.flown)return;
 a.flown=true;
 const [x,y,w]=locationOf(card),[tx,ty]=locationOf(tag);
 const ghost=card.cloneNode(true);
 ghost.className="barrelFlight";
 ghost.querySelector(".playedOwner")?.remove();
 ghost.style.cssText="left:"+x+"px;top:"+y+"px;width:"+w+"px;height:"+card.offsetHeight+"px";
 world.append(ghost);
 card.style.visibility="hidden";
 const duration=490/(cfg.speed===2.5?2.5:Math.sqrt(cfg.speed));
 sound("moveCard");
 ghost.animate([{translate:"-50% -50%"},{translate:"calc(-50% + "+(tx-x)*.52+"px) calc(-50% + "+((ty-y)*.52-85)+"px)",scale:".75",offset:.48},{translate:"calc(-50% + "+(tx-x)+"px) calc(-50% + "+(ty-y)+"px)",scale:".18"}],{duration,easing:"cubic-bezier(.32,.04,.22,1)",fill:"both"}).onfinish=()=>ghost.remove();
 const flight={start:performance.now(),duration:duration+110};
 barrelFlights42.set(a.target,flight);
 landBarrel42(tag,flight);
 setTimeout(()=>{if(barrelFlights42.get(a.target)===flight)barrelFlights42.delete(a.target)},flight.duration);
 recent=recent.filter(c=>!c.barrel);
 updateGround();
}
function effect(a) {
  const { fx, who, target } = a;
  configureCue(a);
  let ms =
    {
      turn: 850,
      start: 1080,
      slash: 1900,
      block: 1630,
      counter: 1630,
      request: 650,
      pass: 1350,
      card: 3500,
      recast: 1450,
      equip: 1360,
      ability: 1400,
      roll: 3650,
      plant: 1670,
      revive: 1120,
      death: 1170,
      draw: 510,
      hit: 980,
    }[fx] || 620;
  const panel = abilityPanel(a);
  const quick = !a.barrelNo && !a.locked && !a.wardRoot && a.spellId==null && !(a.hero===96&&a.strikeNo) && !a.barrel && a.skillName!=="橘子疗法" && !["mark","bounty","absorb","hit","death","curtainCall"].includes(fx) &&
    !a.hireTargets && !["inspect", "mana"].includes(fx) &&
    !a.pin &&
    !pinned &&
    ![
      "deal",
      "plant",
      "trap",
      "recast",
      "refill",
      "rescueGold",
      "revive",
      "drop",
    ].includes(fx) &&
    !a.transfer &&
    !g.ps[who]?.singing &&
    !(a.fx === "ability" && a.skillName === "安魂曲") &&
    !a.angel &&
    fx !== "soul" &&
    g.active === 0 &&
    (g.stage.includes("出牌") || (fx==="draw" && g.stage==="摸牌")) &&
    !me.dead &&
    ![
      "roll",
      "request",
      "pass",
      "dying",
      "death",
      "turn",
      "start",
      "endTurn",
    ].includes(fx) &&
    who === 0;
  if(!quick || fx==="heal")dockSkill(panel);
  if (panel) ms = a.skillName ? 3250 : 2450;
  if (fx === "pass" && a.why === "结束出牌") {
    if (g.extra) rememberPlay(a);
    auto(0, () => next());
    return;
  }
  if (turnLabel(a)) ms = 2200;
  if(fx==="turn"&&who===0&&!a.alerted&&turnLabel(a)==="回合开始"){a.alerted=true;sample("attention27")}
  if (fx === "hit") ms = 2250;
  if(fx==="mark"){flyBarrel(a);rememberPlay(a);auto(who===0?0:520,()=>next());return}
  if(fx==="bounty")ms=2900+95*a.qty;
  if(fx==="absorb")ms=1650;
  if (a.transfer || fx === "deal") ms = (a.transfer ? 2150 : 980) + 85 * a.qty;
  const refTime=ms;
  ms = Math.max(ms / cfg.speed, fx === "roll" ? 2300 : a.card ? 2070 : 0);
  if (fx === "recast" || fx === "drop")
    ms = Math.max(2200, (2500 + 250 * a.qty) / cfg.speed);
  if (fx === "plant" || fx === "trap") ms = Math.max(2200, 2800 / cfg.speed);
  if (fx === "roll")
    ms =
      a.target != null
        ? cfg.speed === 1
          ? 2950
          : 2330
        : Math.max(4200, 5500 / cfg.speed);
  if (fx === "deal") ms = Math.max(ms, 1700);
  if(a.spellId!=null)ms=Math.max(ms,a.spellId===3?2550:1900);
  if (fx === "refill") ms = Math.max(780, 1100 / cfg.speed);
  if (fx === "rescueGold") ms = Math.max(2650, 3350 / cfg.speed);
  if (fx === "revive") ms = Math.max(1450, 1850 / cfg.speed);
  if (!quick && !["request", "roll", "deal", "refill", "coin"].includes(fx))
    ms = Math.max(ms, 1800);
  if(panel && a.skillName && a.spellId==null) ms=Math.max(ms,2550);
  if(a.hireTargets)ms=Math.max(2900,ms);
  if (fx === "inspect") ms = cfg.speed === 1 ? 3450 : 2650;
  if (a.ordinary && !a.transfer && who !== 0)
    ms = Math.max(ms, 950 + 68 * a.qty);
  if(who!==0 && fx==="deal")ms=Math.max(1020,1130/cfg.speed)+65*a.qty;
  if(who!==0 && fx==="draw"&&!a.ordinary&&!a.transfer&&!a.skillName)ms=Math.min(ms,cfg.speed===1?1260:940);
  if (a.angel) ms = 2600;
  if (fx === "soul") ms = 1550;
  if(cfg.speed===2.5)ms=Math.max(160,Math.round(Math.max(refTime,ms)/2.5));
  if(fx==="request"){ms= Math.max(950,1550/cfg.speed);seatClocks(ms);}
  el("notice").innerHTML =
    a.card ||
    fx === "roll" ||
    fx === "pass" ||
    fx === "request" ||
    a.hand ||
    ["recast", "slash", "turn", "start", "drop"].includes(fx)
      ? a.card || a.hand || fx === "slash"
        ? summary(a)
        : ""
      : rich(a.text);
  if (fx === "deal") el("notice").innerHTML = summary(a);
  if(fx==="bounty")el("notice").innerHTML=avatar(who)+(a.firstBlood?" 首杀 · ":" ")+"获得 "+a.qty+" 赏金";
  if (fx === "soul")
    el("notice").innerHTML = "安魂曲　剩余 " + a.remaining + " 层契约";
  if (
    panel ||
    a.card ||
    a.hand ||
    ["slash","hit","absorb","endTurn","turn","start"].includes(fx) ||
    (fx==="mana" && who!==0)
  )
    el("notice").innerHTML = "";
  if (fx !== "roll" && !quick) rememberPlay(a);
  if(fx==="counter"&&a.hero===96&&a.hand==="杀")voiceEvent(a);
  if(fx==="roll" && a.target!=null){
    revealSigns42(a);
  }else if (fx === "roll") {
    for (const [pos, s] of [
      [0, "beat"],
      [a.target==null ? .16 : .23, "beat"],
      ...(a.target==null?[[0.32,"beat"]]:[]),
      [0.5, "clap"],
    ])
      setTimeout(
        () => {
          if (a === input && !paused) sound(s);
        },
        pos * (a.target != null ? (cfg.speed===1?1480:1160) : ms),
      );
  } else if (!quick && fx!=="coin")
    sound(
      playCue(a),
    );
  let q = target ?? who,
    hit = ["hit", "heal", "revive", "death", "dying"].includes(fx);

  let html = panel + (fx === "plant" ? "" : heroFX(a, g));
  if(!a.cuePlayed){
    if(a.spellId!=null)sample("spell"+a.spellId);
    if(a.barrelNo){ignite41(a);voiceEvent(a);}
    if(fx==="death" && a.firstBlood)sample("first25");
    if(fx==="bounty")purchaseSound();
    a.cuePlayed=true;
  }
  if(fx==="heal"&&a.num>0 || fx==="revive"){
    const full=[...el("seats").children[q].querySelectorAll(".healthStrip .full")];
    for(const cell of full.slice(-(a.num||1))){
      const [x,y,w]=locationOf(cell);
      const glow=document.createElement("div");
      glow.className="fill41";
      glow.style.cssText="left:"+(x-w/2)+"px;top:"+y+"px;width:"+w+"px;height:"+cell.getBoundingClientRect()[rotated?"width":"height"]/zoom+"px";
      world.append(glow);
      glow.onanimationend=()=>glow.remove();
    }
  }
  if(a.fracture){
    const strip=el("seats").children[target].querySelector(".healthStrip");
    const [x,y]=locationOf(strip);
    [...strip.querySelectorAll(".fractured34")].slice(0,a.fracture).forEach((cell,i)=>{
      cell.style.setProperty("--lag",i*115+"ms");
      cell.classList.add("cracking34");
      const [cx,cy]=locationOf(cell);
      for(let k=0;k<5;k++){
        const shard=document.createElement("i");
        shard.className="chip34";
        shard.style.cssText="left:"+cx+"px;top:"+cy+"px;--dx:"+(k-2)*10+"px;--dy:"+(17+7*(k%3))+"px;animation-delay:"+(180+i*115+k*16)+"ms";
        world.append(shard);
        shard.onanimationend=()=>shard.remove();
      }
    });
    html+='<div class="cap33" style="left:'+x+'px;top:'+(y-100)+'px">破碎血槽 ×'+a.fracture+'<small>无法回复</small></div>';
  }
  if(["absorb","hit"].includes(fx)){
    const seat=el("seats").children[target];
    if(seat)seat.classList.add(fx==="absorb"?"graze25":"impact25");
  }
  if(fx==="bounty"){
    const [x,y]=spots[target];
    const seat=el("seats").children[who];
    const counter=seat?.querySelector(".inventory b");
    const [tx,ty]=counter ? locationOf(counter) : [spots[who][0],spots[who][1]-35];
    const dock=counter||seat?.querySelector(".standCaption");
    dock?.animate([{filter:"brightness(1)"},{filter:"brightness(2.4) drop-shadow(0 0 10px #ffbd32)"},{filter:"brightness(1)"}],{delay:2030,duration:600+95*a.qty});
    html+='<div class="reward31" style="left:'+tx+'px;top:'+ty+'px">手牌 +'+a.qty+'</div>';
    html+=Array.from({length:a.qty},(_,i)=>
      '<div class="prize25" style="--lag:'+95*i+'ms;--sx:'+x+'px;--sy:'+(y-98)+'px;--mid:'+(800+(i-(a.qty-1)/2)*108)+'px;--tx:'+tx+'px;--ty:'+ty+'px;animation-delay:'+95*i+'ms"><i>◆</i><span class="pickBack steel"></span></div>').join("");
  }
  if(a.spellId!=null){
    const [sx,sy]=spots[who],i=a.spellId;
    html+='<div class="summonPulse pulse'+i+'" style="left:'+sx+'px;top:'+(sy-(who?106:88))+'px;--t:'+ms+'ms;--tint:'+["#ff712d","#64ffc2","#ffe458","#73ceff"][i]+'"><i></i><i></i><div>'+spellImage(i)+'<strong>'+esc(g.ps[who].hero===106?"铸星龙王":name(g.ps[who]))+" · "+spells[i]+'</strong></div></div>';
  }
  if(fx==="curtainCall"){
    el("notice").innerHTML="";
    ms=2200;
    html='<div class="encoreIntro">'+avatar(who)+'<strong>第四枪 · 谢幕</strong><span>第 '+a.encore+' 次发动　·　'+a.encore+' 点伤害</span></div>';
  }
  if (fx === "mana") {
    el("seats").children[who]?.querySelector(".manaStrip")?.classList.add("manaGrow");
    const slot = who === 0 && el("palms").querySelector(".usage i:last-child");
    if (slot) slot.classList.add("manaBurst");
    if (who !== 0) {
      const [x, y] = spots[who];
      html +=
        '<b class="manaPopup" style="left:' +
        x +
        "px;top:" +
        (y - 95) +
        'px">神秘牌上限 +1</b>';
    }
  }
  if (fx === "inspect") {
    const [x, y] = a.departure || cardPoint(who, "secret"),
      [tx, ty] = cardPoint(a.success ? target : who, "secret");
    el("notice").innerHTML =
      avatar(target) +
      " 猜测 · " +
      (a.guess === "混" ? "金色" : a.guess === "黑" ? "黑色" : "红色");
    html =
      '<div class="inspectCard ' +
      (a.success ? "right" : "wrong") +
      ((a.success ? target : who) === 0 ? " localArrive" : "") +
      '" style="--sx:' +
      (x - 800) +
      "px;--sy:" +
      (y - 450) +
      "px;--ex:" +
      (tx - 800) +
      "px;--ey:" +
      (ty - 450) +
      "px;--ms:" +
      ms +
      'ms">' +
      smallCard(a.inspection) +
      "<strong>" +
      (a.success ? "✓︎" : "✘") +
      "</strong></div>";
    setTimeout(() => {
      if (input === a && !paused) sound(a.success ? "correct" : "wrong");
    }, ms * 0.39);
  }
  if (!quick) {forgePulse(a);voiceEvent(a);}
  if(fx==="revive")sound("heal");
  if (fx === "plant" || fx === "trap") html += mushroomFX(a, ms);
  if (
    a.transfer ||
    (who !== 0 &&
      (a.guardDraw ||
        fx === "deal" ||
        fx === "refill" ||
        (fx === "draw" && !a.ordinary)))
  )
    html += flight(a, ms);
  if (fx === "rescueGold") html += goldRescue(a, ms);
  if(a.hireTargets){
    line(who,target);
    setTimeout(()=>{if(input===a&&!paused)line(target,a.hireTargets)},Math.floor(ms*.46));
  } else if(a.hired) el("targetLine").innerHTML="";
  else if(a.counterWard!=null)line(who,[],true,1);
  else if(a.wardAlly)line(who,target);
  else if (a.wardRoot || a.answerTo) line(who, [], true);
  else if(a.hand && a.why && a.fx!=="slash") el("targetLine").innerHTML="";
  else if (
    who != null &&
    (a.recipients?.length || (target != null && who !== target)) &&
    ["slash", "card", "ability", "counter"].includes(fx)
  )
    line(who, a.recipients?.length ? a.recipients : target);
  if (q != null) {
    let [x, y] = spots[q];
    if (hit || fx === "block") {
      if (fx === "block") [x, y] = spots[who];
      html +=
        '<div class="burst ' +
        fx +
        '" style="left:' +
        x +
        "px;top:" +
        (y - 64) +
        "px;--ms:" +
        ms +
        'ms">' +
        (a.num
          ? (fx === "hit" ? "−" : "+") + a.num
          : fx==="heal"?"已满血":fx === "block"
            ? "抵消"
            : fx === "revive"
              ? "买活"
              : "") +
        Array.from(
          { length: 14 },
          (_, i) => '<i style="--a:' + i * 25.714 + 'deg"></i>',
        ).join("") +
        "</div>";
    }
    if (a.ordinary && !a.transfer && who !== 0 && a.why!=="赏金") {
      html +=
        Array.from(
          { length: a.qty },
          (_, i) =>
            (a.why==="治疗"?'<span class="deckDraw healFlashFace" style="left:':'<span class="pickBack steel deckDraw" style="left:') +
            spots[who][0] +
            "px;top:" +
            (spots[who][1] - 132) +
            "px;--offset:" +
            (i - (a.qty - 1) / 2) * 25 +
            "px;animation-delay:" +
            i * 68 +
            'ms">'+(a.why==="治疗"?handHTML("闪"):"")+'</span>',
        ).join("") + drawCount(a);
      const count = document.querySelector(
        '[data-seat="' + who + '"] .inventory b',
      );
      if (count) {
        count.textContent = String(a.total - a.qty);
        setTimeout(() => {
          count.textContent = a.total;
        }, 610);
      }
    }
    if (!a.ordinary && !a.transfer && who != null && fx === "coin") {
      let [sx, sy] = fx === "draw" ? [800, 85] : spots[who];
      if (fx === "coin") {
        x = 800;
        y = 85;
      }

      let n = a.qty ?? (fx === "revive" ? 3 : 1);
      for (let j = 0; j < n; j++)
        html +=
          '<span class="bolt ' +
          fx +
          '" style="left:' +
          sx +
          "px;top:" +
          (sy - 70) +
          "px;--x:" +
          (x - sx) +
          "px;--y:" +
          (y - sy) +
          "px;--ms:" +
          ms * 0.72 +
          "ms;animation-delay:" +
          ms * j * 0.052 +
          'ms"></span>';
    }
  }
  if(fx==="roll"&&a.target==null)html+=reveal(a,avatar,ms,rich);
  if (fx === "pass") {
    html +=
      '<div class="answerFX ' +
      fx +
      '" style="--ms:' +
      ms +
      'ms">' +
      portrait(g.ps[who]) +
      "<span>" +
      brief(a.text.replace(name(g.ps[who]), "")) +
      "</span></div>";
    el("seats").children[who].classList.add("answering");
  }
  if (fx === "recast" || fx === "drop") html += recastView(a, ms);
  if (fx === "start" || (who === 0 && turnLabel(a)))
    html +=
      '<strong class="turnCenter" data-turn="'+turnLabel(a)+'" style="--ms:' +
      ms +
      'ms">' +
      (fx === "start"
        ? "对局开始 · 执政官先手"
        : turnLabel(a).replace("回合", "你的回合")) +
      "</strong>";
  if(fx==="absorb")html+='<div class="damageNote">'+avatar(target)+" 护盾 −"+a.num+"</div>";
  if (fx === "hit")
    html += '<div class="damageNote">' + damageText(a) + "</div>";
  if(a.hero===96 && a.strikeNo && (fx==="slash"||a.hand==="杀")){
    const [sx,sy]=spots[who];
    html+='<b class="shotCount" style="left:'+sx+'px;top:'+(sy-85)+'px">第 '+a.strikeNo+' 枪</b>';
  }
  if (quick) {
    if (el("targetLine").innerHTML)
      html +=
        '<div class="replayArrow">' + el("targetLine").innerHTML + "</div>";
    el("targetLine").innerHTML = "";
    if (!html && !a.card && !a.hand && fx !== "slash" && a.text){
      el("notice").replaceChildren();
      html = '<div class="quickNote">' + rich(a.text) + "</div>";
    }
    if(fx==="heal"){
      // A local heal may overlap a card in flight. Keep its feedback on the HP frame.
      const burst=document.createElement("div");
      burst.className="instantHeal39";
      burst.innerHTML=html;
      world.append(burst);
      rememberPlay(a);
      sound("heal");
      voiceEvent(a);
      setTimeout(()=>burst.remove(),panel?2700:1550);
      next();
      return;
    }
    enqueueVisual(
      a,
      html,
      cfg.speed===2.5 ? Math.max(370,ms) : a.hero===103 && a.skillName==="枪火谈判" ? 680 : Math.max(1450, Math.min(ms, panel ? 3250 : a.card ? 1700 : 1950)),
    );
    next();
    return;
  }
  floating.innerHTML = html;
  if(fx==="rescueGold"){
    const coin=floating.querySelector(".rescueFlight b");
    const flip=coin?.getAnimations().find(m=>m.animationName==="coinReveal");
    const chime=()=>{
      if(!coin?.isConnected||input!==a)return;
      if(flip && (flip.currentTime??0)<ms*.405 || paused)return requestAnimationFrame(chime);
      purchaseSound();
    };
    requestAnimationFrame(chime);
  }
  if(a.onDock51){
    const show=a.onDock51;
    a.onDock51=null;
    const last=floating.querySelector(".dockSecret:last-of-type")||[...floating.querySelectorAll(".dockSecret")].at(-1);
    const arrival=last?.getAnimations().find(m=>m.animationName==="deliver");
    if(arrival){
      const end=arrival.effect.getComputedTiming().endTime;
      let done=false;
      const pulse=()=>{if(!done){done=true;show()}};
      const tick=()=>{if(done)return;if(arrival.currentTime>=end-170)pulse();else requestAnimationFrame(tick)};
      arrival.finished.then(pulse,pulse);requestAnimationFrame(tick);
    }else show();
  }
  const receiver = fx==="inspect" ? (a.success?target:who) : a.transfer?target:who;
  for(const card of floating.querySelectorAll(".dockSecret,.inspectCard:not(.localArrive)")){
    const counter=secretCounter(receiver);
    if(!counter)continue;
    const style=getComputedStyle(card);
    const end=parseFloat(style.getPropertyValue("--ms"))+(parseFloat(style.getPropertyValue("--lag"))||0);
    counter.animate([{filter:"none"},{filter:"brightness(2) drop-shadow(0 0 9px #64eaff)"},{filter:"none"}],
      {delay:Math.max(0,end-155),duration:225});
  }
  if(fx==="recast")smash42(a,ms);
  else if(a.origins?.some(Boolean)){
    const row=floating.querySelector(".recastStage > div");
    row.style.animation="none";
    [...row.children].forEach((n,i)=>{
      const [tx,ty,w]=locationOf(n);
      const [sx,sy,width]=a.origins[i]||[855,815,140];
      sound("moveCard");
      n.animate([
        {translate:(sx-tx)+"px "+(sy-ty)+"px",scale:String(width/w)},
        {translate:"0px 0px",scale:"1",offset:.28},
        {translate:"0px 0px",scale:"1",opacity:1,offset:.8},
        {translate:"0px 64px",scale:".78",opacity:0}
      ],{duration:ms,fill:"both",easing:"cubic-bezier(.25,.08,.25,1)"});
    });
  }
  if(a.barrel){
    const played=el("ground")?.querySelector(".ago0:has(.barrelLabel)");
    const arrival=played?.getAnimations().find(anim=>anim.animationName==="fromOwner");
    ms=arrival?Math.max(0,arrival.effect.getTiming().duration-(arrival.currentTime||0)):(cfg.speed===1?960:710);
  }
  if(fx==="roll"&&a.target!=null)ms=cfg.speed===1?2090:cfg.speed===2.5?980:1640;
  auto(ms, () => {
    if (fx === "roll") rememberPlay(a);
    next();
  });
}

function rewind(timeout = false) {
  if (!backtrack || paused) return;
  const { index, started: prev, limit: amount } = backtrack;
  const seconds = Math.max(0.05, amount - (performance.now() - prev) / 1000);
  loadGame(
    {
      seed: g.seed,v581:!!g.v581,v582:!!g.v582,ranked:g.ranked,rev58:g.rev58,rev57:g.rev57,rev56:g.rev56,rev55:g.rev55,rev54:g.rev54,
      level: g.level,
      upgradeAt: g.upgradeAt,
      bladeAt: g.bladeAt,
      passiveAt: g.passiveAt,
      rev46:g.rev46,
      rev47:g.rev47,
      rev48:g.rev48,
      rev49:g.rev49,
      rev11: g.rev11,
      rev13: g.rev13,
      rev16: g.rev16,
      rev17: g.rev17,
      oldDeck33:g.oldDeck33,rev32:g.rev32,rev30:g.rev30,openingCount:g.openingCount,rev27:g.rev27,rev19: g.rev19,rev21:g.rev21,rev22:g.rev22,rev23:g.rev23,rev24:g.rev24,
      legacyDraft: !!g.legacyDraft,
      deck16: g.deck16,
      rev12: g.rev12,
      loadout,
      deckChange: g.deckChange,
      notes: { ...notes },
      decisions: journal.slice(0, index),
    },
    seconds,
  );
  if (timeout && input.kind === "action") next(input.auto);
}
function unarm(redraw = true) {
  clearDecision();
  armed = null;
  drag = null;
  tip.innerHTML = "";
  if (el("targetLine")) el("targetLine").innerHTML = "";
  if (underlay) {
    underlay = false;
    if (el("prompt")) el("prompt").innerHTML = "";
  }
  if (redraw && page === "match") refresh(true);
}
function activate(i, pos = null) {
  if (!waiting || input?.kind !== "action") return;
  let op = input.opts[i];
  if (!op) return;
  if (i===barrelAction())return beginBarrel();
  unarm(!op.targets);
  if (op.targets) {
    armed = { op, i, pos };
    refresh(true);

    if(op.hurricane)offerDecision("卢安娜的飓风 · 选择 1 至 "+Math.min(op.limit,op.targets.length)+" 名目标",[]);
    if (op.c?.id === 32 && op.action === "cast") {
      underlay = true;
      el("prompt").innerHTML =
        '<div class="inline">' +
        btn("permanent", "失去 1 血 · 永久攻击与距离 +1", "gold") +
        btn("cancel", "取消") +
        "</div>";
    }
  } else next(i);
}
function showHire(){
  const h=armed.hire;
  document.querySelectorAll(".seat").forEach(node=>{
    node.classList.toggle("pickedTarget",h.target===+node.dataset.seat||h.chosen.includes(+node.dataset.seat));
  });
  el("notice").innerHTML="";
  offerDecision('<span class="hire29">'+avatar(h.target)+'</span> 选择被杀目标 '+h.chosen.length+" / "+h.cap,[
    ["确认",h.chosen.length ? ()=>{
      const op=armed.i, index=armed.op.targets.indexOf(h);
      next(op);
      if(input.kind==="aim") next(index);
      if(input.kind==="multi") next(h.chosen.map(id=>input.opts.findIndex(o=>o.target===id)));
    }:null]
  ]);
}
function undoHire(){
  const h=armed.hire;
  if(h.chosen.length){h.chosen.pop();showHire();return}
  delete armed.hire;
  accept=null;
  el("decision").innerHTML="";
  refresh(true);
}
function seatClick(j, committed = false) {
  if(armed?.hire){
    const h=armed.hire;
    if(!h.victims.includes(j))return notify("不在持刀者的攻击范围内");
    if(h.chosen.includes(j))h.chosen.splice(h.chosen.indexOf(j),1);
    else if(h.cap===1)h.chosen=[j];
    else if(h.chosen.length<h.cap)h.chosen.push(j);
    else return notify("已达到目标上限");
    showHire();return;
  }
  if (armed) {
    let o = armed.op,
      idx = o.targets.findIndex((x) => x.target === j);
    if (idx < 0) {
      notify("不满足距离或目标条件");
      return;
    }
    if(!committed && o.action==="cast" && o.c?.id===72){
      const h=o.targets[idx];
      if(h.victims?.length){
        h.chosen=[];
        armed.hire=h;
        refresh(true);
        showHire();
        return;
      }
      seatClick(j,true);
      return;
    }
    if (!committed && o.multi) {
      const indices = (armed.targets ??= []);
      if (indices.includes(idx)) indices.splice(indices.indexOf(idx), 1);
      else if (indices.length < (o.limit || o.targets.length))
        indices.push(idx);
      else return notify("已达到目标上限");
      const ids = indices.map((i) => o.targets[i].target);

      document
        .querySelectorAll(".seat")
        .forEach((s) =>
          s.classList.toggle("pickedTarget", ids.includes(+s.dataset.seat)),
        );
      offerDecision((o.hurricane?"飓风　"+ids.length+"/"+Math.min(o.limit,o.targets.length)+"　":o.c?"":brief(o.label)+"　")+ids.map(avatar).join(""), [
        [
          "确认",
          ids.length
            ? () => {
                const i = armed.i;
                next(i);
                if (input.kind === "multi") next(indices);
              }
            : null,
        ],
      ]);
      return;
    }
    if (!committed && !o.multi) {
      document
        .querySelectorAll(".seat")
        .forEach((node) =>
          node.classList.toggle("pickedTarget", +node.dataset.seat === j),
        );
      offerDecision(
        brief(
          o.action==="cast" && o.c?.id === 32
            ? j === 0
              ? "失去 1 血 · 永久强化"
              : "失去 1 血 · 杀不计次数"
            : o.c ? "" : o.label,
        ) +
          "　" +
          avatar(j),
        [["确认", () => seatClick(j, true)]],
      );
      return;
    }
    let i = armed.i;
    if(armed.barrelCard)queuedBarrel=armed.barrelCard;
    underlay = false;
    next(i);
    if (input.kind === "aim") next(idx);
    else if (input.kind === "multi") {
      let k = input.opts.findIndex((o) => o.target === j);
      if (k >= 0) {
        picked = [k];
        updateSelection();
      }
    }
  } else if (
    isMine() &&
    ["target", "multi", "aim"].includes(input.kind) &&
    input.opts.some((o) => o.target === j)
  ) {
    let k = input.opts.findIndex((o) => o.target === j);
    if (input.kind === "multi") toggle(k);
    else if(input.title.startsWith("低语")&&!committed){
      document.querySelectorAll(".seat").forEach(n=>n.classList.toggle("pickedTarget",+n.dataset.seat===j));
      input.auto=k;
      offerDecision("低语 · 第 "+(me.cycle+1)+" 枪 → "+avatar(j),[["确认开枪",()=>seatClick(j,true)]]);
    }
    else if(input.title.startsWith("斩钢闪")&&!committed){
      document.querySelectorAll(".seat").forEach(n=>n.classList.toggle("pickedTarget",+n.dataset.seat===j));
      offerDecision("斩钢闪 → "+avatar(j),[["确认目标",()=>seatClick(j,true)],["放弃",()=>next(input.opts.findIndex(o=>o.target==null))]]);
    }
    else if(input.encore && !committed){
      document.querySelectorAll(".seat").forEach(n=>n.classList.toggle("pickedTarget",+n.dataset.seat===j));
      offerDecision("谢幕 · "+input.encore+" 点伤害 → "+avatar(j)+esc(name(g.ps[j])),[["确认目标",()=>seatClick(j,true)]]);
      input.auto=k;
    }
    else if (input.title.startsWith("死亡莲华") && !committed) {
      offerDecision("死亡莲华　" + avatar(j), [
        ["确认", () => seatClick(j, true)],
        ["放弃", () => next(input.auto)],
      ]);
    } else next(k);
  }
}
function toggle(i) {
  if (picked.includes(i)) picked = picked.filter((x) => x !== i);
  else {
    if (picked.length >= input.max) picked.shift();
    picked.push(i);
  }
  updateSelection();
}
function control(key, val) {
  switch (key) {
    case "sound":
      cfg.sound = !cfg.sound;
      soundOn(cfg);
      top();
      break;
    case "eco":
      cfg.eco=!cfg.eco;
      for(const anim of document.getAnimations?.()||[])sampleFrames(anim);
      top();notify(cfg.eco?"30 帧省电模式已开启":"省电模式已关闭");break;
    case "speed":
      cfg.speed = cfg.speed===1?2:cfg.speed===2?2.5:1;
      syncSpeed43();
      break;
    case "full":
      if (document.fullscreenEnabled)
        (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        ).catch(() => notify("可使用 F11 进入全屏"));
      else notify("可使用 F11 进入全屏");
      break;
    case "heroes":
    case "cards":
      filters = "全部";
      selected = 0;
      library(key === "heroes");
      break;
    case "filter":
      filters = JSON.parse(modal.dataset.types)[val];
      library(modal.classList.contains("heroes"));
      break;
    case "item":
      selected = val;
      modal
        .querySelectorAll(".tile")
        .forEach((t) =>
          t.classList.toggle("chosen", t.dataset.do === "item:" + val),
        );
      readCard();
      break;
    case "rules":
      rules();
      break;
    case "pause":
      pause();
      break;
    case "settings":
      settings();
      break;
    case "scenery":
      cfg.scenery=+val;
      setBackdrop();
      modal.querySelectorAll(".scenery button").forEach((b,i)=>b.setAttribute("aria-pressed",i===cfg.scenery));
      break;
    case "rate":
      cfg.speed = [1,2,2.5][val];
      modal.querySelectorAll('[data-do^="rate:"]').forEach(b=>b.classList.toggle("selected",b.dataset.do==="rate:"+val));
      syncSpeed43();
      break;
    case "inspectPlay":
      if (input?.card) {
        open(
          heading("出牌详情") +
            '<div class="holdCard"><p>' +
            summary(input) +
            "</p>" +
            mystCard(input.card) +
            btn("close", "继续", "gold") +
            "</div>",
          "compact",
        );
      }
      break;
    case "log":
      open(
        heading("对局记录") +
          '<div class="records">' +
          (input?.fx === "roll" ? g.log.slice(1) : g.log)
            .map((t) => "<p>" + rich(t) + "</p>")
            .join("") +
          "</div>",
        "compact",
      );
      break;
    case "close":
      if (page === "finish") home();
      else close();
      break;
    case "home":
      home();
      break;
    case "start":
      open('<section class="fanNotice"><h1>免责声明</h1><p>出于对英雄联盟的热爱，我们制作了《联盟杀》。这是一款非官方粉丝作品，<b>免费供大家游玩，不以盈利为目的。</b></p><p>本作只为重温多年前的青春回忆，和个人娱乐。</p><p>相关商标、音乐和素材的权利归原权利人所有。我们尊重原作，无意侵犯他人权益。</p><aside><b>谨防受骗</b><br>如果你付费才玩到这款游戏，说明你已经受骗！</aside>'+btn("acceptNotice","我已阅读并确认","gold")+'</section>',"compact");
      break;
    case "acceptNotice":modes54();break;
    case "rank54":
      if(read("warn54",false))rank54();
      else {
        open(heading("积分模式")+'<div class="warning54">积分统计后无法清空，建议先通过训练模式了解游戏机制和英雄技能再开始积分模式</div><div class="rankActions">'+btn("enter54","继续","rank54")+btn("training54","训练模式","train54")+'</div>',"compact");
        set("warn54",true);
      }
      break;
    case "out55":case "in55":transfer55(key==="out55");break;
    case "copy55":{
      const box=el("code55"),msg=el("status55");
      box.focus();box.select();
      msg.textContent="已选中，请手动复制";
      navigator.clipboard?.writeText(box.value).then(()=>msg.textContent="继承码已复制").catch(()=>{});
      break;
    }
    case "preview55":case "apply55":{
      const box=el("code55"),msg=el("status55");
      try{
        if(read("rankSave54"))throw Error("请先完成本机积分对局");
        const next=importPoints(box.value);
        if(key==="preview55"){
          box.readOnly=true;
          msg.textContent="本机 "+ledger().score+" 分 → 导入 "+next.score+" 分（"+Object.keys(next.entries).length+" 局），将覆盖本机记录";
          modal.querySelector('[data-do="preview55"]').outerHTML=btn("apply55","确认替换","gold");
        }else{
          localStorage.setItem("arena1.points54",JSON.stringify(next));
          rank54();notify("积分已继承");
        }
      }catch(e){msg.textContent=e.name==="Error"?e.message:"无法保存，请检查浏览器存储空间"}
      break;
    }
    case "return56":home();modes54();break;
    case "enter54":rank54();break;
    case "go54":loadGame(null,null,true);break;
    case "continue54":loadGame(read("rankSave54"));break;
    case "quick54":quick54();break;
    case "training54":
      start();
      break;
    case "difficulty":
      cfg.level = val ? 2 : 0;
      modal.querySelectorAll('[data-do^="difficulty:"]').forEach((b,i)=>b.classList.toggle("selected",i===Number(val)));
      break;
    case "resume":
      loadGame(read("game25"));
      break;
    case "go":
      loadGame();
      break;
    case "draft":
      close(true);
      enterHeroes();
      break;
    case "directOK":
      submitDirect();
      break;
    case "lockGear":
      if (
        waiting &&
        isMine() &&
        ["rune", "spell"].includes(input.kind) &&
        loadout.spell != null &&
        loadout[input.kind] != null
      ) {
        loadout.locked = true;
        next(loadout[input.kind]);
      }
      break;
    case "preseventh":
    case "prerune":
    case "prespell": {
      if (!me.hero) return;
      const k = key.slice(3);
      loadout[k] = loadout[k]===val?null:val;
      prep();
      el("confirmHero").innerHTML = draftCommit(input);
      storeGame();
      break;
    }
    case "draftPick": {
      if (!waiting || input?.kind !== "hero" || !isMine()) return;
      focusHero = val;
      document
        .querySelectorAll(".draftTiles button")
        .forEach((b) =>
          b.classList.toggle("lockedPick", +b.dataset.hover === val),
        );
      el("selected").innerHTML = heroCard(val);
      prep();
      el("confirmHero").innerHTML = draftCommit(input);
      break;
    }
    case "lockHero": {
      const o = input.opts.findIndex((x) => x.val === val);
      if (o >= 0) next(o);
      break;
    }
    case "seat":
      seatClick(val);
      break;
    case "permanent":
      seatClick(0);
      break;
    case "aimMulti": {
      let i = armed.i;
      underlay = false;
      next(i);
      break;
    }
    case "act":
      activate(val);
      break;
    case "deck":
    case "buy": {
      let ix = opt((o) => o.action === "buy");
      if (ix < 0) {
        notify(g.attr ? "消耗战，神秘牌已耗尽" : "当前无法购买神秘牌");
        break;
      }
      unarm();
      payment = [];
      showPayment();
      break;
    }
    case "passWard":
      if(waiting && isMine() && input.ward){
        const pass=input.opts.findIndex(o=>o.val===null);
        if(pass>=0)next(pass);
      }
      break;
    case "ans":
      if (waiting) next(val);
      break;
    case "toggle":
      if (waiting) toggle(val);
      break;
    case "confirm":
      if (picked.length >= input.min) next([...picked]);
      break;
    case "rewind":
      rewind();
      break;
    case "cancel":
      unarm();
      break;
  }
  set("cfg", cfg);
}
document.addEventListener("input", (e) => {
  let k = e.target.dataset.opt;
  if (k) {
    cfg[k] = +e.target.value;
    soundOn(cfg);
    e.target.nextElementSibling.textContent = cfg[k];
    set("cfg", cfg);
  }
});
function steelIndex(b) {
  return [...document.querySelectorAll(".steel .leaf")].indexOf(
    b.closest(".leaf"),
  );
}
let suppressDragClick = false;
function suppressReleaseClick(){
  suppressDragClick=true;
  setTimeout(()=>{suppressDragClick=false},0);
}
document.addEventListener("click", (e) => {
  if(suppressDragClick){suppressDragClick=false;return;}
  if(e.target.closest(".leaf")&&!paused)sound("touchCard");
  const pick = el("prompt")?.querySelector(".pickStage");
  if (pick && !modal.children.length) {
    const target = e.target.closest("[data-do]");
    if (target && pick.contains(target)) {
      const [cmd, id] = target.dataset.do.split(":");
      tip.innerHTML = "";
      sound(cmd==="pickCard"?"touchCard":"click");
      pickAction(cmd, +id);
      return;
    }
    if (!target && !pick.classList.contains("peekMode"))
      pickAction("clearPick", 0);
    if (!target?.closest("#top")) return;
  }
  if (!paused && !modal.children.length && directMode()) {
    const leaf = e.target.closest("[data-direct]");
    if (leaf) return directTap(+leaf.dataset.direct);
    if (e.target.closest(".leaf")) return;
  }
  if (payment && !paused && waiting && !modal.children.length) {
    const leaf = e.target.closest(".steel .leaf");
    if (leaf) {
      const i = [...document.querySelectorAll(".steel .leaf")].indexOf(leaf);
      if (i < 0 || i >= me.hand.length) return;
      if (payment.includes(i)) payment = payment.filter((k) => k !== i);
      else if (
        input.opts.some((o) => o.action === "buy" && o.n > payment.length)
      )
        payment.push(i);
      else return notify("已达到本次购买上限");
      sound("click");
      if (payment.length) showPayment();
      else unarm();
      return;
    }
  }
  let b = e.target.closest("[data-do]");
  if (
    !b &&
    page === "match" &&
    waiting &&
    !paused &&
    !modal.children.length &&
    !e.target.closest("button,.leaf,.seat,#top")
  ) {
    if (directMode()) {
      picked = [];
      directPanel();
    } else if (input.kind === "multi") {
      picked = [];
      updateSelection();
    } else unarm();
    return;
  }
  if (
    !b ||
    b.disabled ||
    (modal.children.length && !b.closest("#layer") && b.closest("#content"))
  )
    return;
  soundOn(cfg);
  if(!b.closest(".leaf"))sound("click");
  tip.innerHTML = "";
  let [key, v] = b.dataset.do.split(":");
  document.getElementById("noteMenu")?.remove();
  const leaf = b.closest(".leaf");
  if (
    leaf &&
    key !== "chooseSecret" &&
    (leaf.classList.contains("chosenLeaf") || b.classList.contains("aimed"))
  ) {
    unarm();
    return;
  }
  if(key==="act" && input?.kind==="action" && +v===barrelAction()){
    if(choosingBarrel || armed?.barrelCard)unarm();
    else beginBarrel();
    return;
  }
  if(key==="act"&&b.classList.contains("ability")&&input?.opts?.[+v]?.action==="skill"){
    if(armed?.i===+v)return unarm();
    const op=input.opts[+v];
    if(op.targets)activate(+v);
    else {unarm();offerDecision(op.label,[["发动",()=>activate(+v)]])}
    return;
  }
  if (key === "act" && input?.opts?.[+v]?.action === "clear") {
    unarm();
    const index = me.hand.includes("杀")
      ? me.hand.indexOf("杀")
      : me.hand.indexOf("万能");
    if (index < 0) return;
    el("palms")
      .querySelectorAll(".steel .leaf")
      [index]?.classList.add("chosenLeaf");
    offerDecision("使用杀清除火药桶", [["确认", () => next(+v)]]);
    return;
  }
  if (key === "payHand") {
    unarm();
    payment = [+v];
    showPayment();
    return;
  }
  if (key === "payArmed") {
    const pos = armed?.pos;
    if (pos >= 0) {
      unarm();
      payment = [pos];
      showPayment();
    }
    return;
  }
  if (key === "note") {
    openNotes(+v);
    return;
  }
  if (key === "mark") {
    const j = Math.floor(+v / 10);
    if(j===g.boss || +v%10===1)return;
    notes[j] = +v % 10;
    storeGame();
    const node = document.querySelector('[data-do="note:' + j + '"]');
    if (node) node.outerHTML = noteButton(j);
    return;
  }
  if (
    key === "act" &&
    ["slash", "asKill", "virtual"].includes(input?.opts?.[+v]?.action)
  ) {
    const idx = steelIndex(b);
    if (idx >= 0 && opt((o) => o.action === "buy") >= 0) {
      unarm();
      payment = [idx];
      showPayment();
      return;
    }
    activate(+v, idx);
    return;
  }
  if (key === "commit") {
    accept?.(+v);
    return;
  }
  if (key === "dismiss") {
    if (armed) {
      unarm();
      return;
    }
    clearDecision();
    return;
  }
  if (key === "chooseSecret") {
    chooseSecret(+v);
    return;
  }
  if (
    key === "act" &&
    (b.closest(".leaf") || b.classList.contains("spellbtn"))
  ) {
    clearDecision();
    if (b.classList.contains("spellbtn") && input.opts?.[+v]?.targets) {
      activate(+v);
      return;
    }
    b.closest(".leaf")?.classList.add("chosenLeaf");
    offerDecision(input.opts[+v].c?"":input.opts[+v].label, [
      [b.classList.contains("spellbtn") ? "✓" : "使用", () => activate(+v)],
    ]);
    return;
  }
  if (
    key === "ans" &&
    page === "match" &&
    (b.hasAttribute("data-reply") ||
      input.opts?.[+v]?.back ||
      input.opts?.[+v]?.card ||
      input.opts?.[+v]?.hand)
  ) {
    clearDecision();
    b.closest(".leaf")?.classList.add("chosenLeaf");
    confirmReply53(+v);
    return;
  }
  if (key !== "seat") clearDecision();
  control(key, +v);
});
function confirmReply53(i){
  const o=input.opts[i];
  const converted=me.hero===95 && o.card && ["杀","闪"].includes(input.requested);
  offerDecision(o.card?"":o.label,[[converted?"作"+input.requested:"确认",()=>next(i)]]);
}
function at(e) {
  let r = world.getBoundingClientRect();
  return boardPoint(r,zoom,rotated,e.clientX,e.clientY);
}
document.addEventListener("pointerdown", (e) => {
  if (payment || directMode()) return;
  if (e.button === 0 && !paused && waiting && answering()) {
    const b = e.target.closest("[data-reply]");
    if (b) replyDrag = { b, i: +b.dataset.reply, start: at(e) };
    return;
  }
  if (e.button !== 0 || paused || !waiting || input?.kind !== "action") return;
  let b = e.target.closest("[data-op]");
  if (b && input.opts[b.dataset.op]?.targets)
    drag = {
      id: +b.dataset.op,
      pos: steelIndex(b),
      x: e.clientX,
      y: e.clientY,
    };
});
document.addEventListener("pointerup", (e) => {
  if (replyDrag) {
    const d = replyDrag;
    replyDrag = null;
    if (d.moved) {
      suppressReleaseClick();
      el("targetLine").innerHTML = "";
      if (answering() && !paused && at(e)[1] < d.start[1] - 50){
        if(me.hero===95&&input.opts[d.i]?.card&&input.requested)confirmReply53(d.i);
        else offerDecision(input.opts[d.i].label, [["确认打出", () => next(d.i)]]);
      }
    }
    return;
  }
  if (!drag) return;
  let a = drag;
  drag = null;
  if (!a.moved) return;
  suppressReleaseClick();
  let [x, y] = at(e),
    j = spots.findIndex(([sx, sy]) => Math.hypot(x - sx, y - sy + 70) < 100);
  if (j >= 0) seatClick(j);
  else unarm();
});
let prevTip;
document.addEventListener("pointermove", (e) => {
  let [x, y] = at(e);
  if (replyDrag && answering() && !paused) {
    if (Math.hypot(x - replyDrag.start[0], y - replyDrag.start[1]) > 10)
      replyDrag.moved = true;
    if (replyDrag.moved)
      el("targetLine").innerHTML =
        '<div style="position:absolute;width:145px;height:206px;left:' +
        (x - 72) +
        "px;top:" +
        (y - 102) +
        'px">' +
        replyDrag.b.innerHTML +
        "</div>";
    return;
  }
  if (drag && Math.hypot(drag.x - e.clientX, drag.y - e.clientY) > 7) {
    if (!drag.moved) {
      let d = drag;
      d.moved = true;
      activate(d.id, d.pos);
      drag = d;
    }

    return;
  }

  if(e.pointerType!=="touch")showInfo57(e);
});
function showInfo57(e){
  const [x,y]=at(e);
  if(e.target.closest(".fan.steel")){tip.innerHTML="";prevTip=null;return}
  let b = e.target.closest("[data-info],[data-card],[data-hint],[data-hover]");
  if (b?.closest("#history button[data-card]"))
    b = b.closest("#history button[data-card]");
  if (!b) {
    tip.innerHTML = "";
    prevTip = null;
    return;
  }
  if (
    b.dataset.info &&
    g?.ps[b.dataset.info]?.show &&
    g.ps[b.dataset.info].revealedBy === 0
  ) {
    const p = g.ps[b.dataset.info],
      inv = b
        .closest(".seat")
        ?.querySelector(".inventory")
        ?.getBoundingClientRect();
    if (inv && (rotated ? e.clientX>=inv.left-6&&e.clientX<=inv.right+4 : e.clientY >= inv.top - 4 && e.clientY <= inv.bottom + 6)) {
      const render = (list, fn) =>
        list.length ? list.map(fn).join(" ") : "空";
      tip.innerHTML =
        '<div class="infobox intel"><b>' +
        esc(name(p)) +
        " 窃听</b><p>手牌　" +
        render(p.hand, (h) => esc(h)) +
        "</p><p>神秘牌</p>" +
        render(
          p.m,
          (c) =>
            "<div>" + esc(M[c.id].n) + " · " + esc(c.color==="混"?"金":c.color || "") + "</div>",
        ) +
        "</div>";
      prevTip = null;
      tip.style.left = (x < 805 ? x + 25 : x - 390) + "px";
      tip.style.top =
        Math.max(15, Math.min(y - 90, 880 - tip.offsetHeight)) + "px";
      return;
    }
  }
  if (b.dataset.hover && el("selected")) {
    if (!document.querySelector(".lockedPick") && prevTip !== b)
      el("selected").innerHTML = heroCard(+b.dataset.hover);
    prevTip = b;
    return;
  }
  if (b.closest("#history") && tip.innerHTML && prevTip === b) return;
  if (b !== prevTip || !tip.innerHTML) {
    prevTip = b;
    if (b.dataset.info) {
      let p = g.ps[b.dataset.info];
      const h = H[p.hero];
      tip.innerHTML = textTip(
        h.title + " · " + h.n,
        h.skills
          .map(
            ([n, k, d]) =>
              "<p><b>" +
              esc(n) +
              (k ? " · " + esc(k) : "") +
              (k === "大招" ? (p.ult ? "　已用" : "　可用") : "") +
              "</b><br>" +
              esc(d) +
              "</p>",
          )
          .join(""),
      );
    } else if (b.dataset.card) {
      let [id, color, faded, broken, forge] = b.dataset.card.split("_");
      const m = M[id];
      tip.innerHTML = textTip(
        m.n + " · " + m.type,
        (m.atk
          ? "伤害 " +
            m.atk +
            forgePlus({forge},"攻") +
            "　距离 " +
            m.range +
            forgePlus({forge},"距") +
            "<br>"
          : "") +
          brief(m.text) +
          (+faded ? "<br>保护已消耗" : ""),
      );
      if (+id === 68 && !me?.weapon && b.closest(".fan.secret"))
        tip.innerHTML += '<div class="infobox">未装备武器，可重铸。</div>';
    } else {
      const [n, ...d] = String(b.dataset.hint || "").split(" · ");
      tip.innerHTML = d.length
        ? textTip(n, esc(d.join(" · ")))
        : textTip("", brief(n));
    }
  }
  tip.style.left = (x < 805 ? x + 22 : x - 340) + "px";
  if (b.closest(".fan.secret")) {
    tip.style.left=Math.max(12,Math.min(1580-tip.offsetWidth,x+32))+"px";
    tip.style.top=Math.max(12,Math.min(882-tip.offsetHeight,y-tip.offsetHeight*.6))+"px";
    return;
  }
  tip.style.top =
    Math.max(8, Math.min(892 - tip.offsetHeight, y - tip.offsetHeight * 0.6)) +
    "px";
}
// A stationary hold previews existing hover descriptions. Moving hands control back to drag.
let finger57=null,blockTap57=0;
function release57(e){
  if(!finger57||finger57.id!==e.pointerId)return;
  clearTimeout(finger57.timer);
  if(finger57.held||finger57.scrolled){
    blockTap57=performance.now()+450;
    tip.replaceChildren();prevTip=null;
  }
  finger57=null;
}
document.addEventListener("pointerdown",e=>{
  if(e.pointerType!=="touch"||!e.isPrimary)return;
  blockTap57=0;
  if(e.target.closest("input,textarea"))return;
  let list=e.target;
  while(list&&list!==world&&!(list.scrollHeight>list.clientHeight+2&&/auto|scroll/.test(getComputedStyle(list).overflowY)))list=list.parentElement;
  const f=finger57={id:e.pointerId,x:e.clientX,y:e.clientY,list:list===world?null:list};
  if(!e.target.closest("[data-hint],[data-info],[data-card]")||e.target.closest(".fan.steel"))return;
  f.timer=setTimeout(()=>{
    if(f!==finger57||!e.target.isConnected)return;
    showInfo57(e);
    if(tip.childElementCount){f.held=true;drag=replyDrag=null}
  },390);
},true);
document.addEventListener("pointermove",e=>{
  const f=finger57;
  if(!f||f.id!==e.pointerId)return;
  if(f.held){e.stopImmediatePropagation();return}
  if(!f.scrolled&&Math.hypot(e.clientX-f.x,e.clientY-f.y)<8){e.stopImmediatePropagation();return}
  clearTimeout(f.timer);
  if(f.list && rotated){
    f.scrolled=true;
    f.list.scrollTop+=(e.clientX-f.x)/zoom;f.x=e.clientX;
    e.stopImmediatePropagation();
  }
},true);
for(const type of ["pointercancel","pointerup"])document.addEventListener(type,release57,true);
document.addEventListener("click",e=>{
  if(performance.now()<blockTap57){e.preventDefault();e.stopImmediatePropagation();blockTap57=0}
},true);
document.addEventListener("pointercancel", () => {
  if (replyDrag) {
    replyDrag = null;
    el("targetLine").innerHTML = "";
  }
  if (drag) unarm();
});
function cancel() {
  if (!paused && el("prompt")?.querySelector(".pickStage")) {
    pickAction("peek", 0);
    return;
  }
  if (directMode() && picked.length) {
    picked = [];
    directPanel();
    return;
  }
  if (!paused && armed?.hire) return undoHire();
  if (payment) return clearDecision();
  if (accept && !paused) return armed ? unarm() : clearDecision();
  if (modal.children.length) {
    if (modal.querySelector('[data-do="close"]')) control("close");
    return;
  }
  if(page==="rank"){home();modes54();return}
  if (backtrack) {
    rewind();
    return;
  }
  if (armed || underlay) {
    unarm();
    return;
  }
  if (input?.kind === "action" && page === "match") pause();
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") cancel();
});
document.addEventListener("contextmenu", (e) => {
  if(e.target.closest("textarea,input"))return;
  e.preventDefault();
  if(e.pointerType==="touch"||finger57)return;
  if (paused) return;
  if (el("prompt")?.querySelector(".pickStage")) {
    pickAction("peek", 0);
    return;
  }
  if (directMode() && picked.length) {
    picked = [];
    directPanel();
    return;
  }
  if (armed?.hire) return undoHire();
  if (accept) return armed ? unarm() : clearDecision();
  if (replyDrag) {
    replyDrag = null;
    el("targetLine").innerHTML = "";
  }
  if (backtrack) rewind();
  else if (armed || underlay) unarm();
  else if (picked.length) {
    picked = [];
    updateSelection();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && page === "match" && !paused) pause();
});
addEventListener("pagehide", storeGame);
el("fx").innerHTML = Array.from(
  { length: 78 },
  (_, i) =>
    '<i style="left:' +
    Math.random() * 100 +
    "%;top:" +
    Math.random() * 100 +
    "%;--s:" +
    (1 + Math.random() * 5) +
    "px;--t:" +
    (3 + Math.random() * 6) +
    "s;--d:-" +
    Math.random() * 7 +
    's"></i>',
).join("");
home();
soundOn(cfg);
for(const type of ["pointerdown","keydown","touchend"])document.addEventListener(type,()=>soundOn(cfg),{once:true,passive:true});

// Retain the same three gesture nodes through both secret decisions and the reveal.
function signChoices42(a,spectator=false){
  if(el("signs42"))return;
  const stage=document.createElement("section");
  stage.id="signs42";
  const why=a.why||"判定",title=why.split(" ")[0],op=a.opponent;
  stage.innerHTML='<header>'+rich(title)+' '+esc(why)+'</header>'+
    '<div class="north42">'+avatar(op)+' '+esc(name(g.ps[op]))+'</div><div class="answer42"></div>'+
    '<div class="result42">'+(spectator?"等待双方选择":"选择手势")+'</div>'+
    '<div class="choices42">'+(spectator?"":gestures.map((t,i)=>'<button data-do="ans:'+i+'" aria-label="'+t+'">'+handSign(i)+'</button>').join(""))+'</div>';
  const card=book.find(c=>c.n===title),hero=g.ps.find(p=>H[p.hero]?.skills.some(s=>s[0]===title));
  const detail=card?.text||H[hero?.hero]?.skills.find(s=>s[0]===title)?.[2];
  if(detail)dockSkill('<div class="skillFlash compactSkill"><div><strong>'+esc(title)+'</strong><p>'+esc(detail)+'</p></div></div>');
  world.append(stage);
}
function revealSigns42(a){
  const {north,south,result}=duelSeats(a);
  if(!el("signs42"))signChoices42({...a,opponent:north.id},south.id!==0);
  const stage=el("signs42");
  if(stage.inert)return;
  stage.inert=true;
  const row=stage.querySelector(".choices42"),selected=row.children[south.play];
  const opponent=stage.querySelector(".answer42");
  opponent.innerHTML=handSign(north.play,true);
  const fade=[{opacity:0},{opacity:1}];
  opponent.animate(fade,{duration:315,fill:"both"});
  if(selected){
    const dx=800-locationOf(selected)[0];
    for(const b of row.children){
      if(b!==selected)b.animate([{opacity:1},{opacity:0}],{duration:Math.abs(dx)>5?105:275,fill:"both"});
      else b.animate([{translate:"0 0"},{translate:dx+"px 0"}],{duration:375,fill:"both",easing:"cubic-bezier(.42,0,.2,1)"});
    }
  }else{
    row.innerHTML='<div>'+handSign(south.play)+'<span>'+avatar(south.id)+'</span></div>';
    row.animate(fade,{duration:315});
  }
  const line=stage.querySelector(".result42");
  line.innerHTML=!result?"平局":south.id===0?(result>0?"你赢了":"对手胜出"):avatar(result>0?south.id:north.id)+" 胜";
  if(a.why?.startsWith("傲慢赌徒")){
    const pts=a.why.match(/\d+/g).slice(0,2).map(Number);
    if(a.target===0)pts.reverse();
    line.innerHTML+="　"+avatar(south.id)+" "+(pts[0]+Number(result>0))+" ∶ "+(pts[1]+Number(result<0))+" "+avatar(north.id);
  }
  line.animate(fade,{duration:190,delay:325,fill:"both"});
  setTimeout(()=>{if(input===a&&!paused)sound("clap")},320);
}

function smash42(a,ms){
  const row=floating.querySelector(".recastStage > div");
  if(!row)return;
  row.style.animation="none";
  const impact=ms*.55;
  for(const [i,node] of [...row.children].entries()){
    const [x,y,w]=locationOf(node),[sx,sy,sw]=a.origins?.[i]||cardPoint(a.who,"secret");
    sound("moveCard");
    node.animate([{transform:"translate("+(sx-x)+"px,"+(sy-y)+"px) scale("+(sw?sw/w:.32)+")"},{transform:"none"}],{duration:ms*.27,easing:"ease-out"});
    node.style.position="relative";
  }
  setTimeout(()=>{if(row.isConnected&&!paused)sample("recast42")},impact-165);
  setTimeout(()=>{
    if(!row.isConnected||paused)return;
    for(const node of row.children){
      const face=node.firstElementChild;
      const edge=[[0,0],[33,0],[65,0],[100,0],[100,35],[100,70],[100,100],[64,100],[36,100],[0,100],[0,65],[0,32]];
      for(const [i,[x,y]] of edge.entries()){
        const [u,v]=edge[(i+1)%edge.length],piece=document.createElement("div");
        piece.className="shard42";
        piece.style.clipPath="polygon(51% 46%,"+x+"% "+y+"%,"+u+"% "+v+"%)";
        piece.append(face.cloneNode(true));
        node.append(piece);
        const dx=x+u-100,dy=y+v-92;
        piece.animate([{transform:"scale(1)",filter:"brightness(3)"},{transform:"translate("+dx*.55+"px,"+(dy*.64-45)+"px) rotate("+(i%2?19:-24)+"deg)",opacity:1,offset:.41},{transform:"translate("+dx+"px,"+(dy+115)+"px) rotate("+(i%2?75:-72)+"deg)",opacity:0}],{duration:610+i*14,fill:"both",easing:"ease-out"});
      }
      face.style.visibility="hidden";
      node.classList.add("shattered42");
    }
  },impact);
}
