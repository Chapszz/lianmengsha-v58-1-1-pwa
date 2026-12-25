import {notebook,publicIntent,coverMode} from "./tableReads.js";
import {bestAttackLine} from "./tactics.js";
import {
  H,
  M,
  recastIds,
  roles,
  deck, deck21, deck26, deck32,
  priorDeck,
  deck16,
  herb,
  goals,
  spells,
  runes,
  personalities,
} from "./data.js";
const A = "杀",
  D = "闪",
  W = "万能",
  B = "执政官",
  R = "反派",
  S = "潜客",
  G = "护卫";
const range = (n) => Array.from({ length: n }, (_, i) => i),
  count = (x, k) => x.filter((v) => v === k).length;
const remove = (a, v) => {
  let i = a.indexOf(v);
  if (i >= 0) a.splice(i, 1);
  return i >= 0;
};
export function canRecast(g, p, c) {
  return (
    c.id !== 97 &&
    (p.hero === 110 || ((recastIds.includes(c.id) || (!g.old56 && c.id===40) || (!g.old21 && c.id === 13)) && (!g.legacy || c.id !== 68)))
  );
}
export const actionSeat = (g, id) =>
  ((id - g.boss + g.ps.length) % g.ps.length) + 1;
export const alive = (g) => g.ps.filter((p) => p.hp > 0 && !p.dead);
export const name = (p) => H[p?.hero]?.n || (p?.id || 0) + 1 + "号位";
export const rune = (p, n) => p.hero === 106 || p.r === n;
export const fixedSlot=p=>[104,120].includes(p.hero);
export const luxPoints=(g,p)=>g.ps.reduce((n,x)=>n+(!x.dead&&x.shield===p.id?bonusShield(x):0),0);
export const bonusShield=p=>p.shield==null?0:p.layersShield??1;
export const shields=p=>(p.bowShield||0)+bonusShield(p)+(fixedSlot(p)?p.fixedShield||0:0);
export const weaponSlash=(p,c)=>!!H[p.hero]?.cannotEquipWeapon && !!M[c.id]?.atk;
export const maxLife = (p) => 4 + +rune(p, 0),
  healLimit = (p) => Math.max(1,maxLife(p) - (p.fractures||0)),
  handLimit = (p) => 3 + +rune(p, p.v581 ? 3 : p.oldRunes ? 2 : 1),
  mystLimit = (p) => 3 + +(p.v581 ? p.v582 && rune(p, 2) : rune(p, 4)),
  useLimit = (p) => 3 + +rune(p, p.oldRunes ? 1 : 2) + p.more,
  buyLimit = (p) => 1 + +rune(p, 3);
export const wid = (p) => (p.weapon && !p.weapon.broken ? p.weapon.id : 0);
export const forged=(weapon,stat)=>weapon?.forge ? weapon.forge.split(stat).length-1 : 0;
export const weaponStats=w=>[M[w.id].atk+forged(w,"攻"),M[w.id].range+forged(w,"距")];
export const dmg = (p) =>
  (M[wid(p)]?.atk || 1) + (wid(p) ? forged(p.weapon,"攻") : 0) + p.boost;
export const reach = (p) =>
  (p.hero === 102 ? 2 : 0) +
  (M[wid(p)]?.range || (p.hero === 102 ? 0 : 1)) +
  (wid(p) ? forged(p.weapon,"距") : 0) +
  p.boost;
export const atkLimit = (p) =>
  p.weapon?.broken
    ? 0
    : p.unlimited || wid(p) === 77
      ? Infinity
      : p.hero === 92
        ? p.played
        : p.hero === 93
          ? 2
          : 1 + (p.hero === 90 ? p.kills : 0);
export const attacks = (p) => Math.max(0, atkLimit(p) - p.shots);
export const capacity=p=>p.v581&&!p.v582&&rune(p,1)?7:6;
export function stock(p) {
  let pool = p.wild
    ? Array(capacity(p)).fill(p.noD ? A : W)
    : p.noD
      ? [A, A, A]
      : [A, A, A, D, D, D];
  if(!p.wild && capacity(p)===7)pool.push(p.seventh||D);
  p.hand.forEach((v) => remove(pool, v));
  if (p.shadow) remove(pool, p.shadow);
  return pool.slice(0, Math.max(0, capacity(p) - p.hand.length));
}
export function distance(g, p, q) {
  if (p === q) return 0;
  if (p.wall===-2 || q.wall===-2 || p.wall === q.id || q.wall === p.id) return 3;
  if (p.spirit || q.spirit) return 1;
  const arr = g.ps.filter((x) => !x.dead).sort((a,b)=>seatOf(a)-seatOf(b)),
    d = Math.abs(arr.indexOf(p) - arr.indexOf(q));
  return Math.min(d, arr.length - d);
}
export function result(ps) {
  const a = ps.filter((p) => !p.dead).map((p) => p.role);
  if (!a.length) return "平局";
  if (a.length === 1 && a[0] === S) return S;
  if (!a.includes(B) && a.includes(R)) return R;
  if (!a.includes(S) && !a.includes(R)) return B;
  return "";
}
const rescueCost=(p,payer=p)=>p.goldRevived && !(payer.v581&&rune(payer,4))?3:2;
function reset(p) {
  Object.assign(p, {
    equippedThisTurn:{},firstSlashUsed:false,shots: 0,
    buys: 0,
    spent: 0,
    played: 0, windDue: 0,
    more: 0,
    recast: false,
    echo: false,
    orange: false,
    sickle: false,
    virtual: false,
    acted: false,
    usedCard: false,
    unlimited: !!p.bloodActive,
    fireNext: false,
    power: 0,
    twin: false,
    last: null,
    skipRest: false,
  });
}
export function create(
  seed = Date.now(),
  level = 0,
  prior = false,
  legacyDeck = false, replay22=false,replay26=false,oldDeck33=false,
) {
  let g = {
    oldDeck33,seed,
    level: level ? 2 : 0,
    ps: [],
    stats: Array.from({ length: 5 }, () => ({
      damage: 0,
      healing: 0,
      hand: 0,
      secret: 0,
    })),
    pile: [],
    turn: 0,
    stage: "身份",
    round: 1,
    active: -1,
    log: [],
    winner: "",
    attr: false,
    pending: null,
    roundStart: -1,
    extra: false,
    finished: false,
  };
  let n = seed >>> 0;
  g.rand = () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
  g.pick = (a) => a[Math.floor(g.rand() * a.length)];
  g.shuffle = (a) => {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      let j = Math.floor(g.rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  let jobs = g.shuffle(roles),
    traits = g.shuffle(personalities);
  g.ps = jobs.map((role, id) => {
    let p = {
      role,
      id,
      trait: traits[id],
      hp: 4,
      hand: [],
      m: [],
      hero: 0,
      r: -1,
      s: -1,
      spell: false,
      ult: false,
      dead: false,
      wild: role === B,
      kills: 0,
      hitBy: [],
      boost: 0,
      cycle: 0, dodges: 0,
      encore: 0,
      stack: 0,
      rage: 0,
      threat: 0,
      revenge: [0, 0, 0, 0, 0],
      burn: null,
      marks: null,
      delays: [],
      first: true,
      wall: -1,
      repeat: [],
      turns: 0,
    };
    reset(p);
    return p;
  });
  g.boss = jobs.indexOf(B);
  g.pile = g.shuffle(
    (prior ? priorDeck : legacyDeck ? deck16 : replay22 ? deck21 : replay26 ? deck26 : oldDeck33 ? deck32 : deck).map((x) => ({ ...x })),
  );
  return g;
}
export function viewable(p) {
  return p.id === 0 || !!(p.show && p.revealedBy === 0);
}
const value = (id) =>
  ({
    121:8,122:8,123:7,
    25: 10,
    21: 9,
    38: 9,
    44: 9,
    59: 9,
    77: 8,
    18: 8,
    30: 8,
    45: 7,
    48: 7,
    112: 8,
    24: 9,
    36: 7,
    61: 8,
    64: 1,
    42: 2,
    4: 4,
    97: -8,
  })[id] || 5;
const near = (p, k) => p.hand.includes(k) || p.hand.includes(W);
const victory = Symbol("victory");
const seatOf = p=>p.vesselSeat??p.id;
export function* play(g) {
  try {return yield* runMatch(g)}
  catch(e){
    if(e!==victory)throw e;
    g.finished=true;g.stage="终局";g.pending=null;g.extra=false;
    return g.winner;
  }
}
function* runMatch(g) {
  const { ps, pick, rand } = g,
    me = ps[0],
    boss = ps[g.boss],
    route = (i = g.active) => [...ps].sort((a,b)=>(seatOf(a)-seatOf(ps[i])+5)%5-(seatOf(b)-seatOf(ps[i])+5)%5),
    living = () => ps.filter((p) => !p.dead && p.hp > 0),
    dist = (p, q) => distance(g, p, q);
  const clockwise = (p, list) =>
    g.old12
      ? list
      : [...list].sort(
          (a, b) => ((seatOf(a) - seatOf(p) + 5) % 5) - ((seatOf(b) - seatOf(p) + 5) % 5),
        );
  const sees = (p, q) => q.show && (g.old12 || q.revealedBy === p.id);
  // Only a reveal skill grants access to mystery cards.
  const knowsHand = (p,q) => sees(p,q) || (g.level===2 && p!==me && q===me);
  const log = (s) => {
    g.log.unshift(s);
    g.log.length = Math.min(80, g.log.length);
  };
  const reads=ps.map(x=>notebook(x.id,boss.id));
  function cover(p){
    const book=reads[p.id];
    return coverMode({role:p.role,trait:p.trait,round:g.round,alive:living().length,
      hp:p.hp,governorHp:boss.dead?0:boss.hp,exposure:book.read(p.id),
      identified:ps.some(q=>q!==p&&!q.dead&&book.read(q.id)<-1),
      underFire:p.revenge[boss.id]>0,fatigue:g.attr});
  }
  const event = (fx, s, p, q, other = {}) => {
    const signal=publicIntent(fx,other);
    if(signal && p){
      const recipients=other.recipients?.length?other.recipients:[q?.id];
      for(const id of recipients)for(const book of reads)book.observe(p.id,id,signal);
    }
    if (s) log(s);
    return {
      kind: "fx",
      fx,
      text: s,
      who: p?.id,
      target: q?.id,
      hero: p?.hero,
      victim: q?.hero,
      zoeWitness: q?.hero===106 && ps.some(x=>x.hero===108&&!x.dead),
      ...other,
    };
  };
  const option = (label, val, score = 0, extra = {}) => ({
    label,
    val,
    score,
    ...extra,
  });
  const waiting = (p) => p === me && !g.spectate;
  const ready = (p, k) => p.s === k && !p.spell && !p.dead;
  const showM = (p) => p.m.filter((c) => c.id !== 97);
  const owned = (p) => [...showM(p), p.weapon, p.armor].filter(Boolean);
  const colorImmune = (p, c) => p.hero === 105 && c.color === "黑";
  const visible = (p, q) =>
    q &&
    !q.dead &&
    q.hp > 0 &&
    (q === p ||
      (!q.stasis &&
        !q.untouch &&
        !q.vessel &&
        (!q.guarded || dist(p, q) <= 1)));
  const targets = (p, self = false) =>
    living().filter((q) => (self || q !== p) && visible(p, q));
  const canKill = (p, q, ignore = false) =>
    p !== q &&
    visible(p, q) &&
    !(q.hero === 87 && q.hp === 1) &&
    !q.hide &&
    (ignore || p.fireNext || dist(p, q) <= reach(p));
  function score(p, q) {
    if (p === q) return -10;
    let x =
      q === boss
        ? { [B]: -10, [G]: -10, [R]: 10, [S]: living().length === 2 ? 14 : -5 }[
            p.role
          ]
        : 0;
    if (q !== boss) {
      x = (p.role === R ? -1 : 1) * q.threat * 2;
      if (p.role === S)
        x = q.threat * (boss.hp < 3 ? 2 : 0.4) + (q.hp + q.kills) * 0.62;
      if (p.role === G || p.role === B) x += q.threat >= 0 ? 2 : -1;
      if (p.role === R) x += 1;
    }
    x += Math.min(p.revenge[q.id], 3) * (p.trait === "记仇" ? 1.35 : 0.45);
    if (q !== boss && p.trait === "谋略")
      x += q.kills * 0.7 + (q.weapon?.broken ? 0 : q.weapon ? 1 : 0);
    if (q !== boss && p.trait === "控场")
      x += q.m.length * 0.22 + q.hand.length * 0.05;
    if (q !== boss || x > 0) x += 0.55 * (3 - q.hp) + q.kills * 0.32;
    if(!waiting(p)){
      const book=reads[p.id], lean=book.read(q.id), alive=living().length;
      if(q===boss){
        if(p.role===G)return -18;
        if(p.role===S)return alive===2?24:-15;
        if(p.role===R && cover(p)==="wait")return 2;
      }else if(alive===2)return 18;
      else if(p.role===S){
        // Preserve the governor until the duel. Remove the largest immediate threat,
        // then turn on the defender when only three seats remain.
        const pressure=lean+q.threat;
        x=1.5+q.kills+Math.min(3,dmg(q))*.65+book.personal(q.id);
        if(alive===3)x+=Math.max(0,4-q.hp);
        else if(boss.hp<=2)x+=pressure*2;
        else x+=Math.max(0,pressure)*.9-Math.max(0,-pressure)*.6;
      }else{
        const side=p.role===R?-1:1;
        const evidence=side*(lean+q.threat*.6);
        x+=evidence*1.4+book.personal(q.id);
        if(evidence<=-1.1 && book.personal(q.id)<1.6)x=Math.min(x,-3);
        if(evidence>=1.1)x=Math.max(x,3);
        // Repeated public cooperation outweighs incidental friendly damage.
        if(g.v581&&side*lean<=-1.4&&evidence<-.6)x=Math.min(x,-8);
        if(p.role===B && alive===3 && !living().some(t=>t!==p&&book.read(t.id)>1))
          x+=q.kills*.6;
      }
    }
    return x;
  }
  function support(p,q,shield=false){
    if(!shield && q.burn!==null)return -40;
    if(q!==p && !ally(p,q))return -25;
    const endangered=q.hp+shields(q)<=1;
    return (p===q?5:Math.min(7,-score(p,q)))+Number(endangered)*6+
      Number(q===boss && p.role===G)*3+Math.min(2,healLimit(q)-q.hp)-
      (shield?Math.min(4,shields(q)):0);
  }
  const protectedNow = (p) => p.stasis || p.untouch || p.vessel || p.hide;
  const ally = (a, b) => a === b || score(a, b) < 0;
  const gift = (c, q) =>
    [18, 26, 28, 30, 45].includes(c.id) ||
    (c.id === 34 && q.hp < healLimit(q) && q.burn === null);
  function aiBest(opts) {
    return opts
      .map((o, i) => [i, o.score + rand() * 0.34])
      .sort((a, b) => b[1] - a[1])[0][0];
  }
  function* ask(p, title, opts, kind = "choose", time = 10, meta = {}) {
    if (!opts.length) return null;

    const def = aiBest(opts),
      auto = meta.auto ?? def;
    const i = yield { kind, who: p.id, title, opts, def, auto, time, ...meta };
    return (opts[i] || opts[auto] || opts[0]).val;
  }
  function* yes(p, title, v = 1, time = 10, ok = "发动", meta = {}) {
    if (p.dead) return false;
    return yield* ask(
      p,
      title,
      [option(ok, true, v), option("放弃", false, 0)],
      "respond",
      time,
      { auto: 1, ...meta },
    );
  }
  function* choose(p, title, list, fn = (q) => score(p, q), skip = false, encore = 0) {
    let arr = list.map((q) => option(name(q), q.id, fn(q), { target: q.id }));
    if (skip) arr.push(option("放弃", -1));
    if (!arr.length) return null;
    let id = yield* ask(p, title, arr, "target", encore ? 15 : 10, {
      encore,
      auto: skip ? arr.length - 1 : 0,
    });
    return ps[id];
  }
  function* select(p, title, arr, min, max, kind = "multi", more = {}) {
    if (!arr.length || !max) return [];
    min = Math.min(min, arr.length);
    max = Math.min(max, arr.length);
    const sorted = arr
      .map((o, i) => ({ i, n: o.score + rand() * 0.3 }))
      .sort((a, b) => b.n - a.n);
    const def = sorted
      .slice(
        0,
        Math.min(max, Math.max(min, sorted.filter((x) => x.n > 0).length)),
      )
      .map((x) => x.i);
    let index = yield {
      kind,
      who: p.id,
      title,
      opts: arr,
      min,
      max,
      time: 10,
      def,
      auto: min ? def : [],
      ...more,
    };
    return (Array.isArray(index) ? index : def).map((i) => arr[i].val);
  }
  function* multiple(p, title, list, min = 1, max = list.length, ranks = null) {
    let a = yield* select(
      p,
      title,
      list.map((q, i) =>
        option(name(q), q.id, ranks?.[i]?.score ?? score(p, q), {
          target: q.id,
        }),
      ),
      min,
      max,
    );
    return a.map((x) => ps[x]);
  }
  function* cards(p, n, why, values = p.hand, kind = "pay") {
    if (!n) return [];
    return yield* select(
      p,
      why,
      values.map((x,i) => {
        let rank=x===D?-1:0;
        if(!waiting(p) && why.startsWith("购买")){
          const ordinal=count(values.slice(0,i),x);
          if(x===D && !ordinal)rank=-10;
          if(x===A && (attacks(p)>0 || p.hero===92) && ordinal<(p.hero===93?2:1))rank=-4;
        }
        return option(x,x,rank,{hand:x});
      }),
      n,
      n,
      kind,
    );
  }
  function* draw(p, num, why = "摸牌", initial = false, fixed = null, triggerType = null) {
    if (p.dead || g.attr) return;
    const bank = stock(p).filter((x) => !fixed || x === fixed || x === W);
    num = Math.min(bank.length, num);
    if (num <= 0) return;
    let a = bank.slice(0, num);
    let chosen = false;
    if (!fixed && (initial || (new Set(bank).size > 1 && num < bank.length))) {
      chosen = true;
      const prefer = initial || p.hp<=2 || p.hero===120 || p.trait==="谨慎" ? 2 : 1;
      let s = bank.map((x, i) =>
        option(
          x,
          x,
          x === D && count(bank.slice(0, i), D) < prefer - count(p.hand, D)
            ? 4
            : x === A
              ? 2
              : 1,
          { hand: x },
        ),
      );
      a = yield* select(
        p,
        why + " · 选择 " + num + " 张",
        s,
        num,
        num,
        "draw",
        { time: initial ? 15 : 10 },
      );
    }
    p.hand.push(...a);
    if (!initial)
      yield event("draw", name(p) + " 摸了 " + a.length + " 张手牌", p, null, {
        qty: a.length,
        ordinary: true,
        triggerType,
        why,
        chosen,
        faces: p === me ? [...a] : undefined,
        total: p.hand.length,
      });
  }
  function empty() {
    if (!g.pile.length && !g.attr) {
      g.attr = true;
      log("神秘牌耗尽，进入消耗战！");
    }
  }
  function* revealDrop(p, cards, slot = null) {
    if (!cards.length) return;
    const list = cards.map((c) => (typeof c === "string" ? c : { ...c }));
    yield event(
      "drop",
      name(p) +
        " 弃置 " +
        list.map((c) => (typeof c === "string" ? c : M[c.id].n)).join("、"),
      p,
      null,
      { cards: list, qty: list.length, slot },
    );
  }
  // Payment removes cards immediately. Present the cause before the last-card bonus.
  const pendingBonus = new Map();
  const nimble = p => p.hero===108 && p.hp>0 && !p.dead;
  function* replenish(p,kind){
    if(!nimble(p))return;
    if(kind==="secret")yield* draw(p,2,"巧手");
    else yield* myst(p,2,false,false,"巧手");
  }
  function* afterPayment(p) {
    const kind = pendingBonus.get(p);
    if (!kind) return;
    pendingBonus.delete(p);
    yield* replenish(p,kind);
  }
  function* loseHand(p, list, discarded = false, transfer = false) {
    if (!discarded && !transfer) g.stats[p.id].hand += list.length;
    let had = p.hand.length;
    list.forEach((v) => remove(p.hand, v));
    if (discarded) yield* revealDrop(p, list);
    if (had && !p.hand.length && nimble(p)) {
      pendingBonus.set(p, "hand");
      if (discarded || g.old24) yield* afterPayment(p);
    }
  }
  function* loseM(p, c, discard = false, reveal = discard) {
    if (!remove(p.m, c)) return;
    if(c.copy)delete p.shadow;
    if (reveal) yield* revealDrop(p, [c]);
    if (!p.m.length && nimble(p)) {
      pendingBonus.set(p, "secret");
      if (reveal || g.old24) yield* afterPayment(p);
    }
    if (g.old21 && discard && [13, 68].includes(c.id) && !p.dead) yield* myst(p, 1, false, false, M[c.id].n + " · 弃置补摸");
  }
  const takeMystery = origin => origin==="阶段神秘牌" && !g.old47 ? g.pile.pop() : g.pile.shift();
  function* receive(p, c, rec = false, origin = "从牌堆") {
    let replaced = false;
    while (c && !p.dead && !p.returning && c.id === 97 && p.hero !== 98) {
      const t = ps[c.owner];
      const reason = replaced ? "蘑菇补摸" : origin;
      yield event("trap", name(p) + " " + reason + "摸到蘑菇", t, p, {
        card: c,
        reason,
      });
      if (
        p.mushroomTurn !== g.turn &&
        (t.dead ||
          (yield* yes(
            t,
            "蘑菇 · 对" + name(p) + "造成 1 点伤害？",
            score(t, p),
          )))
      )
        yield* hurt(t, p, 1, "菇");
      if (p.dead || p.returning) return false;
      c = takeMystery(origin);
      empty();
      replaced = true;
      if (c)
        yield event("refill", name(p) + " 蘑菇补摸一张神秘牌", p, null, {
          qty: 1,
        });
    }
    if (!c || p.dead || p.returning) return false;
    if (rec && !replaced)
      yield event("refill", name(p) + " 重铸补牌", p, null, { qty: 1 });
    p.m.push(c);
    return true;
  }
  function* myst(p, n, purchase = false, recast = false, why = "") {
    let k = 0;
    while (k < n && g.pile.length && !p.dead && !p.returning) {
      const c = takeMystery(why);
      empty();
      if (
        yield* receive(
          p,
          c,
          recast,
          purchase ? "购买" : recast ? "重铸" : why || "从牌堆",
        )
      )
        k++;
    }
    if (k || purchase)
      yield event(
        "draw",
        name(p) +
          (purchase ? " 购买 " + n + " 张 ·" : "") +
          " 获得 " +
          k +
          " 张神秘牌",
        p,
        null,
        { qty: k, purchase: purchase ? n : 0, recast, why },
      );
  }
  function* heal(p, n = 1, healer = p, skillName = "",showFull=false) {
    if (p.dead || p.burn !== null || (!showFull && p.hp >= healLimit(p))) return;
    n = Math.min(n, healLimit(p) - p.hp);
    p.hp += n;
    g.stats[healer.id].healing += n;
    yield event("heal", name(p) + " 回复 " + n + " 点生命", healer, p, {
      num: n,
      skillName,
    });
  }
  function* restoreShield(p,skillName){
    if(!fixedSlot(p)||p.fixedShield)return;
    p.fixedShield=1;
    yield event("ability",skillName+" · 回复 1 点护盾",p,p,{skillName,shieldGain:1,restored:true});
  }
  function* shieldOff(p) {
    let lux = ps[p.shield];
    p.layersShield=Math.max(0,bonusShield(p)-1);
    if(!p.layersShield)delete p.shield;
    if (lux)
      yield event("ability", "光芒四射 · 护盾消散", lux, p, { shatter: true });
    if (lux && !lux.dead) {
      if(g.old54)yield* draw(lux, 1, "光芒四射");
      yield* myst(lux, 1);
    }
  }
  function* strip(p, slot) {
    const c = p[slot];
    if (!c) return;
    p[slot] = null;
    yield* revealDrop(p, [c], slot);
    if (c.id === 38) yield* heal(p);
  }
  function* spend(p, c, action = true) {
    g.stats[p.id].secret++;
    yield* loseM(p, c);
    if (g.active === p.id && action) {
      p.played++;
      if(p.hero===120 && !(p.played%2))p.windDue++;
      if (![45, 48].includes(c.id)) p.spent++;
      p.usedCard = true;
      p.acted = true;
    }
  }
  function* equip(p, c, acquired=false, before=[dmg(p),reach(p)]) {
    const slot = M[c.id].atk ? "weapon" : "armor";
    yield* strip(p, slot);
    p[slot] = c;
    if(g.active===p.id)p.equippedThisTurn[slot]=true;
    if(c.id===121)p.bowShield=(p.bowShield||0)+1;
    yield event("equip", name(p) + " 装备了" + M[c.id].n, p, null, {
      gear: c.id, acquired, shieldGain:c.id===121?1:0,
      gainAtk:Math.max(0,dmg(p)-before[0]),gainRange:Math.max(0,reach(p)-before[1]),
    });
  }
  function* save(p, from) {
    if (wid(p) === 25 && !p.weapon.faded) {
      p.weapon.faded = true;
      p.hp = 1;
      yield event("heal", name(p) + " 的守护天使生效", p, p, {
        num: 1,
        angel: true,
      });
      return;
    }
    if (from?.hero !== 105 || p === from) {
      yield event("dying", name(p) + " 进入临死状态", p);
      for (const q of route(p.id).filter((x) => !x.dead)) {
        const potion = q.m.find((c) => c.id === 21),
          opts = [];
        let help =
          (p === q ? 20 : -score(q, p)) + (p === boss && q.role === S ? 9 : 0);
        if (!g.old21 && p !== q) {
          const hostile = p.hitBy.includes(q.id) || q.revenge[p.id] > 0;
          const protectBoss = p === boss && (q.role === G || (q.role === S && living().length > 2));
          if (protectBoss) help = 15;
          else if (hostile || !ally(q,p) || from === q || (from === boss && q.role === G)) help = -30;
        }
        if(g.v581&&p!==q&&p!==boss&&!waiting(q)&&help>0){
          const exposed=from&&!from.dead&&from.id===g.active&&attacks(from)>0&&canKill(from,p)&&from.hand.length>0;
          const helpless=!p.hand.length&&!p.m.length&&!ready(p,2)&&p.armor?.id!==8;
          const desperate=q.hp<=2&&q.hand.length<=rescueCost(p,q)&&!potion;
          if((exposed&&helpless&&(p.goldRevived||desperate||g.attr))||
            (desperate&&g.attr&&helpless&&p.goldRevived))help=-15;
        }
        if (
          potion &&
          (!g.old19 || !p.saved) &&
          !(q.id === g.active && q.spent >= useLimit(q))
        )
          opts.push(option("腐败药水", 1, help + 0.8, { card: potion }));
        const cost=rescueCost(p,q);
        if (q.hand.length >= cost) opts.push(option("支付 "+cost+" 金币", 2, help - 0.7));
        if (!opts.length) continue;
        opts.push(option("放弃救援", 0, 0));
        let r = yield* ask(q, "救援 · " + name(p), opts, "respond", 10, {
          auto: opts.length - 1,
          rescueTarget: p.id, rescueCost:cost,
          songRescue: !!from?.singing,
        });
        if (r) {
          if (r === 1) {
            yield* spend(q, potion);
            yield event("card", name(q) + " 打出腐败药水救援" + name(p), q, p, {
              card: potion,
            });
            if (g.old19) p.saved = true;
          } else {
            yield* loseHand(q, yield* cards(q, cost, "买活 · 支付"+cost+"张手牌"));
            p.goldRevived=true;
          }
          if (r === 2)
            yield event(
              "rescueGold",
              name(q) + " 支付 "+cost+" 金币买活" + name(p),
              q,
              p,
              { qty: cost },
            );
            yield* afterPayment(q);
          p.hp = 1;
          if (p === boss) q.threat -= 2;
          yield event(
            "revive",
            name(q) +
              (r === 2 ? " 用 "+cost+" 金币买活了" : " 用腐败药水救回了") +
              name(p),
            q,
            p,
            {
              num: 1,
            },
          );
          return;
        }
      }
    }
    p.dead = true;
    if(exploding.has(p)&&p.marks!=null)p.pendingBlast=true;
    for (const target of ps)
      if (target.revealedBy === p.id || target === p) {
        target.show = false;
        delete target.revealedBy;
        delete target.revealUntil;
      }
    if(g.v581)p.delays=[];
    p.hp = 0;
    let loot = structuredClone({
      bowShield:p.bowShield,fractures:p.fractures,fixedShield:p.fixedShield,shield:p.shield,layersShield:p.layersShield,wall:p.wall,
      revenge:p.revenge,hitBy:p.hitBy,repeat:p.repeat,delays:p.delays,
      hand: p.hand,
      m: p.m,
      weapon: p.weapon,
      armor: p.armor,
      hero: p.hero,
      r: p.r,
      s: p.s,
      spell: p.spell,
      ult: p.ult,
      noD: p.noD,
      cycle: p.cycle, dodges:p.dodges,
      encore: p.encore,
      stack: p.stack,
      boost: p.boost,
      wild: p.wild,seventh:p.seventh,
    });
    p.hand = [];
    p.m = [];
    p.armor = p.weapon = null;
    delete p.shadow;
    delete p.echoGear;
    const firstBlood=!g.firstDeath;g.firstDeath=true;
    yield event("death", name(p) + " 阵亡", from, p, {
      firstBlood, songKill:
        from?.hero === 101 && (from.singing || g.old13) && from !== p
          ? (from.songKills = (from.songKills || 0) + 1)
          : 0,
      refresh: from?.hero === 92 && from.ult,
    });
    if(stop()){
      if(from && from!==p && !from.dead)from.kills++;
      throw victory;
    }
    const claim=from && from!==p && !from.dead && (from.hero===105||from.vessel) && !g.pending;
    if(claim && (yield* yes(from,"君命 · 附身"+name(p)+"并执行额外出牌阶段？",5)))
      g.pending={by:from.id,seat:p.id,loot};
    else if(!claim) yield* revealDrop(
      p,
      [...loot.hand, ...loot.m, loot.weapon, loot.armor].filter(Boolean),
    );
    for (const x of living())
      if ((x.hero === 88 || (!g.old58 && x.hero === 92)) && p.hitBy.includes(x.id)) x.ult = false;
    if (from && from !== p && !from.dead) {
      from.kills++;
      if (from.hero === 90) yield event("ability", "利刃冲击", from);
      if ([88, 92].includes(from.hero)) from.ult = false;
      if (from.hero === 99 && from.unlimited) from.keepBlood = true;
      const bounty=Math.min(g.old56 ? p.kills + +firstBlood : (firstBlood ? 2 : 1)+(from.v581&&rune(from,4)?1:0), stock(from).length);
      if(bounty && !g.attr){
        yield event("bounty",name(from)+(firstBlood?" 首杀":"")+" 获得 "+bounty+" 赏金",from,p,{qty:bounty,firstBlood});
        yield* draw(from,bounty,"赏金");
      }
    }
  }
  const exploding=new Set();
  let barrelCount=0;
  function* hurt(from,p,n,type="",ignoreArmor=false,source="",echo=false,windHit=false,onImpact=null){
    if(!from || !p || p.marks!==from.id || type==="失去" || exploding.has(p))
      return yield* applyDamage(...arguments);
    // Freeze the connected barrels before casualties change distances.
    const order=clockwise(p,living().filter(t=>t.marks===from.id&&!exploding.has(t)));
    const chain=new Set([p]);
    for(const t of chain)for(const q of order)if(dist(t,q)===1)chain.add(q);
    for(const t of chain)exploding.add(t);
    let landed=false;
    try {
      yield* applyDamage(from,p,n,type,ignoreArmor,source,echo,windHit,()=>{
        if(!landed)onImpact?.();
        landed=true;
      });
      if(!landed)return;
      for(const t of chain){
        if(t.marks!==from.id)continue;
        const barrelNo=++barrelCount;
        if(!t.dead)yield* applyDamage(from,t,1,"火药桶",false,"",false,false,()=>{t.marks=null},barrelNo);
        if(t.marks===from.id){
          t.marks=null;delete t.pendingBlast;
          yield event("blast",name(t)+" 的火药桶引爆",from,t,{barrelNo});
        }
        if(!from.dead)yield* myst(from,1);
      }
    }finally{for(const t of chain)exploding.delete(t)}
  }
  function* applyDamage(
    from,
    p,
    n,
    type = "",
    ignoreArmor = false,
    source = "",
    echo = false, windHit=false, onImpact=null, barrelNo=0,
  ) {
    if (!p || p.dead || p.returning || p.hp <= 0 || !n) return;
    const attack = type.includes(A),
      spell = type.includes("秘"),
      loss = type === "失去",
      fatigue = type === "消耗";
    if (from && from !== p) {
      if (p === boss) from.threat += 2;
      else if (p.threat > 1) from.threat -= 0.45;
      p.revenge[from.id]++;
    }
    if (from?.hero === 101 && (!from.ult || g.old13) && !loss && from !== p) {
      onImpact?.();
      from.stack += n;
      yield event("ability", "契约 +" + n, from, p, { layers: from.stack });
      return;
    }
    if (!loss) {
      if (
        (p.hero === 87 && p.wounded) ||
        (fatigue && p.hero === 110) ||
        (p.hero === 96 && type === "秘武")
      )
        return;
      if (!ignoreArmor && p.armor?.id === 38 && n > 1) {
        const reduced = n - 1;
        n = 1;
        yield event("armorGuard", name(p) + " 振奋盔甲 · 减伤 " + reduced, p, null, { reduced });
      }
      if(shields(p)){
        if(p.hero===104)p.harmed=true;
        let absorbed=Math.min(n,shields(p));
        n-=absorbed;
        const bow=Math.min(absorbed,p.bowShield||0);
        p.bowShield=(p.bowShield||0)-bow;
        const extra=Math.min(absorbed-bow,bonusShield(p));
        p.fixedShield=Math.max(0,(p.fixedShield||0)-(absorbed-bow-extra));
        onImpact?.();
        yield event("absorb",name(p)+(barrelNo?" 火药桶 · 护盾抵挡 ":" 护盾抵挡 ")+absorbed+" 点伤害",from,p,{num:absorbed,barrelNo});
        for(let i=0;i<extra;i++)yield* shieldOff(p);
        if(!n)return;
      }
    }
    if (p.vessel) {
      p.returning = true;
      yield event("ability", "君命结束，回归本体", p);
      return;
    }
    const healText=()=>!g.old47 && !g.attr && stock(p).some(x=>x===D||x===W) ? "回复 1 点生命并摸一张闪" : "回复 1 点生命";
    if (
      !g.old17 &&
      !loss &&
      n >= p.hp &&
      ready(p, 1) &&
      p.hp < healLimit(p) &&
      p.burn === null &&
      (yield* yes(p, "致命伤害前使用治疗？", n === p.hp ? 9 : -4, 5, "治疗", {
        spellPrompt: 1,
        source: p.id,
        threat: "致命伤害前 · "+healText(),
        healText:healText(),
      }))
    ) {
      p.spell = true;
      yield event("ability", name(p) + " 发动治疗", p, p, { spellId: 1, detail: healText() });
      yield* heal(p);
      if(!g.old47)yield* draw(p,1,"治疗",false,D);
    }
    if (type === "菇") p.mushroomTurn = g.turn;
    if (from && from !== p) g.stats[from.id].damage += Math.min(n, p.hp);
    const fracture=attack && from && wid(from)===122 && n<p.hp ? n : 0;
    if(fracture)p.fractures=(p.fractures||0)+fracture;
    const dealt=Math.min(n,p.hp);
    onImpact?.();
    p.hp = Math.max(0, p.hp - n);
    p.wounded = true;
    p.harmed = true;
    if (from && !p.hitBy.includes(from.id)) p.hitBy.push(from.id);
    const damageType =
      {
        杀: "杀",
        杀秘: "杀＋神秘牌",
        秘: "神秘牌",
        秘武: "武斗之约",
        技: "英雄技能",
        菇: "提莫的蘑菇",
        消耗: "消耗战",
        失去: "生命流失",
        点燃: "点燃",
      }[type] || type;
    const cause =
      source && source !== damageType ? source + " " + damageType : damageType;
    yield event(
      "hit",
      cause +
        " " +
        (from ? name(from) + " 对" : "") +
        name(p) +
        (loss ? "失去" : "造成") +
        " " +
        n +
        " 点" +
        (loss ? "生命" : "伤害") + (fracture ? " · 破碎血槽 ×"+fracture : ""),
      from,
      p,
      { barrelNo,num: n, cause, loss, requiem:source==="安魂曲", fracture, endDuel: type === "秘武" },
    );
    const fatal = !p.hp;
    if (fatal) yield* save(p, from);
    if (loss) return;
    if (!fatal && !p.dead) {
      if (p.hero === 101 && (!p.ult || g.old13)) {
        p.stack += n;
        yield event("ability", "契约 +" + n, p, p, { layers: p.stack });
      }
      if (p.hero === 89) {
        let q = yield* choose(
          p,
          "护盾屏障 · 选择一名英雄",
          targets(p, true),
          (x) => support(p,x,true),
          !!g.manualPassives,
        );
        if (q) {
          q.layersShield=bonusShield(q)+1;
          q.shield = p.id;
          yield event("ability", "护盾屏障", p, q, {shieldGain:1});
        }
      }
      if (
        p.hero === 102 &&
        from &&
        from !== p &&
        !from.dead &&
        (g.old54 || (yield* yes(p,"狂沙猛攻 · 反击"+name(from)+"？",score(p,from)))) &&
        (yield event("ability", "狂沙猛攻", p, from),
        !(yield* defend(from, p, D, "狂沙猛攻")))
      )
        yield* hurt(p, from, 1, "技", false, "狂沙猛攻");
      if (p.hero === 94 && attack) yield* draw(p, 1, "护卫");
    }
    if (from && !from.dead) {
      if (from.hero === 88 && (attack || spell)) {
        yield* draw(from, 1, "贪婪");
        yield* heal(from);
      }
      if (from.hero === 92 && attack && (!g.v581||from.fervorTurn!==g.turn)){from.fervorTurn=g.turn;yield* myst(from, 1, false, false, "热诚");}
      if (from.hero === 99 && attack && !from.untouch) {
        from.untouch = true;
        yield event("ability", "阿尔法突袭", from, from);
      }
      if (from.hero === 93 && echo && attack && n >= 2) from.repeat.push(p.id);
      if (attack && wid(from) === 61) yield* heal(from,dealt);
      if (attack && wid(from) === 59 && !p.dead)
        yield* dismantle(from, p, true);
      if (from.hero === 111 && spell) {
        let q = yield* choose(
          from,
          "光束 · 选择回复目标",
          targets(from, true).filter((t) => t.hp < healLimit(t)),
          (x) => support(from,x),
          !!g.manualPassives,
        );
        if (q) yield* heal(q, 1, from, "光束");
      }
      let bard = living().find((x) => x.hero === 100);
      if (
        bard &&
        (g.old12 || bard !== from) &&
        (attack || spell) &&
        (g.old17 || (attack && !(g.v581?from.lessHand:from.skipDraw)) || (spell && !(g.v581?from.lessMyst:from.skipPlay))) &&
        (g.old17 ||
          waiting(bard) ||
          (!ally(bard, from) && score(bard, from) > 0)) &&
        ((g.old17 && !g.manualPassives) ||
          (yield* yes(
            bard,
            "星体束缚 · 限制" +
              name(from) +
              "下次" +
              (attack && !(g.v581?from.lessHand:from.skipDraw) ? (g.v581?"手牌−1":"摸牌") : "") +
              (spell && !(g.v581?from.lessMyst:from.skipPlay) ? (g.v581?"神秘牌−1":"出牌") : "") +
              "？",
            score(bard, from),
          )))
      ) {
        from.bardSource = bard.id;
        if(g.v581){if(attack)from.lessHand=true;if(spell)from.lessMyst=true;}
        else if (attack) from.skipDraw = true;
        if (!g.v581&&spell) from.skipPlay = true;
        yield event("ability", "星体束缚", bard, from, { attack, spell });
      }
      // Only reconstruct removed effects while replaying historical decisions.
      if (g.old22 && attack && p.weapon && !p.weapon.broken && !p.dead) {
        const blades = from.m.filter((c) => c.id === 114);
        let c = blades[0];
        if (
          c &&
          (from.id !== g.active || from.spent < useLimit(from)) &&
          (!g.old19 && blades.length > 1
            ? (c = yield* ask(
                from,
                "请选择一张断刀斩",
                [
                  ...blades.map((b) =>
                    option("断刀斩 · " + b.color, b, score(from, p), {
                      card: b,
                    }),
                  ),
                  option("放弃", null),
                ],
                "respond",
                10,
                { bladeChoice: true, auto: blades.length },
              ))
            : yield* yes(
                from,
                "断刀斩 · 破坏" + name(p) + "的武器？",
                score(from, p),
              ))
        ) {
          yield* spend(from, c);
          yield event("card", "断刀斩", from, p, { card: c });
          yield* afterPayment(from);
          if ((yield* works(from, p, c)) && p.weapon) {
            p.weapon.broken = true;
            p.weapon.brokenBy = from.id;
            yield event(
              "break",
              name(p) + " · 武器损坏，无法主动使用杀，仍可响应",
              from,
              p,
            );
          }
        }
      }
    }
    if(windHit && from?.hero===120 && !from.ult && !from.dead && visible(from,p) && !p.dead &&
      (yield* yes(from,"狂风绝息斩 · 对"+name(p)+"追加 1 点伤害并回复护盾？",score(from,p)+2))){
      from.ult=true;
      const gain=!from.fixedShield;
      from.fixedShield=1;
      yield event("ability","狂风绝息斩"+(gain?" · 回复 1 点护盾":""),from,p,{skillName:"狂风绝息斩",shieldGain:+gain,restored:true,shieldTo:from.id});
      if(!(yield* evade(p,from,"狂风绝息斩")))yield* hurt(from,p,1,"技",false,"狂风绝息斩");
    }
    let senna = living().find((x) => x.hero === 111 && x !== p && x !== from);
    if (
      senna &&
      !g.attr &&
      stock(senna).length &&
      (!g.manualPassives || (yield* yes(senna, "黑雾吸取 · 摸一张手牌？")))
    )
      yield* draw(senna, 1, "黑雾吸取");
  }

  const hands = ["石头", "剪刀", "布"];
  function* judge(p, q, why) {
    let verdict, rerolls=0;
    do {
      const roll = (who) =>
        ask(
          who,
          why + " · 与" + name(who === p ? q : p) + "判定",
          hands.map((s, i) => option(s, i)),
          "rps",
          5,
          { opponent: (who === p ? q : p).id, why, secondRoll: who === q },
        );
      let a, b;
      if (q) {
        a = yield* roll(p);
        b = yield* roll(q);
      } else {
        a = pick([0, 1, 2]);
        b = pick([0, 1, 2]);
      }
      verdict = q
        ? a === b
          ? 0
          : (a + 1) % 3 === b
            ? 1
            : -1
        : a === b
          ? a
          : 3;
      yield event(
        "roll",
        (q ? name(p) + " " : "") +
          hands[a] +
          "  ·  " +
          (q ? name(q) + " " : "") +
          hands[b] +
          (q
            ? "   " + (!verdict ? "平局" : name(verdict > 0 ? p : q) + "胜")
            : ""),
        p,
        q,
        { left: a, right: b, verdict, why },
      );
      let v = living().find((x) => x.hero === 109 && showM(x).length);
      if (!v) break;
      // A tie is already a failed attack for one-sided checks.
      let advantage=0;
      if(g.v581&&!waiting(v)){
        if(!q)break;
        const stake=score(v,p)-score(v,q);
        const gamble=why.startsWith("傲慢赌徒");
        advantage=gamble?stake*verdict:(verdict===1?stake:-stake);
        if(advantage<=1||rerolls>=2||(rerolls&&advantage<9)||(!gamble&&p.hp>1&&q.hp>1&&showM(v).length===1&&v!==p&&v!==q))break;
      }
      let os = showM(v).map((c) =>
        option(
          M[c.id].n,
          c,
          g.v581&&!waiting(v)?Math.min(advantage,12)*.68-keepValue(v,c)*.82-rerolls*3-(showM(v).length===1?2:0):
          (q ? (verdict > 0 ? score(v, p) : score(v, q)) : score(v, p)) * 0.48 -
            value(c.id) * 0.6,
          { card: c },
        ),
      );
      os.push(option("不重判", null));
      let c = yield* ask(
        v,
        "先驱 · 消耗一张神秘牌重新判定？",
        os,
        "respond",
        10,
        { auto: os.length - 1 },
      );
      if (!c) break;
      rerolls++;yield* loseM(v, c, false, true);
      yield event("ability", "先驱 · 重新判定", v, p);
    } while (true);
    if(q && verdict && !why.startsWith("傲慢赌徒"))
      yield event("judgeWin","",verdict>0?p:q);
    return verdict;
  }
  const trick=c=>M[c.id].type==="奇策" || (g.old32 && c.id===26);
  function* works(p, q, c) {
    if (!q || q.dead) return false;
    if (((g.old21 || p !== q) && colorImmune(q, c))) {
      yield event("block", name(q) + " 免疫黑色神秘牌", q);
      return false;
    }
    if (
      q !== p &&
      (g.old17 || waiting(q) || !gift(c, q)) &&
      (yield* evade(q, p, M[c.id].n, (c.id===16 && !near(q,A) || c.id===36 && p.hero===94) ? 2 : 0))
    )
      return false;
    if (!trick(c)) return true;
    let blocked = false,
      who = p,
      good = g.old17 ? [26, 30, 34, 64].includes(c.id) : gift(c, q);
    for (let loops = 0; loops < 6; loops++) {
      let cast = null,askedWard=false;
      for (let x of route(q.id)) {
        let shield = x.m.find((z) => z.id === 48);
        if (x.dead || !shield || x === who) continue;
        let desir = score(x, q) * (good ? 1 : -1) * (blocked ? -1 : 1);
        if (
          !g.old17 &&
          !waiting(x) &&
          ((good !== blocked) === ally(x, q) || desir <= 1)
        )
          continue;
        askedWard=true;
        const wards=x.m.filter(z=>z.id===48);
        const selected=yield* ask(x,"法杖庇护 · "+(loops?"反制"+name(who)+"的法杖庇护"+([53,62].includes(c.id)?" → "+name(q):""):"抵消"+M[c.id].n+" → "+name(q)),
          [...(g.old27?[shield]:wards).map(card=>option("打出庇护",card,desir-1,{card})),option("放弃",null,0)],
          "respond",5,{ward:shield,threat:loops?48:c.id,recipient:q.id,auto:g.old27?1:wards.length});
        if(selected){
          cast=x;
          yield* spend(x,selected);
          yield event("card", name(x) + " 打出法杖庇护"+(loops?" 反制"+name(who)+"的法杖庇护":""), x, q, {
            counterWard:loops?who.id:null,
            card: selected,
            wardRoot:c.id,
            wardProtect:good===blocked,
            wardAlly:loops===0 && x!==q && [26,34,53,62].includes(c.id),
            reply: true,
          });
          yield* afterPayment(x);
          break;
        }
      }
      if (!cast) {
        if(!g.old27&&!askedWard)yield event("wardWait","",p,null,{recipient:q.id});
        break;
      }
      who = cast;
      blocked = !blocked;
    }
    return !blocked;
  }
  function* evade(q, p, what, danger=0) {
    if (
      q !== p &&
      q.id !== g.active &&
      ready(q, 2) &&
      (yield* yes(
        q,
        "闪现 · 抵消" + name(p) + "的" + what + "？",
        !g.old22 && what===A && p.hero===93 && p.shots===2 ? 20 :
        !g.old22 && what===A && p.hero===93 && p.shots===1 && danger<q.hp+shields(q) ? -6 :
        !g.old22 && danger>=2 ? 12 :
        !g.old22 && what===A && p.hero===93 && p.shots===1 && q.hp>1 ? -3 :
        q.hp <= 1 || (!near(q, D) && score(q, p) > 1) ? 3 : -1,
        5,
        "闪现",
        { spellPrompt: 2, source: p.id, threat: what },
      ))
    ) {
      q.spell = true;
      yield event("block", name(q) + (g.v581?" 发动闪现":" 闪现躲开"), q, null, { spellId: 2 });
      if(g.v581&&!p.dead&&ready(p,2)&&(yield* yes(p,"闪现 · 反制"+name(q)+"的闪现？",score(p,q)>0&&(danger>=2||q.hp<=1||!q.hand.length)?9:-2,5,"闪现",{spellPrompt:2,source:q.id,threat:"闪现"}))){
        p.spell=true;
        yield event("block",name(p)+" 反制闪现",p,q,{spellId:2});
        return false;
      }
      return true;
    }
    return false;
  }
  // Snapshot the number when a kill is played, before nested responses can change it.
  function countStrike(p){
    const number=p.cycle+1;
    p.cycle=number%4;
    p.lastStrike=number;
    return number;
  }
  function* fourth(p) {
    p.encore++;
    if(!targets(p).length) return;
    yield event("curtainCall",name(p)+" 第四枪 · 谢幕发动",p,null,{encore:p.encore});
    const q = yield* choose(
      p,
      "谢幕 · 造成 " + p.encore + " 点伤害",
      targets(p),
      (x) => score(p, x) + 1,
      !!g.manualPassives, p.encore,
    );
    if (q) yield event("ability", "谢幕", p, q);
    if (q && !(yield* evade(q, p, "谢幕",p.encore)))
      yield* hurt(p, q, p.encore, "技", false, "谢幕");
  }
  function* respondBonus(p, k, played = false) {
    if(played && k===D && p.hero===120 && !p.dead){
      p.dodges=(p.dodges+1)%3;
      if(!p.dodges){
        yield* restoreShield(p,"浪客之道");
      }
    }
    if (played && !g.old16 && k === D && p.hero === 88 && !p.ult && !p.dead) {
      const list = targets(p);
      if (list.length) {
        const target = yield* choose(
          p,
          "死亡莲华 · 选择另一名英雄，双方各受 1 点伤害",
          list,
          (x) => g.ranked&&!g.old56 ? (p.hp+shields(p)>1&&score(p,x)>0 ? score(p,x)+(x.hp+shields(x)===1&&!ready(x,2)?12:0)-(p.hp===2?5:0):-20) : (p.hp > 1 ? score(p, x) : -20),
          true,
        );
        if (target) yield* skill(p, 1, [target], true);
      }
    }

    if (k === D && [95, 109].includes(p.hero)) {
      if(p.hero===95&&!g.old54&&(!targets(p).length || !(yield* yes(p,"招架 · 令一名目标打出闪？",Math.max(...targets(p).map(x=>score(p,x)))))))return;
      let q = yield* choose(
        p,
        p.hero === 95 ? "招架 · 令目标打出闪" : "风暴 · 选择判定目标",
        targets(p),
        (x) => score(p, x),
        !!g.manualPassives,
      );
      if (q) yield event("ability", p.hero === 95 ? "招架" : "风暴", p, q);
      if (q && !(yield* evade(q, p, "反击"))) {
        if (
          p.hero === 95
            ? !(yield* defend(q, p, D, "招架"))
            : (yield* judge(p, q, "风暴")) === 1
        )
          yield* hurt(p, q, 1, "技", false, p.hero === 95 ? "招架" : "风暴");
      }
    }
  }
  function* defend(p, q, k, why, armor = true, replyCard = null, incoming=0) {
    if (p.dead) return false;
    if (
      k === D &&
      armor &&
      p.armor?.id === 8 &&
      q !== p &&
      !q.dead &&
      (yield* yes(p, "兰顿之兆 · 与" + name(q) + "判定？"))
    ) {
      if ((yield* judge(p, q, "兰顿之兆")) === 1) {
        yield event("block",name(p)+" 兰顿之兆 · 打出闪",p,q,{hand:D,why,replyCard,virtual:true});
        yield* respondBonus(p,D,true);
        return true;
      }
    }
    // The same presentation window runs whether or not a bot has a matching card.
    if (p !== me)
      yield {
        kind: "fx",
        fx: "request",
        who: p.id,
        target: q.id,
        requested: k,
        why,
        text: "",
      };
    let o = [];
    const saveDodge=k===D && why==="抵挡杀" && q.hero===93 && q.shots===1 && q.hand.length+q.m.length>0 &&
      p.hp+shields(p)>2 && !ready(p,2) && ![95,88,120,109,99].includes(p.hero) &&
      count(p.hand,D)+count(p.hand,W)===1 && p.marks==null && p.burn==null && !p.stasis && incoming===1 && p.hero!==89 && p.hero!==101;
    if (near(p, k))
      o.push(
        option("打出" + k, p.hand.includes(k) ? k : W, saveDodge?-6:8, {
          hand: p.hand.includes(k) ? k : W,
        }),
      );
    if (p.id !== g.active || p.spent < useLimit(p))
      showM(p).filter(c=>p.hero===95 || (k===A && weaponSlash(p,c))).forEach((c) =>
        o.push(
          option(M[c.id].n + "作" + k, c, 5 - (p.hero===95?keepValue(p,c):value(c.id)) * 0.3, { card: c }),
        ),
      );
    if (o.length || (!g.old11 && (k===D || k===A))) {
      const available=count(p.hand,D)+count(p.hand,W)+(p.hero===95?Math.min(showM(p).length,p.id===g.active?Math.max(0,useLimit(p)-p.spent):Infinity):0);
      const short=k===D && why==="抵挡杀 1/2" && available<2 && !(armor && p.armor?.id===8);
      o.push(option("放弃响应", null,short?12:0));
      let r = yield* ask(
        p,
        name(q) + " " + why + " 请打出一张" + k,
        o,
        "respond",
        10,
        {
          requested: k,
          source: q.id,
          why,
          auto: o.length - 1,
        },
      );
      if (r) {
        if(p.id===g.active)p.usedCard=true;
        if (typeof r === "string") yield* loseHand(p, [r]);
        else {
          yield* spend(p, r);
          if(p.hero===95)yield event("ability", "果决", p);
        }
        const strikeNo=k===A && p.hero===96 ? countStrike(p) : undefined;
        yield event(
          k === D ? "block" : "counter",
          name(p) + " 打出" + k,
          p,
          q,
          {
            hand: k, strikeNo,card:typeof r==="string"?null:r,overlay:typeof r==="string"?null:k,
            why, replyCard,
            spirit: p.spirit,
            as: typeof r === "string" ? "" : M[r.id].n,
          },
        );
        yield* afterPayment(p);
        if(strikeNo===4)yield* fourth(p);
        yield* respondBonus(p, k, true);
        return true;
      }
    }
    yield event("pass", name(p) + " 未打出" + k, p, q, { requested: k, why });
    if (k === D) {
      for (let t of route(p.id)) {
        let c = t.m.find((c) => c.id === 13);
        if (
          !c ||
          t === p ||
          t.dead ||
          (g.active === t.id && t.spent >= useLimit(t))
        )
          continue;
        if (
          yield* yes(
            t,
            "勇盾守护 · 替" + name(p) + "打出闪？",
            -score(t, p) - 1,
          )
        ) {
          yield* spend(t, c);
          yield event("block", name(t) + " 替" + name(p) + "抵挡", t, p, {
            card: c,
          });
          yield* afterPayment(t);
          return true;
        }
      }
    }
    return false;
  }
  function* slash(
    p,
    q,
    free = false,
    extra = false,
    bonus = 0,
    forceSpell = false,
    origin = "",
    selected = null,
    fromSecret = false,
    hired = false,
  ) {
    if (!q || q.dead || p.dead) return;
    const firstInTurn=p.id===g.active && !p.firstSlashUsed;
    if(p.id===g.active)p.firstSlashUsed=true;
    const stride=firstInTurn && wid(p)===123;
    const strikeNo=[96,99].includes(p.hero)?countStrike(p):undefined;
    const four = strikeNo===4,
      song = four && p.hero === 96;
    if (!free && !song) p.shots++;
    p.usedCard = true;
    p.acted = true;
    let plus = p.power,
      twin = p.twin;
    p.power = 0;
    p.twin = false;
    p.fireNext = false;
    const second = p.hero === 93 && !free && p.shots === 2;
    let amount =
      dmg(p) + Number(p.hero===120 && !!p.ult) + (p.shield != null ? 1 : 0) + plus + bonus + +four + +second;
    let type = A + (plus || twin || forceSpell ? "秘" : "");
    let list = selected || [q];
    if (!selected && wid(p) === 15) {
      let q2 = yield* choose(
        p,
        "卢安娜的飓风 · 追加目标",
        targets(p).filter((x) => x !== q && canKill(p, x)),
        (t) => score(p, t),
        true,
      );
      if (q2) list.push(q2);
    }
    const emptyTargets=new Set(list.filter(t=>wid(p)===44 && !t.hand.length));
    const preview=t=>t.armor?.id===38 && wid(p)!==24 && !(p.hero===120&&p.ult)
      ? 1 : amount+Number(emptyTargets.has(t));
    yield event(
      "slash",
      name(p) + " 对" + list.map(name).join("、") + "使用杀",
      p,
      q,
      {
        card:typeof fromSecret==="object"?fromSecret:null,overlay:typeof fromSecret==="object"?A:null,
        damagePreview:list.map(t=>({id:t.id,n:preview(t)})),
        recipients: list.map((t) => t.id),
        fromSecret, hired, strikeNo:strikeNo??p.shots,
        windSlash:origin==="斩钢闪",
        converted: !!origin && !["低语","斩钢闪"].includes(origin),
        four,
        spirit: p.spirit,
        virtual: p.hero === 96 && p.virtual && origin === "低语",
      },
    );
    yield* afterPayment(p);
    for (let t of clockwise(p, list)) {
      if (t.dead || p.dead) continue;
      const danger=amount + +(emptyTargets.has(t));
      let evaded=stride && (yield* evade(t,p,"挺进破坏者 · 杀（判定前）",danger));
      const locked=stride && !evaded && (yield* judge(p,t,M[123].n))===1;
      if(locked)yield event("ability","挺进破坏者 · 此杀不可响应",p,t,{locked:true});
      if (t.hero === 94 && g.pile.length) {
        const before = new Set(t.m);
        yield event(
          "ability",
          name(t) + " 触发护卫，成为杀的目标，摸一张神秘牌",
          t,
          null,
          { skillName: "护卫", guardDraw: true, qty: 1 },
        );
        yield* myst(t, 1, false, false, "护卫");
        let c = t.m.find((x) => !before.has(x));
        if (
          !locked && c &&
          ["武器", "防具"].includes(M[c.id].type) &&
          (g.old13
            ? !g.manualPassives ||
              (yield* yes(t, "护卫 · 立即装备" + M[c.id].n + "？"))
            : yield* ask(
                t,
                "护卫 摸到" + M[c.id].n,
                [
                  option(
                    "立即装备",
                    true,
                    t[M[c.id].atk ? "weapon" : "armor"]?.id === c.id ? -1 : 3,
                  ),
                  option("留在手里", false),
                ],
                "respond",
                10,
                { auto: 1, guardGear: c },
              ))
        ) {
          yield* loseM(t, c);
          g.stats[t.id].secret++;
          yield* equip(t, c,true);
        }
      }
      if (t.dead) continue;
      if(!stride)evaded=yield* evade(t,p,A,danger);
      const need = twin || (four && p.hero === 99) ? 2 : 1;
      let success = evaded;
      if (!evaded && !locked)
        for (let j = 0; j < need; j++) {
          success = yield* defend(
            t,
            p,
            D,
            need === 2 ? "抵挡杀 " + (j + 1) + "/2" : "抵挡杀",
            wid(p) !== 24 && !(p.hero===120&&p.ult), null, danger,
          );
          if (!success || t.dead || p.dead) break;
        }
      if (t.dead) continue;
      const emptyBonus = emptyTargets.has(t);
      let a = amount + +emptyBonus;
      let force = false;
      if (success) {
        if (wid(p) === 12 && !p.sickle) {
          p.sickle = true;
          yield* draw(p, 1, "夺萃之镰");
        }
        if (
          !evaded &&
          wid(p) === 52 &&
          p.hand.length >= 2 &&
          (yield* yes(p, "狱炎噬魂之刃 · 强制命中？", t.hp <= a ? 7 : 1))
        ) {
          yield* loseHand(p, yield* cards(p, 2, "弃置两张手牌"), true);
          force = true;
        }
        if (twin) yield* hurt(p, p, a, "秘", false, "先锋后随");
        if (
          !evaded &&
          !extra &&
          wid(p) === 74 &&
          near(p, A) &&
          !p.dead &&
          canKill(p, t) &&
          (yield* yes(
            p,
            "青龙之矛 · 追加一次杀？",
            g.level === 2 &&
              p.hp <= 2 &&
              p.hand.length === 1 &&
              t.hand.length > 0
              ? -4
              : 1,
          ))
        ) {
          yield* loseHand(p, [p.hand.includes(A) ? A : W]);
          yield* slash(p, t, true, true);
        }
      }
      if (!success || force)
        yield* hurt(
          p,
          t,
          a,
          type,
          wid(p) === 24 || (p.hero===120&&p.ult),
          [
            origin==="斩钢闪" ? origin : origin && origin !== "低语" ? origin + "转化" : "",
            wid(p) && M[wid(p)].atk > 1
              ? M[wid(p)].n + " 基础" + M[wid(p)].atk
              : "",
            wid(p) && forged(p.weapon,"攻") ? "锻造 +"+forged(p.weapon,"攻") : "",
            emptyBonus ? M[44].n + " +1" : "",
            second ? "第二刀 +1" : "",
            plus ? "腐败药水 +" + plus : "",
            twin ? "先锋后随" : "",
            p.boost ? "永久强化 +" + p.boost : "",
            p.shield != null ? "护盾 +1" : "",
            four ? "第四击" : "",
          ]
            .filter(Boolean)
            .join("＋"),
          second && p.spirit, origin==="斩钢闪",
        );
    }
    if (song && !p.dead) yield* fourth(p);
  }
  function* dismantle(p, q, skip = false) {
    const opts = [];
    q.hand.forEach((h, i) =>
      opts.push(
        option(
          knowsHand(p, q) ? h : "手牌 " + (i + 1),
          { handIndex: i },
          (knowsHand(p,q) && (h===D||h===W) && near(p,A))?9:q.hand.length===1 && near(p,A)?8:3,
          knowsHand(p, q) ? { hand: h } : { back: "steel" },
        ),
      ),
    );
    showM(q).forEach((c, i) =>
      opts.push(
        option(
          sees(p, q) ? M[c.id].n : "神秘牌 " + (i + 1),
          { secret: c },
          4,
          sees(p, q) ? { card: c } : { back: "secret" },
        ),
      ),
    );
    if (q.weapon)
      opts.push(option(M[q.weapon.id].n, "weapon", wid(q)===25&&!q.weapon.faded || q.weapon.forge?12:6, { card: q.weapon }));
    if (q.armor)
      opts.push(option(M[q.armor.id].n, "armor", 7, { card: q.armor }));
    if (!opts.length) return;
    if (skip) opts.push(option("放弃", null));
    let k = yield* ask(p, "选择弃置" + name(q) + "的一张牌", opts);
    if (k?.handIndex != null) {
      yield* revealDrop(q, q.hand.splice(k.handIndex, 1));
      if(!q.hand.length)yield* replenish(q,"hand");
    } else if (k?.secret) yield* loseM(q, k.secret, true);
    else if (k) yield* strip(q, k);
  }
  function* steal(p, q, all = false) {
    let a = [...q.hand];
    if (!a.length) return;
    if (!all) a = yield* cards(q, 1, "讨金少女 · 交给" + name(p) + "一张手牌");
    if (!g.old21) {
      const accepted=[], gain=[], faces=[];
      for (const card of a) {
        const bank=stock({...p,hand:p.hand.concat(gain)});
        if(!bank.length) break;
        if(card!==W && !p.wild && !bank.includes(card)) continue;
        let face=card;
        if(card===W){
          const opts=p.wild&&!p.noD?[A,D]:bank;
          face=(yield* cards(p,1,"选择获得的手牌",opts))[0];
        }
        if(p.noD && face===D)continue;
        accepted.push(card);
        faces.push(face);
        gain.push((g.attr && card===W && !p.noD)|| (p.wild&&!p.noD)?W:face);
      }
      if(all && accepted.length<a.length && !g.old58)yield event("pass",name(p)+" 手牌已达对应上限，"+(a.length-accepted.length)+" 张留在"+name(q)+"手中",p,q);
      if(!accepted.length)return;
      yield* loseHand(q,accepted,false,true);
      yield event("draw",name(p)+" 从"+name(q)+"获得 "+faces.join("、"),q,p,
        {qty:gain.length,ordinary:true,transfer:true,faces});
      p.hand.push(...gain);
      yield* afterPayment(q);
      return;
    }
    if (!g.old17) {
      const available = stock(p),
        num = Math.min(a.length, available.length);
      if (!num) return;
      const wild = p.wild && !p.noD;
      const options = wild
        ? Array.from({ length: num * 2 }, (_, i) => (i < num ? A : D))
        : available;
      const chosen = yield* cards(p, num, "选择获得的手牌", options);
      const take = a.slice(0, num);
      yield* loseHand(q, take, false, true);
      yield event(
        "draw",
        name(p) + " 从" + name(q) + "获得 " + chosen.join("、"),
        q,
        p,
        { qty: num, ordinary: true, transfer: true, faces: chosen },
      );
      yield* afterPayment(q);
      p.hand.push(
        ...chosen.map((v, i) =>
          wild || (g.attr && take[i] === W && !p.noD) ? W : v,
        ),
      );
      return;
    }
    let accepted = [],
      gain = [];
    for (let k of a) {
      if (p.hand.length + gain.length + (p.shadow ? 1 : 0) >= 6) break;
      let to = g.attr ? k : p.wild ? (p.noD ? A : W) : k;
      if (
        to !== W &&
        !p.wild &&
        (count([...p.hand, ...gain, p.shadow], to) >= 3 || (p.noD && to === D))
      )
        continue;
      if (!g.attr && to === W) {
        let avail = stock({ ...p, hand: p.hand.concat(gain) });
        if (!avail.length) continue;
        to = (yield* cards(p, 1, "选择获得的手牌", avail))[0];
      }
      accepted.push(k);
      gain.push(to);
    }
    yield* loseHand(q, accepted, false, true);
    if (!gain.length) return;
    yield event(
      "draw",
      name(p) +
        " 从" +
        name(q) +
        "获得 " +
        gain.length +
        " 张手牌 · " +
        gain.join("、"),
      q,
      p,
      { qty: gain.length, ordinary: true, transfer: true, faces: [...gain] },
    );
    p.hand.push(...gain);
  }
  function* pickM(p, arr, title) {
    return yield* ask(
      p,
      title,
      arr.map((c) => option(M[c.id].n, c, (p.hero===103 && /^(枪火谈判|橘子疗法)/.test(title)?-1:1)*keepValue(p,c), { card: c })),
      "secrets",
    );
  }
  function* buy(p, n) {
    let pay = yield* cards(p, n, "购买 " + n + " 张 · 选择支付的手牌");
    p.buys++;
    p.acted = true;
    yield* loseHand(p, pay);
    yield event("coin", name(p) + " 支付 " + n + " 金币", p, null, { qty: n });
    yield* afterPayment(p);
    if (p.hero === 94 && g.pile.length > n) {
      yield event("ability", "皇权", p, null, { royalPick: true });
      let a = g.pile.slice(0, n + 1);
      let chosen = yield* select(
        p,
        "皇权 · 选取 " + n + " 张",
        a.map((c) => option(M[c.id].n, c, keepValue(p,c), { card: c })),
        n,
        n,
        "secretsMulti",
        { royalPick: true },
      );
      yield event("deal", name(p) + " 购买 " + n + " 张神秘牌", p, null, {
        qty: n,
      });
      for (let c of chosen) remove(g.pile, c);
      empty();
      let gained = 0;
      for (let c of chosen)
        if (yield* receive(p, c, false, "皇权购买")) gained++;
      yield event(
        "draw",
        name(p) + " 购买 " + n + " 张 · 获得 " + gained + " 张神秘牌",
        p,
        null,
        { qty: gained, purchase: n },
      );
    } else {
      yield event("deal", name(p) + " 购买 " + n + " 张神秘牌", p, null, {
        qty: n,
      });
      yield* myst(p, n, true);
    }
    if (p.hero === 98 && g.pile.length > 10 && !p.dead) {
      const slots=g.old48?10:Math.min(10,g.pile.length-10);
      let a = p.m.filter((c) => c.id === 97).slice(0, Math.min(n,slots));
      if (!a.length) return;
      let positions = yield* select(
        p,
        "种蘑菇 · 选择最终位置，至多 " + a.length + " 个",
        range(slots).map((i) =>
          option("第 " + (i + 1) + " 张", i, (i < 6 && i%2===0 ? 4 : 1) * (1+rand()*.4)),
        ),
        0,
        a.length,
      );
      positions.sort((a, b) => a - b);
      for (let i of positions) {
        let c = a.shift();
        remove(p.m, c);
        g.pile.splice(i, 0, c);
      }
      if (positions.length)
        yield event(
          "plant",
          name(p) + " 埋入 " + positions.length + " 张蘑菇",
          p,
          null,
          { qty: positions.length },
        );
    }
  }
  const hireTargets=(owner,blade)=>targets(blade).filter(x=>x!==owner && canKill(blade,x) && dist(blade,x)<=reach(blade));
  function* wind(p){
    while(p.hero===120 && p.windDue>0 && !p.dead && !p.returning && !result(ps)){
      const list=targets(p).filter(t=>canKill(p,t,true));
      if(!list.length){p.windDue=0;break}
      const t=yield* choose(p,"斩钢闪 · 选择虚拟杀目标",list,x=>g.ranked&&!g.old56?(score(p,x)>0?score(p,x)+(!x.hand.length&&!ready(x,2)?7:0)+(x.hp+shields(x)<=2?3:0):-10):score(p,x)+1,true);
      p.windDue--;
      if(t)yield* slash(p,t,true,false,0,false,"斩钢闪");
    }
  }
  function* cast(p, c, qs, copy = false) {
    const pin = [16, 53, 62].includes(c.id);
    yield* resolveCast(p, c, qs, copy, pin);
    if (pin || trick(c)) yield event("resolved", "", p, null, { resolved: c.id });
  }
  function* resolveCast(p, c, qs, copy, pin) {
    const id = c.id,
      d = M[id],
      q = qs[0] || p;
    let victims=null;
    if(id===72 && !g.old21) {
      const valid=hireTargets(p,q);
      victims=copy ? (p.last.victims||[]).map(i=>ps[i]).filter(x=>valid.includes(x))
        : yield* multiple(p,"强征 · "+name(q)+" 出杀，选择目标",valid,1,Math.min(valid.length,wid(q)===15?2:1));
      if(!victims.length)return;
    }
    if (!copy) yield* spend(p, c);
    else {
      g.stats[p.id].secret++;
      p.spent++;
      p.played++;
      p.acted = p.usedCard = true;
    }
    p.fireNext = false;
    p.last = { c: { ...c }, targets: qs.map((x) => x.id), victims:victims?.map(x=>x.id) };
    yield event(
      "card",
      name(p) +
        " 使用" +
        d.n +
        (qs.length ? " → " + qs.map(name).join("、") : ""),
      p,
      q,
      {
        card: c,
        converting:id===32 && q!==p, pin, hireTargets:p.last.victims,
        recipients: (id === 26
          ? route(p.id).filter((x) => visible(p, x) && x !== p)
          : qs
        ).map((x) => x.id),
      },
    );
    yield* afterPayment(p);
    if (p.hero === 90 && ["行动", "奇策"].includes(d.type))
      yield* draw(p, 1, "艾欧尼亚热诚", false, null, d.type);
    if (d.atk || d.type === "防具") {
      yield* equip(p, c);
      return;
    }
    if (id === 26) {
      const line = route(p.id).filter((x) => visible(p, x)),
        pool = g.pile.slice(0, Math.min(living().length, g.pile.length));
      for (let x of line)
        if (pool.length && (yield* works(p, x, c))) {
          let chosen = yield* pickM(x, pool, "宝藏发掘 · 选择一张神秘牌");
          remove(pool, chosen);
          remove(g.pile, chosen);
          empty();
          yield event("refill", name(x) + " 通过宝藏发掘选取一张神秘牌", x, null, {
              treasure:true,
              qty: 1,
              pool: true,
            });
          yield* receive(x, chosen, false, "宝藏发掘");
          for (let card of [...pool])
            if (!g.pile.includes(card)) remove(pool, card);
        }
      empty();
      return;
    }
    if (id === 34) {
      for (const t of clockwise(p, qs))
        if (t !== p && !t.dead && (yield* works(p, t, c))) {
          p.delays.push(t.id);
          yield* heal(t, 1, p);
        }
      return;
    }
    if ([53, 62].includes(id)) {
      for (let t of clockwise(p, qs))
        if (
          !t.dead &&
          (yield* works(p, t, c)) &&
          !(yield* defend(t, p, id === 53 ? A : D, d.n, true, c))
        )
          yield* hurt(p, t, 1, "秘", false, d.n);
      return;
    }
    if (id === 32 && !g.old17) {
      yield* hurt(null, p, 1, "失去", true, d.n);
      if (!p.dead && !p.returning) {
        if (q === p) { p.boost++; if(!g.old32)yield event("equip",name(p)+" 伤害与攻击距离 +1",p,null,{enhance:"双"}); }
        else yield* slash(p, q, true, false, 0, false, d.n,null,c);
      }
      return;
    }
    // The attack mode uses the normal Slash response window exactly once.
    if (id === 32 && q !== p && !g.oldBlade) {
      yield* slash(p, q, true, false, 0, false, d.n,null,c);
      return;
    }
    if (q.dead || !(yield* works(p, q, c))) return;
    switch (id) {
      case 4: {
        let a = 0,
          b = 0;
        for(let round=1;round<=3;round++){
          let r = yield* judge(p, q, "傲慢赌徒 " + a + " ∶ " + b+" · 第"+round+"局");
          if (r > 0) a++;
          if (r < 0) b++;
        }
        if(a!==b){
          yield event("judgeWin","",a>b?p:q);
          yield* steal(a>b?p:q,a>b?q:p,true);
        }else yield event("pass","傲慢赌徒 · 平局，双方保留手牌",p,q);
        break;
      }
      case 6:
        p.twin = true;
        break;
      case 10:
        yield* steal(p, q);
        break;
      case 16: {
        let a = q,
          b = p,
          k = 2;
        while (!a.dead && !b.dead) {
          if (!(yield* defend(a, b, A, "武斗之约", true, c))) {
            yield* hurt(g.old17 ? b : p, a, k, "秘武");
            break;
          }
          k = 1;
          [a, b] = [b, a];
        }
        break;
      }
      case 18:
        yield* heal(g.old19 ? q : p, 1, p,"",true);
        break;
      case 21:
        p.power++;
        break;
      case 28: {
        if (!g.pile.length) break;
        let t = yield* pickM(
          p,
          g.pile.slice(0, 3),
          "密钥 · 选择一张，其余原序放回",
        );
        remove(g.pile, t);
        empty();
        if (p !== me)
          yield event("refill", name(p) + " 选取一张神秘牌", p, null, {
            qty: 1,
          });
        yield* receive(p, t, false, "密钥");
        break;
      }
      case 30:
        if (
          yield* ask(p, d.n, [
            option("摸两张神秘牌", 1, p.spent < useLimit(p) ? 3 : 2),
            option("摸两张手牌", 0, p.hand.length < 2 ? 4 : 1),
          ])
        )
          yield* myst(p, 2);
        else yield* draw(p, 2);
        break;
      case 32:
        // Only the permanent boost costs HP. Old recordings also paid HP to attack.
        yield* hurt(p, p, 1, "秘", false, d.n);
        if (!p.dead && !p.returning) {
          if (q === p) p.boost++;
          else yield* slash(p, q, true, false, 0, true);
        }
        break;

      case 36:
        yield* hurt(p, q, p.hero === 94 ? 2 : 1, "秘", false, d.n);
        break;
      case 40:
        q.bowShield=0;
        q.fixedShield=0;
        yield* strip(q,"armor");
        while(bonusShield(q))yield* shieldOff(q);
        break;
      case 42:
        p.noD = true;
        {
          const discarded = p.wild ? [] : p.hand.filter((k) => k !== A);
          p.hand = p.wild ? p.hand.map(() => A) : p.hand.filter((k) => k === A);
          yield* revealDrop(p, discarded);
        }
        yield* draw(p, 6, "无守死士", false, A);
        break;
      case 45:
        p.more++;
        if (!g.old17) {
          yield event("mana", name(p) + " 神秘牌使用上限 +1", p);
          yield* myst(p, 1, false, false, "法力药水");
        }
        yield* draw(p, 1, "法力药水");
        break;
      case 55:
        yield* dismantle(p, q);
        break;
      case 64:
        yield* heal(p, 5);
        p.debt = p.turns + 1;
        break;
      case 68:
        if (g.old22 && p.weapon?.broken) {
          p.weapon.broken = false;
          yield event("equip", name(p) + " 修复了" + M[p.weapon.id].n, p);
        } else if (p.weapon && (!g.old32 || !p.weapon.forge)) {
          const stat = yield* ask(p, "锻造 · " + M[p.weapon.id].n, [
            option("伤害 +1", "攻", 3),
            option("攻击距离 +1", "距", !waiting(p) && near(p,A) &&
              !targets(p).some(t=>score(p,t)>0 && canKill(p,t)) &&
              targets(p).some(t=>score(p,t)>0 && canKill(p,t,true) && dist(p,t)===reach(p)+1)?7:1),
          ]);
          p.weapon.forge=(p.weapon.forge||"")+stat;
          yield event(
            "equip",
            name(p) +
              " 强化了" +
              M[p.weapon.id].n +
              " · " +
              (stat === "攻" ? "伤害" : "距离") +
              " +1",
            p,null,{enhance:stat},
          );
        }
        break;
      case 72: {
        let t = victims?.[0] || (yield* choose(
          p,
          "强征 · 指定被攻击者",
          targets(q).filter((x) => canKill(q, x) && x !== p),
        ));
        if (
          t &&
          near(q, A) &&
          !q.weapon?.broken &&
          (yield* yes(
            q,
            "对" + (victims||[t]).map(name).join("、") + "使用杀，否则交出武器",
            (victims||[t]).reduce((v,x)=>v+score(q,x),1),
          ))
        ) {
          yield* loseHand(q, [q.hand.includes(A) ? A : W]);
          yield* slash(q,t,true,false,0,false,"",victims,false,!!victims);
        } else if (q.weapon) {
          yield event("pass", name(q) + " 未使用杀，交出武器", q, p, {
            requested: A,
            why: "强征",
          });
          const blade = q.weapon;
          q.weapon = null;
          const wearable = !H[p.hero]?.cannotEquipWeapon && !g.manualPassives;
          const before=[dmg(p),reach(p)];
          if (wearable) yield* strip(p, "weapon");
          yield event(
            "draw",
            name(q) + " → " + name(p) + " · " + M[blade.id].n,
            q,
            p,
            {
              transfer: true,
              loot: [{ ...blade }],
              qty: 1,
              weaponMove: true,
              wearable,
            },
          );
          if (wearable) yield* equip(p, blade,true,before);
          else p.m.push(blade);
        }
        break;
      }
      case 75: {
        let a = showM(q);
        if (!a.length) break;
        let t = yield* ask(
          p,
          "搜查令 · 选择一张牌",
          a.map((c, i) =>
            option(
              sees(p, q) ? M[c.id].n : "第 " + (i + 1) + " 张",
              c,
              0,
              sees(p, q) ? { card: c } : { back: "secret" },
            ),
          ),
        );
        let guess = yield* ask(
          p,
          "猜测这张牌的颜色",
          ["黑", "红", "混"].map((col) =>
            option(
              col,
              col,
              sees(p, q) && col === t.color
                ? 9
                : 0,
            ),
          ),
        );
        if (!g.old17) {
          const success = guess === t.color;
          const index = q.m.indexOf(t);
          q.m.splice(index, 1);
          yield event(
            "inspect",
            name(p) +
              " 猜" +
              guess +
              " · " +
              M[t.id].n +
              (success ? " 猜中并获得" : " 猜错，归还"),
            q,
            p,
            { inspection: t, success, guess },
          );
          if (success) {
            p.m.push(t);
            if(!q.m.length)yield* replenish(q,"secret");
          } else {q.m.splice(index,0,t);if(!g.old27)yield* draw(p,1,"搜查令");}
          break;
        }
        yield event("card", guess === t.color ? "猜中了！" : "猜错了", p, q, {
          card: t,
          cardOwner: q.id,
        });
        if (guess === t.color) {
          yield* loseM(q, t);
          yield event(
            "draw",
            name(q) + " → " + name(p) + " · " + M[t.id].n,
            q,
            p,
            { transfer: true, loot: [{ ...t }], qty: 1 },
          );
          p.m.push(t);
        }
        break;
      }
      case 112: {
        let r = yield* judge(p, null, "抽奖机器人");
        if (r === 0 || r === 1) yield* myst(p, r === 0 ? 4 : 2);
        if (r) yield* draw(p, r === 3 ? 1 : r === 1 ? 2 : 4, "抽奖机器人");
      }
    }
  }

  const at = (p, k) => p.m.filter((c) => c.id === k);
  // Re-evaluate after each response. Only count enemy faces revealed to this seat.
  function planTurn(p,opts){
    const hits=opts.filter(o=>["slash","asKill","virtual"].includes(o.action));
    const live=hits.flatMap(o=>o.targets||[]).filter(t=>score(p,ps[t.target])>0);
    const attacksReady=near(p,A) && (attacks(p)>0 || p.hero===92);
    const dodgeCount=q=>knowsHand(p,q)?count(q.hand,D)+count(q.hand,W):q.hand.length;
    const open=q=>dodgeCount(q) < (p.twin || (p.hero===99&&p.cycle===3)?2:1)
      && !ready(q,2) && q.armor?.id!==8 && !(q.hero===95 && q.m.length);
    const finisher=live.some(t=>{
      const q=ps[t.target];
      return open(q) && q.hp+shields(q)<=dmg(p)+p.power+Number(p.hero===93&&p.shots===1);
    });
    const reserve=Math.min(p.hand.length,p.role===G&&boss.hp<=1?rescueCost(boss,p):p.hp<=2?rescueCost(p):
      p.trait==="谨慎"||p.hero===120||p.hero===92||p.hero===93||attacksReady?2:1);
    const buffTarget=live.some(t=>open(ps[t.target]));
    const combo=live.some(t=>dodgeCount(ps[t.target])<2 && !ready(ps[t.target],2));
    for(const o of opts){
      const id=o.c?.id;
      if(o.action==="buy"){
        const left=p.hand.length-o.n;
        if(left<reserve)o.score=-30;
        else if(left===Math.max(reserve,2) && p.m.length<3)o.score+=1;
        if(p.power||p.twin||finisher)o.score=-30;
        if(p.hero===92 && !attacks(p) && left>=reserve && p.spent<useLimit(p))o.score+=2;
      }
      if(hits.includes(o)){
        for(const t of o.targets){
          const q=ps[t.target];
          if(score(p,q)<0)t.score=-30;
          else t.score+=Number(q.marks===p.id)*3+Number(open(q))*2;
        }
        if(!live.length)o.score=-15;
        else if(finisher||p.power||p.twin)o.score=14;
      }
      if(o.action==="cast"){
        if(id===21)o.score=(!p.power && buffTarget && !finisher && p.hp>2)?8:-20;
        if(id===6)o.score=(!p.twin && combo && !buffTarget && !finisher && !p.power)?8:-20;
        if(id===45 && (p.hero===92||p.hero===120||p.spent>0))o.score=9;
        if(id===68 && attacksReady && !finisher)o.score=8;
        if(id===16 && !near(p,A) && !o.targets.some(t=>score(p,ps[t.target])>0 &&
          (knowsHand(p,ps[t.target])?!near(ps[t.target],A):!ps[t.target].hand.length)))o.score=-12;
        if(id===40)for(const t of o.targets)t.score+=score(p,ps[t.target])>0?shields(ps[t.target])*2:-12;
        if(id===4 && p.hand.length>=4)o.score=-10;
        if(o.targets?.every(t=>t.score<0))o.score=-20;
      }
      if(o.action==="skill"){
        if(p.hero===103 && o.skill===0){
          for(const t of o.targets){
            const q=ps[t.target];
            t.score+=live.some(v=>v.target===q.id)?4:-5;
            if(ally(p,q) || !live.some(v=>v.target===q.id))t.score=-30;
          }
          const spare=showM(p).some(c=>keepValue(p,c)<7);
          // Extend a connected chain before firing at a vulnerable marked enemy.
          const primed=new Set(live.map(v=>ps[v.target]).filter(q=>q.marks===p.id&&open(q)));
          for(const q of primed)for(const t of targets(p))
            if(t.marks===p.id&&dist(q,t)===1)primed.add(t);
          for(const t of o.targets){
            const q=ps[t.target];
            if(score(p,q)<=0||ready(q,2)){t.score=-30;continue}
            if([...primed].some(v=>dist(v,q)===1))t.score=12+(q.hp===1?3:0);
            else if(!open(q))t.score=-8;
          }
          o.score=spare && !finisher && o.targets.some(t=>t.score>0)?(primed.size?11:8):-5;
        }
        if(p.hero===93 && attacksReady && !finisher)o.score=7;
        if(p.hero===92 && p.hand.length<=4 && !finisher)o.score=buffTarget && p.hand.length>=3 ? 2 : 6;
        if(p.hero===99 && p.shots && near(p,A) && !attacks(p))o.score=9;
      }
    }
  }
  function keepValue(p,c){
    const id=c.id,card=M[id];
    if(id===97)return p.hero===98?0:-30;
    if(id===21 && p.hp<=2)return 14;
    if(id===18)return p.hp<healLimit(p)?10:4;
    if(id===45)return g.attr?4:11;
    if(id===68)return p.weapon?9:p.hero===93?1:3;
    if(id===6 && !near(p,A))return 2;
    if(id===32 && p.hp<=2)return 1;
    if(id===40 && !targets(p).some(x=>x.armor||shields(x)))return 2;
    if(id===16 && near(p,A))return 7;
    if(id===36 && p.hero===94)return 12;
    if(id===48)return 8;
    if(card.atk && p.weapon && dmg(p)>=card.atk+p.boost && reach(p)>=card.range && !(id===25 && p.hp<=2))return 2;
    if(card.type==="防具" && p.armor?.id===id)return 2;
    if([26,28,30].includes(id))return g.attr?0:8;
    return value(id);
  }

  function tacticalChoice(p,opts){
    const enemy=targets(p).filter(q=>score(p,q)>0);
    const whisper=opts.find(o=>o.action==="virtual");
    const ammo=count(p.hand,A)+count(p.hand,W)+Number(!!whisper);
    const pierce=p.hero===120&&p.ult;
    const bonus=p.boost+Number(p.shield!=null)+Number(pierce);
    const self={hero:p.hero,hp:p.hp,missing:healLimit(p)-p.hp,pierce,ammo,
      range:p.fireNext?99:reach(p),weapon:wid(p),attack:dmg(p)+bonus-p.boost,
      shots:p.shots,remaining:attacks(p),energy:useLimit(p)-p.spent,
      twin:p.twin,boost:p.power,cycle:p.cycle||0};
    const physical=whisper || opts.find(o=>o.action==="slash");
    const substitute=p.hero===95?opts.filter(o=>o.action==="asKill").sort((a,b)=>keepValue(p,a.c)-keepValue(p,b.c))[0]:null;
    for(const o of opts)if(p.hero===95&&o.action==="asKill"){
      if(o!==substitute || physical || keepValue(p,o.c)>=8)o.score=-12;
      else if(enemy.some(q=>canKill(p,q)&&!q.hand.length))o.score=4;
    }
    const seen=new Map();
    for(const q of enemy){
      const known=knowsHand(p,q);
      const estimate=k=>known?count(q.hand,k)+count(q.hand,W):Math.ceil(q.hand.length/2);
      seen.set(q,{dodges:estimate(D)+(q.hero===95?Math.min(2,q.m.length):0),kills:estimate(A)});
    }
    const cast=id=>opts.find(o=>o.action==="cast" && o.c.id===id);
    const hasHit=ammo>0 && enemy.some(q=>canKill(p,q));
    let plan=null;
    for(const q of enemy){
      const foe={...seen.get(q),distance:dist(p,q),hp:q.hp,shield:shields(q),
        armor:q.armor?.id||0,marked:q.marks===p.id,attackable:canKill(p,q,true),
        flash:ready(q,2),empty:q.hand.length===0,revive:wid(q)===25&&!q.weapon.faded,
        priority:q===boss && p.role===R?4:0,threat:score(p,q)};
      if(q.hero===87&&q.wounded)continue;
      const cards=[];
      function add(op,kind,priority,cost,fields={}){
        const id=op?.c?.id,secret=op?.action==="cast";
        cards.push({op,id,kind,key:kind+(id||""),priority,cost,secret,energy:+secret,allowed:true,...fields});
      }
      if(ammo && !p.weapon?.broken)add(physical,"strike",2,.32,{repeat:true});
      if(g.ranked&&!g.old56&&p.hero===103&&q.marks===null){
        const barrel=opts.find(o=>o.action==="skill"&&o.skill===0&&o.targets.some(t=>t.target===q.id));
        const fuel=showM(p).sort((a,b)=>keepValue(p,a)-keepValue(p,b))[0];
        if(barrel&&fuel&&keepValue(p,fuel)<=6)add(barrel,"barrel",0,.65,{energy:1,fuel});
      }
      for(const op of opts){
        if(op.action==="skill" && p.hero===90 && op.skill===2)add(op,"direct",2,1.3,{amount:1});
        if(op===substitute&&op.targets.some(t=>t.target===q.id))
          add(op,"strike",2,.55+keepValue(p,op.c)*.16,{key:"resolve",converted:true,secret:true,energy:1});
        if(op.action==="asKill"&&weaponSlash(p,op.c)&&op.targets.some(t=>t.target===q.id))
          add(op,"strike",1,.23,{key:"blade",converted:true,secret:true,energy:1});
        if(op.action!=="cast")continue;
        const id=op.c.id, d=M[id];
        if(op.targets && !op.targets.some(t=>t.target===q.id))continue;
        if(op.targets && colorImmune(q,op.c))continue;
        if(id===45&&!g.attr)add(op,"mana",1,.1,{energy:0});
        if(id===55&&q.hand.length===1&&q.hero!==108&&q.hero!==95&&!(wid(q)===25&&!q.weapon.faded)&&!q.weapon?.forge)
          add(op,"disarm",0,.65);
        if(id===36)add(op,"direct",2,.7,{amount:p.hero===94?2:1});
        if(id===40)add(op,"strip",0,.7);
        if(id===68)add(op,"forge",1,.15);
        if(id===21)add(op,"power",3,1.35);
        if(id===6)add(op,"double",3,.85);
        if(d.atk && !(wid(p)===25&&!p.weapon.faded&&p.hp<=2))
          add(op,"weapon",1,p.weapon?.forge?2:.3,{attack:d.atk+bonus,range:d.range+p.boost+(p.hero===102?2:0)});
      }
      if(p.hero===101&&!p.ult)continue;
      const line=bestAttackLine(self,foe,cards);
      if(!line?.route[0].op)continue;
      const first=line.route[0].op;
      if(first.targets&&!first.targets.some(t=>t.target===q.id))continue;
      if(!plan||line.utility>plan.utility)plan={...line,q,first};
    }
    for(const op of opts){
      const id=op.c?.id;
      if(op.action==="cast"){
        if(id===16 || id===4 || id===55 || id===72 || id===53 || id===62){
          for(const t of op.targets||[]){
            const q=ps[t.target],read=seen.get(q);
            if(!read||colorImmune(q,op.c)){t.score=-45;continue}
            if(id===16){
              t.score=q.hero===96 || (q.hero===87&&q.wounded)?-40:
                read.kills===0?9+(q.hp+shields(q)<=2?4:0):ammo>=read.kills?3:-6;
            }
            if(id===4)t.score=(q.hand.length-p.hand.length)*2+(p.hand.length===0?4:0);
            if(id===55)t.score+=Number(!!q.weapon)*2+Number(!!q.armor)*2+(q.hand.length===1&&hasHit?4:0);
            if(id===72){
              const viable=t.victims.filter(j=>seen.has(ps[j]));
              t.score=viable.length?Math.max(...viable.map(j=>score(p,ps[j])))+dmg(q):-40;
            }
            if(id===53||id===62)t.score+=(id===53?read.kills:read.dodges)?0:4;
          }
          const best=Math.max(...op.targets.map(t=>t.score));
          if(best<=0)op.score=-30;
          else if(id===16 && best>=9)op.score=best;
          else if(id===4 && best>=4)op.score=6;
          else if(id===53||id===62)op.score=Math.min(9,op.targets.filter(t=>t.score>0).length*2.1);
        }
        if(id===32 && p.hp<=2)op.score=-30;
        if(id===21 && p.hp<=2)op.score=-30;
        if(id===34 && op.targets.every(t=>t.score<=0))op.score=-20;
        if(id===55 && op.targets.some(t=>t.score>0 && ps[t.target].hand.length===1 && canKill(p,ps[t.target])) && hasHit)op.score=7;
        if(id===68 && p.weapon?.id===77 && !ammo && p.spent>=useLimit(p)-1)op.score=-1;
        if(id===45 && g.attr && ![92,120].includes(p.hero) && p.m.length<2 && p.acted)op.score=-4;
        if(id===26 && p.hand.length && enemy.length>=3 && p.m.length>2)op.score=-1;
        if(M[id].atk && p.weapon && (p.weapon.forge || (wid(p)===25&&!p.weapon.faded&&p.hp<=2)))op.score=-20;
        if(p.hero===120 && p.played%2 && op.score>0)op.score+=2;
        if(p.hero===108 && p.m.length===1 && p.hand.length<=3 && op.score>0 && !g.attr)op.score+=2;
        if(p.hero===90 && ["行动","奇策"].includes(M[id].type) && op.score>0 && p.hand.length<capacity(p) && !g.attr)op.score+=1;
      }
      if(op.action==="skill"){
        if(p.hero===101){
          const enough=enemy.some(q=>q.hp<=p.stack && !ready(q,2));
          op.score=enough?13:p.hp===1?7:p.stack>=4?4:-5;
        }
        if(p.hero===104 || p.hero===90){
          const kill=enemy.some(q=>q.hp+shields(q)<=1&&!ready(q,2));
          op.score=kill?12:p.hero===104||p.hp>2?-3:2;
          for(const t of op.targets)if(!seen.has(ps[t.target]))t.score=-40;
          else if(ps[t.target].hp+shields(ps[t.target])<=1)t.score+=12;
          if(!enemy.length)op.score=-30;
        }
        if(p.hero===87 && p.last){
          const c=p.last.c;
          op.score=p.spent>=useLimit(p)&&c.id!==45 || M[c.id].atk && p.weapon ||
            M[c.id].type==="防具" && p.armor || p.hand.length===1 && !near(p,A) ? -10:
            [36,45,30,28,68].includes(c.id)?8:op.score;
        }
        if(p.hero===103 && op.skill===1){
          if(p.burn!==null || p.m.filter(trick).every(c=>keepValue(p,c)>=8) && p.hp>2)op.score=-30;
          else if(p.hp===1)op.score=11;
        }
        if(p.hero===89 && op.skill===2 && p.hp===healLimit(p) && !enemy.some(q=>q.hp+shields(q)===1))op.score=-5;
        if(p.hero===95 && op.skill===2 && !enemy.some(q=>dist(p,q)>1))op.score=-4;
        if(p.hero===98 && !hasHit && p.hp<=2 && !p.acted)op.score=5;
      }
      if(op.action==="recast"){
        if(p.m.filter(c=>canRecast(g,p,c)).every(c=>keepValue(p,c)>=7))op.score=-10;
      }
      if(op.action==="spell" && p.s===1 && (cast(18) || p.burn!==null))op.score=-1;
      if(op.action==="spell" && p.s===0){
        for(const t of op.targets){
          const q=ps[t.target];
          if(!seen.has(q))t.score=-40;
          else t.score+=Number(q.hp===1&&!shields(q))*5-Number(q.hero===99)*2;
        }
        if(!op.targets.some(t=>t.score>0))op.score=-30;
      }
    }
    // Evaluate equipment as mutually exclusive investments before spending a play.
    for(const slot of ["weapon","armor"]){
      const old=p[slot];
      const gear=opts.filter(o=>o.action==="cast" && (slot==="weapon"?M[o.c.id].atk:M[o.c.id].type==="防具"));
      if(!gear.length)continue;
      const rate=c=>{
        const d=M[c.id];
        if(slot==="armor")return value(c.id)+(c.id===38&&enemy.some(q=>dmg(q)>1)?3:0);
        const range=c===old?reach(p):d.range+p.boost+(p.hero===102?2:0);
        const reachable=enemy.filter(q=>dist(p,q)<=range);
        const vulnerable=reachable.filter(q=>seen.get(q).dodges<2&&!ready(q,2));
        let v=(c===old?dmg(p)-p.boost:d.atk)*2+Math.min(2,reachable.length)*.7;
        if(ammo&&reachable.length)v+=1.6;
        if(c.id===25&&!c.faded)v+=p.hp<=2?8:1;
        if(c.id===15&&reachable.length>=2)v+=ammo?3.5+vulnerable.length*.45:1;
        if(c.id===77&&ammo>1&&reachable.length)v+=Math.min(3,ammo-1)*2.7;
        if(c.id===61)v+=Math.min(2,self.missing)*1.6;
        if(c.id===44&&reachable.some(q=>!q.hand.length))v+=2;
        if(c.id===24&&reachable.some(q=>q.armor)&&!pierce)v+=2;
        if(c.id===121&&c!==old)v+=p.hp<=2?3:1.6;
        if(c.id===123||c.id===122)v+=1.3;
        return v;
      };
      const base=old?rate(old):0;
      let best=null,high=-Infinity;
      for(const o of gear){
        const combo=plan?.first===o&&plan.route.length>1;
        const win=combo&&plan.lethal;
        const gain=rate(o.c)-base;
        const locked=old&&(p.equippedThisTurn?.[slot]||old.forge||old.id===25&&!old.faded&&p.hp<=2);
        if(old&&!win&&(locked||gain<1.25||o.c.id===old.id)||o.score<=-35){o.score=-60;continue}
        const rank=gain+(win?30:combo?2:0);
        if(rank>high){if(best)best.score=-60;best=o;high=rank}
        else o.score=-60;
      }
      if(best)best.score=Math.max(best.score,old?Math.min(6,high):5.5);
    }
    disguise(p,opts,plan,seen);
    if(plan && (plan.lethal || plan.route.length>1 || plan.utility>2)){
      const {q,first,lethal}=plan;
      if(first.score<=-35 || first.targets?.some(t=>t.target===q.id && t.score<=-35))return;
      if(lethal || plan.route.length>1)first.score=Math.max(first.score,lethal?20:7.6);
      if(first.targets){
        const aim=first.targets.find(t=>t.target===q.id);
        aim.score=Math.max(...first.targets.map(t=>t.score))+4;
      }
    }
  }

  function disguise(p,opts,plan,seen){
    const mode=cover(p);
    if(!mode)return;
    const book=reads[p.id];
    // A clear kill overrides concealment. Never spend the last rescue to bluff.
    if(mode==="wait" && (plan?.lethal && plan.q===boss || p.power || p.twin ||
       (canKill(p,boss) && near(p,A) && dmg(p)>=boss.hp+shields(boss))))return;
    for(const o of opts){
      const id=o.c?.id;
      if(mode==="wait" && o.action==="buy" && o.score>0)o.score+=1.7;
      if(mode==="wait" && o.action==="cast" && [8,38,45,28,30,121].includes(id) && o.score>0)o.score+=1.3;
      if(mode==="wait" && id===26 && o.action==="cast" && p.m.length<3)o.score=4;
      if(mode==="wait" && [6,21].includes(id) && o.action==="cast" &&
         ![...seen.keys()].some(q=>q!==boss&&canKill(p,q)&&book.read(q.id)<-1))o.score=-40;
      if(!o.targets?.length)continue;
      if(o.action==="cast" && id===34){
        if(mode==="protect" && boss.hp<healLimit(boss) && boss.burn===null){
          const protect=o.targets.find(t=>t.target===boss.id);
          if(protect && protect.score>0 && boss.hp<=2)o.score=Math.max(o.score,6);
        }
        continue;
      }
      if(!["slash","asKill","skill","cast","spell"].includes(o.action))continue;
      if(p.hero===100 && o.action==="skill")continue;
      for(const t of o.targets){
        const target=ps[t.target];
        if(target===p)continue;
        if(target===boss){
          if(mode!=="wait" || (boss.hand.length>0 && !knowsHand(p,boss) || seen.get(boss)?.dodges>0 ||
             boss.armor || shields(boss) || ready(boss,2)))t.score=-45;
          continue;
        }
        if(mode==="wait"){
          // Don't make a public sacrifice of the most likely fellow rebel.
          if(book.read(target.id)>=1.2)t.score=-40;
          else if(book.read(target.id)<-1)t.score+=3;
          else if(target.hp>2 && !p.revenge[target.id])t.score-=2;
        }
      }
      if(o.targets.every(t=>t.score<=0))o.score=-40;
    }
  }
  // Evaluate placement before spending the only available trigger or its mana.
  function rankedSkills(p,opts){
    const hits=opts.filter(o=>["slash","asKill","virtual"].includes(o.action)&&o.score>0);
    const foe=t=>t.score>-35 && score(p,ps[t.target])>0;
    const attacksOn=q=>hits.some(o=>o.targets.some(t=>t.target===q.id&&foe(t)));
    const fuel=showM(p).slice().sort((a,b)=>keepValue(p,a)-keepValue(p,b));
    const energy=useLimit(p)-p.spent;
    const vulnerable=targets(p).some(q=>score(p,q)>0&&!ready(q,2)&&!q.hand.length);
    for(const o of opts){
      if(o.action==="cast"&&o.score>0){
        if(p.hero===120&&p.played%2&&vulnerable)o.score+=3;
        if(p.hero===111&&p.hp<healLimit(p)&&p.burn===null&&[36,53,62,16].includes(o.c.id))o.score+=2;
        if(p.hero===108&&fuel.length===1&&p.hand.length<=4&&!g.attr)o.score+=2;
        if(p.hero===94&&o.c.id===36&&o.targets.some(t=>foe(t)&&ps[t.target].hp+shields(ps[t.target])<=2))o.score+=3;
      }
      if(o.action==="buy"&&o.score>0&&p.hero===98&&g.pile.length>10+o.n&&p.m.some(c=>c.id===97))
        o.score+=Math.min(o.n,p.m.filter(c=>c.id===97).length)*1.5;
      if(o.action==="recast"&&p.hero===110){
        if(fuel.every(c=>keepValue(p,c)<=5)&&stock(p).length&&g.pile.length>=fuel.length)o.score=Math.max(o.score,4);
        else if(fuel.every(c=>keepValue(p,c)>=6))o.score=-15;
      }
      if(o.action==="recast"&&fuel.some(c=>c.id===40&&keepValue(p,c)===2)&&p.hero!==103)
        o.score=Math.max(o.score,3);
      if(o.action!=="skill")continue;
      if(p.hero===103&&o.skill===0&&energy>0&&fuel.length){
        const cost=keepValue(p,fuel[0]);
        const direct=q=>energy>=2&&fuel.some(c=>c!==fuel[0]&&c.id===36&&!colorImmune(q,c));
        const primed=new Set(targets(p).filter(q=>q.marks===p.id&&score(p,q)>0&&(direct(q)||attacksOn(q))));
        for(const q of primed)for(const t of targets(p))
          if(t.marks===p.id&&dist(q,t)===1)primed.add(t);
        let best=-Infinity;
        for(const t of o.targets){
          if(!foe(t)){t.score=-50;continue}
          const q=ps[t.target],chain=[...primed].some(x=>dist(x,q)===1);
          const certain=direct(q),hit=attacksOn(q);
          const exposed=!q.hand.length||knowsHand(p,q)&&!near(q,D);
          const cheap=cost<=5;
          let utility=chain?13:certain?11:hit?(exposed?10:7):cheap&&!g.attr&&q.hand.length<=1?3:0;
          if(ready(q,2)&&!chain)utility-=4;
          if(!chain&&!certain&&hit&&q.hand.length>=3&&!p.twin)utility-=2;
          if(!chain&&(certain||exposed&&hit)&&q.hp+shields(q)===1)utility=-10;
          if(cost>=9||(!cheap&&utility<9))utility=-10;
          if(utility<=0){t.score=-40;continue}
          t.score=utility+Math.min(4,score(p,q)*.5);
          best=Math.max(best,utility);
        }
        o.score=Number.isFinite(best)?best:-20;
      }
      if(p.hero===95&&p.hp<=2&&targets(p).some(q=>dist(p,q)>1&&score(p,q)>0&&q.hand.length+q.m.length>1))o.score=10;
      if(p.hero===99&&near(p,A)&&attacks(p)===0&&targets(p).some(q=>score(p,q)>0&&canKill(p,q)))o.score=12;
      if(p.hero===92&&p.hand.length<=4&&!g.attr&&hits.some(h=>h.targets.some(t=>foe(t)&&!ps[t.target].hand.length&&ps[t.target].hp+shields(ps[t.target])<=dmg(p))))o.score=24;
      if(p.hero===93&&p.shots===1&&hits.length&&!p.spirit)o.score=22;
      if(p.hero===91&&o.targets){
        for(const t of o.targets){
          const q=ps[t.target];
          if(!foe(t)||q.show)t.score=-40;
          else t.score+=q.hand.length+q.m.length+(attacksOn(q)?4:0);
        }
        o.score=o.targets.some(t=>t.score>0)?9:-20;
      }
      if([89,90,102,104].includes(p.hero)&&o.targets){
        let useful=false;
        for(const t of o.targets){
          const q=ps[t.target];
          if(!foe(t)){t.score=-45;continue}
          useful=true;
          if(q.hp+shields(q)===1&&!ready(q,2)){t.score+=15;o.score=Math.max(o.score,17)}
          if(p.hero===102&&attacksOn(q)&&dist(p,q)<3&&reach(p)<3&&q.hp+shields(q)>1)o.score=-5;
        }
        if(!useful)o.score=-30;
      }
    }
    if(p.hero===98&&!g.attr&&!p.usedCard&&p.hp<=2&&!opts.some(o=>o.score>=14)){
      for(const o of opts)if(["slash","cast","asKill"].includes(o.action)&&o.c?.id!==18&&o.score<9)o.score=-10;
    }
    for(const hit of hits){
      for(const t of hit.targets){
        const q=ps[t.target];
        if(!foe(t)){t.score=-45;continue}
        if(q.marks===p.id)t.score+=6;
      }
      if(!hit.targets.some(t=>t.score>0))hit.score=-35;
    }
  }
  function actions(p) {
    const opts = [],
      t = targets(p),
      all = [p, ...t],
      can = t.filter((q) => canKill(p, q)),
      mov = p.spent < useLimit(p),
      z = p.trait,
      hold = z === "谨慎" ? 3 : 1;
    const canAtk = !p.weapon?.broken && (attacks(p)>0 || (g.old27 && p.hero===96 && p.cycle===3));
    function offer(label, kind, rank, list = null, extra = {}, fn = null) {
      if (list && !list.length) return;
      let ids = list?.map((q) =>
        option(name(q), q.id, fn ? fn(q) : score(p, q), { target: q.id }),
      );
      if (
        (!g.old11 || kind==="virtual"&&!g.old56) &&
        wid(p) === 15 &&
        ["slash", "asKill", "virtual"].includes(kind)
      )
        Object.assign(extra, { multi: true, limit: 2, hurricane: true });
      if (ids && kind==="cast" && extra.c?.id===72 && !g.old21) {
        for (const item of ids) {
          const wielder=ps[item.target];
          item.victims=hireTargets(p,wielder).map(t=>t.id);
          item.cap=Math.min(item.victims.length,wid(wielder)===15?2:1);
        }
      }
      if (ids && !extra.multi)
        rank += Math.min(3, Math.max(...ids.map((o) => o.score)));
      opts.push(
        option(label, kind, rank, { action: kind, targets: ids, ...extra }),
      );
    }
    const careful = p.id !== 0 && g.level === 2;
    const reserveCards =
      careful && p.hp === 1 && !g.attr && !(wid(p) === 25 && !p.weapon.faded);
    const safeBoost = (q) =>
      q.hand.length < 3 &&
      !(
        knowsHand(p,q) &&
        (near(q, D) ||
          (q.hero === 95 && showM(q).length) ||
          (sees(p,q) && q.m.some((c) => c.id === 13)))
      ) &&
      !(q.s === 2 && !q.spell) &&
      score(p, q) > 0;
    const atkScore = (q) => {
      const seen = knowsHand(p,q);
      const canDodge = seen
        ? near(q, D) || (q.hero === 95 && showM(q).length)
        : q.hand.length > 0;
      const lethal =
        dmg(p) + p.power + +(p.shield != null) >= q.hp + shields(q);
      return (
        score(p, q) +
        (canDodge ? -0.3 : 1.3) +
        (careful && p.power ? (safeBoost(q) ? 6 : -6) : 0) +
        (lethal ? 1.15 : 0) +
        (seen && lethal && !canDodge ? 1.7 : 0) -
        (sees(p,q) && q.m.some((c) => c.id === 21) && (!g.old19 || !q.saved)
          ? 0.8
          : 0)
      );
    };
    if (canAtk) {
      for (let key of [A, W])
        if (p.hand.includes(key))
          offer(
            "使用杀",
            "slash",
            1.6 + (z === "激进" ? 1 : 0),
            can,
            { hand: key },
            atkScore,
          );
      if ((g.old27 || (!g.old55 && !g.attr)) && p.hero === 96 && !p.virtual)
        offer("低语", "virtual", 4, g.old55?can:can.filter(q=>dist(p,q)<=reach(p) || (p.fireNext && q.wall!==-2)), { skill: 0 }, atkScore);
    }
    if (p.marks !== null && near(p, A) && canAtk)
      offer("清除火药桶标记", "clear", 5);
    if ((!g.extra || p.vessel) && p.buys < buyLimit(p) && g.pile.length) {
      let max = Math.min(p.hand.length, g.pile.length),
        min = rune(p, 3) || g.pile.length === 1 ? 1 : 2;
      for (let n = min; n <= max; n++) {
        let reserve = p.role === G && boss.hp <= 1 ? rescueCost(boss,p) : p.hp === 1 ? rescueCost(p) : hold;
        let rank =
          (g.round > 7 ? 8 : 2.3) +
          0.23 * n -
          (p.m.length >= 3 ? 2 : 0) -
          (p.hand.length - n < reserve ? 1.4 : 0) -
          (p.spent >= useLimit(p) && p.m.length >= 2 ? 2 : 0);
        if (careful) {
          const left = p.hand.length - n;
          if (g.round > 9 && living().length === 2 && left >= 2) rank += 12;
          if (reserveCards && left >= rescueCost(p)) rank += 6;
          if (
            reserveCards &&
            left <
              Math.min(
                g.round > 12 && living().length === 2 ? 2 : rescueCost(p),
                p.hand.length,
              )
          )
            rank = -50;
          else if (p.hp <= 2 && !left) rank = -25;
          else if (p.hp <= 2 && left < 2) rank -= 4;
        }
        if (
          !g.legacyDraft &&
          careful &&
          g.round > 15 &&
          living().length === 2 &&
          n === min
        )
          rank = Math.max(rank, 10);
        offer("买 " + n + " 张", "buy", rank, null, { n });
      }
    }
    let flashNeed = !can.length && t.length && near(p, A) && canAtk;
    if (ready(p, 0))
      offer(
        "点燃",
        "spell",
        1.4,
        t.filter((q) => q.burn === null && (p.fireNext || dist(p, q) === 1)),
      );
    if (ready(p, 1)) offer("治疗", "spell", p.hp < healLimit(p) ? 6 : -1);
    if (ready(p, 2)) offer("闪现", "spell", flashNeed ? 5 : -1);
    if (!g.attr && !p.recast && p.m.some((c) => canRecast(g, p, c)))
      offer("重铸", "recast", p.hero === 110 && p.m.length > 1 ? 1.5 : 0.1);
    function aim(id) {
      switch (id) {
        case 4:
        case 10:
          return t.filter(
            (q) =>
              q.hand.length &&
              (id !== 10 || q.hero !== 108) &&
              (dist(p, q) === 1 || p.fireNext),
          );
        case 16:
        case 36:
          return t;
        case 18:
          return (g.old19 ? all : [p]).filter(
            (q) => q.hp < healLimit(q) && q.burn === null,
          );
        case 32:
          return [p, ...(p.weapon?.broken ? [] : can)];
        case 34:
          return t;
        case 40:
          return all.filter((q) => q.armor || shields(q));
        case 53:
        case 62:
          return t;
        case 55:
          return t.filter((q) => q.hand.length || owned(q).length);
        case 72:
          return t.filter(
            (q) => q.weapon && (g.old21?targets(q).some((x)=>x!==p&&canKill(q,x)):hireTargets(p,q).length),
          );
        case 75:
          return t.filter((q) => q.hero !== 108 && showM(q).length);
        default:
          return null;
      }
    }
    function playable(c, copy = false) {
      let i = c.id;
      if ([13, 48, 97, 114].includes(i) || (!mov && i !== 45)) return false;
      if (weaponSlash(p,c)) return false;
      if (i === 68 && (!p.weapon || (g.old32 && p.weapon.forge && !p.weapon.broken)))
        return false;
      if ([26, 28, 30, 112].includes(i) && !g.pile.length) return false;
      if (i === 42 && p.noD) return false;
      if (copy && ((M[i].atk && p.weapon) || (M[i].type === "防具" && p.armor)))
        return false;
      return true;
    }
    for (let c of showM(p)) {
      let i = c.id;
      if ((p.hero === 95 || weaponSlash(p,c)) && mov && canAtk)
        offer(
          (p.hero===95?"果决 · ":"") + M[i].n + "作杀",
          "asKill",
          0.8 - value(i) * 0.08,
          can,
          { c, skill: 0 },
          atkScore,
        );
      if(i===18){if(mov&&(!g.old27||p.hp<healLimit(p))&&p.burn==null)offer(M[i].n,"cast",p.hp<healLimit(p)?7:-3,null,{c});continue}
      if (playable(c,!!c.copy)) {
        let multi = (i === 34 && !g.manualPassives) || [53, 62].includes(i),
          points =
            {
              4: p.hand.length < 2 ? 2 : -2,
              6: canAtk && near(p, A) ? 4 : -2,
              16: p.hand.length > 1 ? 1 : -2,
              18: 0,
              21: canAtk && near(p, A) ? 5 : -1,
              30: 3,
              32: p.hp > 1 ? 1 : -7,
              34: -1,
              42: p.noD ? -3 : -0.5,
              45: 5,
              64: p.hp === 1 && p.hand.length >= 3 ? 1 : -2,
              68: 6,
            }[i] ?? 1.5;
        if (
          careful &&
          i === 21 &&
          (p.power ||
            !can.some(safeBoost) ||
            (p.hp <= 2 && (!g.old19 || !p.saved)))
        )
          points = -25;
        if (M[i].atk || M[i].type === "防具") {
          let old = M[i].atk ? p.weapon : p.armor;
          points = old && !old.broken ? value(i) - value(old.id) : 5.5;
        }
        if (multi && !t.some((x) => score(p, x) > 0)) points = -1;
        if (z === "投机" && [4, 75, 112].includes(i)) points += 1;
        if (
          knowsHand(p,me) &&
          p !== me &&
          i === 16 &&
          !near(me, A) &&
          score(p, me) > 0
        )
          points += 2;
        if (i === 6 && p.hp <= dmg(p) && p.hand.length < 4) points -= 4;
        if (!g.old17 && i === 18 && !aim(i).some((q) => ally(p, q)))
          points = -25;
        if (i === 32 && p.hp <= 1) points -= 6;
        let fn = (q) =>
          ((g.old21 || p !== q) && colorImmune(q, c))
            ? -12
            : i === 18 || (i === 34 && q.hp < 3)
              ? q === p
                ? 7
                : -score(p, q)
              : i === 32 && q === p
                ? 3
                : score(p, q) +
                  (knowsHand(p,q) && i === 16 && !near(q, A) ? 2 : 0);
        if (!g.old17 && i === 34) {
          fn = (q) =>
            q.hp < healLimit(q) && q.burn === null
              ? ally(p, q)
                ? 3
                : -5
              : ally(p, q)
                ? -6
                : score(p, q);
          points = aim(i).some((q) => fn(q) > 0) ? 1 : -8;
        }
        offer(M[i].n, "cast", points, aim(i), { c, multi }, fn);
      }
    }
    const sk = (
      i,
      rank,
      list = null,
      limit = 0,
      skill = H[p.hero].skills[i],
    ) => {
      if (!p.ult || skill[1] !== "大招" || (g.manualPassives && p.hero === 89))
        offer(skill[0], "skill", rank, list, {
          skill: i,
          multi: !!limit,
          limit,
        });
    };
    switch (p.hero) {
      case 87:
        if (
          p.last &&
          !p.echo &&
          p.hand.length
        )
          sk(1, 2);
        break;
      case 88:
        if (g.old16 && near(p, D)) sk(1, p.hp >= 2 ? 1 : -6, t);
        break;
      case 89:
        if (luxPoints(g,p)>=2) sk(2, 3, t);
        break;
      case 90:
        sk(2, 3, t);
        break;
      case 91:
        sk(1, 1, g.old12 ? t.filter((q) => q.m.length) : t);
        break;
      case 92:
        if (!g.attr && p.hand.length < capacity(p)) sk(2, p.hand.length < 5 ? 4 : -1);
        break;
      case 93:
        if (!p.spirit) sk(1, 4);
        break;
      case 95:
        sk(2, 1);
        break;
      case 98:
        if (g.old54 && !p.usedCard && !p.hide) sk(0, p.hp < 2 ? 0.78 : -1);
        break;
      case 99:
        sk(2, p.shots && near(p, A) ? 6 : -2);
        break;
      case 100:
        if (g.old17) sk(1, 1, t);
        else if (!p.ult)
          offer("调和命运", "skill", 0, g.v581?all:t, { skill: 1 }, (q) => {
            const danger =
              +(q.burn != null) +
              living().reduce(
                (n, x) => n + x.delays.filter((i) => i === q.id).length,
                0,
              );
            if(g.v581)return q.stasisPending?-30:(q===p||ally(p,q))?danger*5+(q.hp<=2?5:0)-q.hand.length:-12;
            return ally(p, q)
              ? danger && q.hp <= danger
                ? 14
                : -10
              : score(p, q) - danger * 8 - (q.skipPlay ? 5 : 0);
          });
        break;
      case 101:
        if (p.stack) sk(1, p.stack > 1 || p.hp === 1 ? 5 : -1);
        break;
      case 102:
        sk(
          2,
          3,
          t.filter((q) => p.hitBy.includes(q.id)),
        );
        break;
      case 103:
        if ((mov || g.old49) && showM(p).length)
          sk(
            0,
            p.m.length > 1 ? -0.2 : -3,
            t.filter((q) => q.marks === null),
          );
        if (
          !p.orange &&
          p.m.some(trick) &&
          p.hp < healLimit(p)
        )
          sk(1, 4);
        break;
      case 104:
        if (p.hand.length >= 3) sk(1, 2, t);
        break;
    }
    if (p.echoGear && playable(p.echoGear, true))
      offer("装备幻影 · " + M[p.echoGear.id].n, "echoGear", 5, null, {
        c: p.echoGear,
      });
    if (p.weapon) offer("卸下武器", "weapon", p.weapon.broken ? 5 : -4);
    if (p.armor)
      offer("卸下防具", "armor", p.armor.id === 38 && p.hp === 1 ? 2 : -5);
    if (g.attr && (p.hand.length || showM(p).length))
      offer("主动弃牌", "discard", p.acted ? -2 : 0.2);
    if (reserveCards && p.hand.length <= rescueCost(p)) {
      for (const o of opts)
        if (["slash", "clear"].includes(o.action)) o.score = -50;
    }
    if(g.attr&&!g.old21){
      const defensive=["weapon","armor","discard"];
      const cards=opts.filter(o=>["slash","virtual","asKill","cast","clear","echoGear"].includes(o.action));
      for(const o of cards){
        if(o.c?.id===32&&p.hp<=1)continue;
        if(o.targets?.length && o.targets.every(t=>t.score<0))continue;
        if(o.c?.id===21 && !opts.some(k=>["slash","asKill","virtual"].includes(k.action)))continue;
        o.score=Math.max(1,o.score)+(o.action==="slash"?2:0);
      }
      const play=cards.some(o=>o.score>0.4);
      for(const o of opts)if(defensive.includes(o.action)){
        o.score=p.acted||play||p.hero===110?-20:o.action==="discard"?0.9:o.action==="weapon"&&p.weapon?.broken?1.5:0.45;
      }
    }
    if(!waiting(p)){
      planTurn(p,opts);tacticalChoice(p,opts);
      if(g.ranked)for(const o of opts){
        if(!["slash","asKill","virtual"].includes(o.action))continue;
        for(const t of o.targets||[]){
          const q=ps[t.target];
          if(o.score<0 || t.score<=0 || score(p,q)<=0 || ready(q,2) || q.armor?.id===8 || wid(q)===25&&!q.weapon.faded)continue;
          if(q.hp+shields(q)>dmg(p)+p.power+Number(p.hero===93&&p.shots===1))continue;
          if(q.hand.length || q.hero===95&&q.m.length)continue;
          const weight=6;
          t.score+=weight*(p.role===S?2:1);
          if(q===boss && p.role===R)t.score+=10;
          if(t.score>4)o.score=Math.max(o.score,Math.min(15,7+weight));
        }
      }
    }
    if(!g.old55&&!waiting(p)){
      // Keep physical cards for duels and rescues when the same attack is free.
      const virtual=opts.find(o=>o.action==="virtual");
      for(const hit of opts.filter(o=>["virtual","slash","asKill"].includes(o.action))){
        const legal=hit.targets.filter(t=>score(p,ps[t.target])>0 && t.score>=0);
        if(!legal.length)continue;
        for(const t of legal){
          const q=ps[t.target];
          const damage=dmg(p)+p.power+Number(p.shield!=null)+Number(p.hero===120&&p.ult)
            +Number(p.hero===93&&p.shots===1)+Number([96,99].includes(p.hero)&&p.cycle===3);
          const need=p.twin||p.hero===99&&p.cycle===3?2:1;
          const possible=knowsHand(p,q)?count(q.hand,D)+count(q.hand,W):q.hand.length;
          if(possible+(q.hero===95?q.m.length:0)>=need||ready(q,2)||q.armor?.id===8)continue;
          if(damage>=q.hp+shields(q)&&!(wid(q)===25&&!q.weapon.faded)){
            t.score+=q===boss&&p.role===R?20:8;
            if(hit.score>0)hit.score=Math.max(hit.score,15);
          }else t.score+=2;
        }
        if(virtual&&hit.action==="slash"&&legal.every(t=>virtual.targets.some(v=>v.target===t.target))){
          if(hit.score>0)virtual.score=Math.max(virtual.score,hit.score+1);
          hit.score=-25;
        }
      }
    }
    if(g.ranked&&!g.old56&&!waiting(p))rankedSkills(p,opts);
    if(g.v581&&!waiting(p)){
      const endangered=living().filter(x=>x!==p&&ally(p,x)&&x.hp+shields(x)<=2&&!x.stasis&&
        (x===boss||x.hand.length<2)).sort((a,b)=>Number(b===boss)-Number(a===boss))[0];
      const needSelf=p.hp+shields(p)<=2 ? rescueCost(p):0;
      const reserve=Math.max(needSelf,endangered&&!p.m.some(c=>c.id===21)?rescueCost(endangered,p):0);
      for(const o of opts){
        const strike=["slash","asKill","virtual"].includes(o.action);
        if(o.targets?.length&&(strike||o.action==="cast"&&[4,10,16,36,40,53,55,62,75].includes(o.c?.id))){
          for(const t of o.targets)if(ally(p,ps[t.target]))t.score=-90;
          if(o.targets.every(t=>t.score===-90))o.score=-90;
        }
        if(reserve){
          if(o.action==="buy"&&p.hand.length-o.n<reserve)o.score-=endangered===boss?18:9;
          if(o.action==="slash"&&p.hand.length===reserve&&(!g.attr||p.acted)&&!o.targets?.some(t=>t.score>0&&ps[t.target].hp+shields(ps[t.target])<=dmg(p)))o.score-=7;
        }
        if(g.attr&&o.action==="discard"&&p.acted)o.score=-90;
        if(g.attr&&!p.acted&&p.hero!==110&&p.hp>1&&p.hand.length===rescueCost(p)&&!p.m.length&&o.action==="discard"&&!p.weapon&&!p.armor)o.score=-2;
      }
    }
    offer("结束出牌", "end", 0);
    return opts;
  }
  function* skill(p, i, list, response = false) {
    if (p.hero === 88 && !response && !g.old16) return;
    const q = list[0],
      d = H[p.hero].skills[i];
    if (d[1] === "大招" && !(g.manualPassives && p.hero === 89)) p.ult = true;
    if (p.hero === 101) p.singing = true;
    if(p.hero!==87 && !(p.hero===103 && i===1))yield event("ability", name(p) + " · " + d[0], p, q, {
      skillName: d[0],
      detail: d[2],
      recipients: list.map((t) => t.id),
    });
    if ([88, 89, 90, 101, 102, 104].includes(p.hero)) p.fireNext = false;
    switch (p.hero) {
      case 87: {
        let v = (yield* cards(p, 1, "故技重施 · 选择一张手牌"))[0];
        remove(p.hand, v);
        p.shadow = v;
        p.echo = true;
        let copy = {
          id: p.last.c.id,
          color: p.last.c.color,
          copy: true,
          uid: -1,
        };
        p.m.push(copy);
        yield event("ability","故技重施 · 复制"+M[copy.id].n,p,null,{skillName:d[0],detail:d[2]});
        break;
      }
      case 88:
        if (g.old16) yield* loseHand(p, [p.hand.includes(D) ? D : W]);
        yield* hurt(p, p, 1, "技", false, d[0]);
        if (!(yield* evade(q, p, d[0])))
          yield* hurt(p, q, 1, "技", false, d[0]);
        break;
      case 89: {
        for(let i=0;i<2;i++){
          const active=living().filter(x=>x.shield===p.id&&bonusShield(x)>0);
          if(!active.length)break;
          const holder=active.length===1||active.reduce((n,x)=>n+bonusShield(x),0)===2?active[0]:yield* choose(p,"移除护盾 · "+(i+1)+" / 2",active);
          yield* shieldOff(holder);
        }
        if (!(yield* evade(q, p, d[0])))
          yield* hurt(p, q, 1, "技", false, d[0]);
        yield* heal(p);
        let other = yield* choose(
          p,
          "终极圣光 · 回复一名英雄",
          targets(p).filter((x) => x.hp < healLimit(x)),
          (x) => -score(p, x),
        );
        if (other) yield* heal(other, 1, p);
        break;
      }
      case 90:
        if (!(yield* evade(q, p, d[0])))
          yield* hurt(p, q, 1, "技", false, d[0]);
        break;
      case 91:
        if (!(yield* evade(q, p, d[0]))) {
          q.show = true;
          q.revealedBy = p.id;
          q.revealUntil = p.turns + 1;
        }
        break;
      case 92:
        yield* draw(p, g.old58 || g.v581 ? 2 : 1, "追击");
        break;
      case 93:
        p.spirit = true;
        break;
      case 95:
        p.guarded = true;
        break;
      case 98:
        p.hide = true;
        p.skipRest = true;
        break;
      case 99:
        p.unlimited = true;
        if (!g.old19) {
          p.bloodActive = true;
          p.keepBlood = false;
        }
        break;
      case 100:
        if (
          (!g.old17 &&
            !waiting(q) &&
            (g.v581||q.burn != null ||
              living().some((x) => x.delays.includes(q.id)))) ||
          !(yield* evade(q, p, d[0]))
        ) {
          if(g.v581)q.stasisPending=true;else q.stasis = true;
          q.stasisSource = p.id;
        }
        break;
      case 101: {
        let num = p.stack;
        p.songKills = 0;
        if (g.old13) p.stack = 0;
        while (num && !p.dead && targets(p).length) {
          let t = yield* choose(
            p,
            "安魂曲 · 剩余 " + num + " 层契约",
            targets(p),
            x=>score(p,x)+(score(p,x)>0 && x.hp<=num?10-x.hp:0)-Number(ready(x,2)),
          );
          if (!t) break;
          num--;
          if (!g.old13) p.stack = num;
          yield event("soul", "安魂曲 剩余 " + num + " 层", p, t, {
            remaining: num,
            skillName: d[0],
          });
          if (!(yield* evade(t, p, d[0])))
            yield* hurt(p, t, 1, "失去", false, d[0]);
        }
        p.singing = false;
        p.stack = 0;
        break;
      }
      case 102:
        if (!(yield* evade(q, p, d[0]))) {
          p.wall = -2;
          yield* hurt(p, q, 1, "技", false, d[0]);
        }
        break;
      case 103: {
        let c = yield* pickM(
          p,
          showM(p).filter((x) => i === 0 || trick(x)),
          d[0] + " · 选择神秘牌",
        );
        yield* loseM(p, c, !!i);
        if (i === 0) {
          if(!g.old49){
            p.spent++;
            p.played++;
            p.acted=p.usedCard=true;
            g.stats[p.id].secret++;
          }
          yield event("card", name(p) + " 设置火药桶标记", p, q, { card: c, barrel:true });
          if (!(yield* evade(q, p, d[0]))) {
            q.marks = p.id;
            yield event("mark", name(p) + " 给" + name(q) + " 放置火药桶", p, q);
          }
        } else {
          p.orange = true;
          yield* heal(p,1,p,"橘子疗法");
        }
        break;
      }
      case 104:
        yield* loseHand(p, yield* cards(p, 3, "势不可挡 · 弃置三张手牌"), true);
        for (let t of clockwise(p, list))
          if (!(yield* evade(t, p, d[0])))
            yield* hurt(p, t, 1, "技", false, d[0]);
    }
  }
  function* trim(p){
    if(p.shadow)restore(p);
    g.stage="弃牌";
    while(!p.dead && !p.returning){
      if(p.hand.length>handLimit(p))yield* discard(p,false,p.hand.length-handLimit(p));
      else if(p.m.length>mystLimit(p)&&showM(p).length)yield* discard(p,true,Math.min(showM(p).length,p.m.length-mystLimit(p)));
      else break;
    }
  }
  function* discard(p, secret, n = 1) {
    let arr = secret ? showM(p) : p.hand;
    let o = arr.map((c) =>
      secret
        ? option(M[c.id].n, c, -keepValue(p,c), { card: c })
        : option(c, c, g.v581&&g.attr&&c===A&&count(p.hand,A)===1&&p.hand.length>2&&p.hp>1?-2:c === A ? 0 : -1, { hand: c }),
    );
    if (!o.length) return;
    let a = yield* select(
      p,
      "弃置 " + Math.min(n, arr.length) + " 张" + (secret ? "神秘牌" : "手牌"),
      o,
      n,
      n,
      "drop",
    );
    if (secret) {
      if(g.old21){
        yield* revealDrop(p,a);
        for(const c of a)yield* loseM(p,c,true,false);
      }else{
        for(const c of a)remove(p.m,c);
        yield* revealDrop(p,a);
        if(!p.m.length)yield* replenish(p,"secret");

      }
    } else yield* loseHand(p, a, true);
  }
  function* action(p, op) {
    let qs = [];
    if (op.targets) {
      if (op.multi)
        qs = yield* multiple(
          p,
          "选择目标 · " + op.label,
          op.targets.map((o) => ps[o.target]),
          1,
          op.limit || op.targets.length,
          !waiting(p) || (!g.old17 && op.c?.id === 34) ? op.targets : null,
        );
      else {
        let id = yield* ask(p, "选择目标 · " + op.label, op.targets, "aim", 20);
        qs = [ps[id]];
      }
    }
    const q = qs[0];
    switch (op.action) {
      case "slash":
      case "virtual": {
        const whisper=op.action==="virtual";
        if(whisper)p.virtual=true;
        else yield* loseHand(p,[op.hand]);
        yield* slash(p,q,false,false,0,false,whisper?"低语":"",op.hurricane?qs:null);
        break;
      }
      case "asKill":
        yield* spend(p, op.c);
        if(p.hero===95)yield event("ability", "果决", p, q);
        yield* slash(
          p,
          q,
          false,
          false,
          0,
          false,
          "",
          op.hurricane ? qs : null,
          op.c,
        );
        break;
      case "clear": {
        let owner = ps[p.marks];
        p.marks = null;
        const strikeNo=p.hero===96&&!g.old23?countStrike(p):undefined;
        if(strikeNo!==4)p.shots++;
        p.acted = p.usedCard = true;
        yield* loseHand(p, [p.hand.includes(A) ? A : W]);
        yield event("counter", name(p) + " 使用杀清除火药桶", p, null, {
          hand: A, strikeNo,
          why: "清除火药桶",
          owner: owner.id,
        });
        yield* afterPayment(p);
        yield* myst(owner, 1);
        if(strikeNo===4&&!p.dead)yield* fourth(p);
        break;
      }
      case "skill":
        yield* skill(p, op.skill, qs);
        break;
      case "cast":
        yield* cast(p, op.c, qs);
        break;
      case "echoGear":
        delete p.echoGear;
        yield* cast(p, op.c, [], true);
        break;
      case "buy":
        yield* buy(p, op.n);
        break;
      case "recast": {
        let o = showM(p)
          .filter((c) => canRecast(g, p, c))
          .map((c) => option(M[c.id].n, c, (g.ranked&&!g.old56&&p.hero===110?5.5:5) - keepValue(p,c), { card: c }));
        let cs = yield* select(
          p,
          p.hero === 110
            ? "重铸 · 废料回收，可选多张，全部重铸额外摸一张手牌"
            : "重铸 · 选择一张弃置，再摸一张神秘牌",
          o,
          1,
          p.hero === 110 ? o.length : 1,
        );
        let all = cs.length === p.m.length;
        p.recast = p.acted = true;
        // 普通弃置不补牌，重铸统一在展示完毕后补牌。
        for (let c of cs) yield* loseM(p, c, g.old21 && (c.id !== 68 || g.legacy), false);
        yield event(
          "recast",
          name(p) + " 重铸 · " + cs.map((c) => M[c.id].n).join("、"),
          p,
          null,
          { qty: cs.length, cards: cs.map((c) => ({ ...c })) },
        );
        yield* afterPayment(p);
        yield* myst(p, cs.length, false, true);
        if (all && p.hero === 110) yield* draw(p, 1, "废料回收");
        break;
      }
      case "spell":
        p.spell = true;
        yield event("ability", name(p) + " · " + spells[p.s], p, q, {
          spellId: p.s,
          ...(p.s === 1 ? {
            detail: [
              p.burn === null && p.hp < healLimit(p) && "回复 1 点生命",
              !g.attr && stock(p).some(x => x === D || x === W) && "摸一张闪"
            ].filter(Boolean).join("并") || "当前无法回复或摸牌"
          } : {}),
        });
        if (p.s === 0) {
          p.fireNext = false;
          if (!(yield* evade(q, p, "点燃"))) q.burn = p.id;
        }
        if (p.s === 1) {
          yield* heal(p);
          yield* draw(p, 1, "治疗", false, D);
        }
        if (p.s === 2) p.fireNext = true;
        break;
      case "weapon":
      case "armor":
        p.acted = true;
        yield* strip(p, op.action);
        break;
      case "discard": {
        const m =
          showM(p).length &&
          (!p.hand.length ||
            (yield* ask(p, "弃置哪种牌？", [
              option("手牌", 0),
              option("神秘牌", 1,g.v581&&g.attr&&
                (p.hand.length<=rescueCost(p)||p.hand.every(c=>c!==A))&&
                showM(p).some(c=>![21,48].includes(c.id)&&keepValue(p,c)<6)?4:0),
            ])));
        yield* discard(p, m);
        p.acted = true;
        break;
      }
    }
  }
  const stop = () => {
    g.winner = result(ps);
    return !!g.winner;
  };
  // Interrupt only between resolved actions. Chained claims stay inside possess().
  function* resolveClaim(){
    if(!g.old57 && g.pending && !ps[g.pending.by].vessel && !stop())yield* possess();
  }
  function* phase(p) {
    g.stage = g.extra ? "额外出牌" : "出牌";
    if(g.old55 && !g.old27 && p.hero===96 && !p.dead && !p.skipRest && !p.returning && !g.pending){
      const legal=targets(p).filter(t=>canKill(p,t));
      if(!legal.length){
        yield event("dry",name(p)+" · 低语没有合法目标，枪序不变",p);
      }else{
        const nextShot=p.cycle+1;
        const title="低语 · 第 "+nextShot+" 枪 · 选择目标";
        const list=wid(p)===15 ? yield* multiple(p,title,legal,1,Math.min(2,legal.length))
          : [yield* choose(p,title,legal)];
        p.virtual=true;
        yield* slash(p,list[0],false,false,0,false,"低语",list);
        yield* wind(p);
      }
    }
    while (!p.dead && !p.returning && !p.skipRest && !g.pending && !stop()) {
      const opts = actions(p),
        def = aiBest(opts);
      const i = yield {
        kind: "action",
        who: p.id,
        title: "出牌阶段",
        opts,
        def,
        time: 20,
        auto: opts.length - 1,
      };
      const op = opts[i];
      if (!op || op.action === "end") {
        if (!g.manualPassives || (p !== me && !p.acted && !p.usedCard))
          yield event("pass", name(p) + " 结束出牌", p, null, {
            why: "结束出牌",
          });
        break;
      }
      yield* action(p, op);
      yield* wind(p);
      if(g.pending)yield* resolveClaim();
    }
    if (g.old12) ps.forEach((x) => (x.show = false));
    p.fireNext = false;
  }
  function restore(p) {
    for(const x of ps){
      if(x.weapon?.copy)x.weapon=null;
      if(x.armor?.copy)x.armor=null;
    }
    if (p.shadow) {
      for (let x of ps) {
        if (x.weapon?.copy) x.weapon = null;
        if (x.armor?.copy) x.armor = null;
        x.m = x.m.filter((c) => !c.copy);
      }
      if (
        !p.dead &&
        p.hand.length < handLimit(p) &&
        !(p.noD && !p.wild && p.shadow !== A)
      )
        p.hand.push(p.noD && p.wild ? A : p.shadow);
      delete p.echoGear;
      delete p.shadow;
    }
  }
  function* turn(p,extra=false) {
    try {
      yield* runTurn(p,extra);
    } finally {
      if (!g.old19 && p.hero === 99 && p.bloodActive && (!g.v581||!extra||p.keepBlood)) {
        p.unlimited = p.bloodActive = !!p.keepBlood && !p.dead;
        p.keepBlood = false;
      }
      for (const x of ps)
        if (
          x.show &&
          x.revealedBy === p.id &&
          (p.turns >= x.revealUntil || p.dead)
        ) {
          x.show = false;
          delete x.revealedBy;
          delete x.revealUntil;
        }
    }
  }
  function* runTurn(p,extra) {
    g.active = p.id;
    g.turn++;barrelCount=0;
    g.stage = "准备";
    g.extra = extra;
    for (let x of ps) x.wounded = false;
    reset(p);
    const regular=!g.v581||!extra;
    if(regular){
    p.turns++;
    if(g.v581)p.stasis=false;
    p.guarded = p.hide = p.untouch = false;
    if(p.wall!==-2)p.wall = -1;
    p.spirit = false;
    if (g.old19 && p.keepBlood) {
      p.keepBlood = false;
      p.ult = false;
    }
    if (p.stasis) {
      g.stage = "结束";
      if (!g.old17 && p.burn != null) {
        p.burn = null;
        yield event("block", "调和命运 · 躲过点燃", p);
      }
      p.stasis = false;
      yield event("turn", name(p) + " 跳过此回合", p);
      return;
    }
    }
    yield event("turn", name(p) + "的回合", p);
    if(regular){
    if (p.hero === 104 && (g.old12 || p.turns > 1) && !p.harmed)
      yield* restoreShield(p,"熔岩护盾");
    for (let { id: i } of clockwise(
      p,
      p.repeat.splice(0).map((id) => ps[id]),
    ))
      if (!ps[i].dead) {
        yield event("ability", name(p) + " · 绝念斩", p, ps[i], {
          skillName: "绝念斩",
          detail: H[93].skills[2][2],
        });
        yield* hurt(p, ps[i], 1, "技", false, "绝念斩");
        if (stop()) return;
      }
    // Each charge stays visible through pre-damage prompts, even with repeated targets.
    for (const target of clockwise(p, p.delays.map(id=>ps[id]))) {
      if(g.v581&&p.dead)break;
      let pending=true;
      const expire=()=>{
        if(!pending)return;
        pending=false;
        remove(p.delays,target.id);
      };
      if(target.dead){expire();continue}
      if(!g.old17 && protectedNow(target)){
        expire();
        yield event("block", "不可选定 · 躲过幻愈酒馆", target);
      }else{
        yield* hurt(p,target,1,"秘",false,M[34].n,false,false,expire);
        expire();
      }
      if(stop())return;
    }
    if(g.pending)yield* resolveClaim();
    if (p.dead || p.returning || g.pending) return;
    }
    if(!extra)g.stage = "摸牌";
    if (!extra && !p.skipDraw && !g.attr) {
      const dh=+!!p.lessHand,dm=+!!p.lessMyst;
      p.lessHand=p.lessMyst=false;
      if (p.hero === 106 && p.first) {
        p.first = false;
        yield event("ability", "巨神之力", p, null, { skillName: "巨神之力" });
        if (
          yield* ask(p, "巨神之力", [
            option("手牌补至 "+(capacity(p)-dh)+" 张", 0, g.ranked&&!g.old56&&(p.hand.length<=2||p.m.length>=3&&p.hand.length<5)?6:0),
            option("神秘牌补至 "+(4-dm)+" 张", 1, 3),
          ])
        )
          yield* myst(p, Math.max(0, 4 - dm - p.m.length), false, false, "巨神之力");
        else yield* draw(p, Math.max(0, capacity(p) - dh - p.hand.length), "巨神之力");
      } else {
        yield* draw(
          p,
          (p.hero === 91 ? (p.hand.length + p.m.length ? 3 : 4) : 2)-dh,
        );
        if(!dm && !g.old46 && !g.attr && !stop()){
          yield* myst(p,1,false,false,"阶段神秘牌");
          if(g.pending)yield* resolveClaim();
          if(stop() || p.dead || p.returning || g.pending)return;
        }
      }
      p.first = false;
    } else if (!extra && p.skipDraw) yield event("turn", "跳过摸牌阶段", p);
    p.skipDraw = false;
    const wasSkipped = p.skipPlay;
    p.skipPlay = false;
    if(!wasSkipped)yield* wind(p);
    if(g.pending)yield* resolveClaim();
    if (!wasSkipped) yield* phase(p);
    else yield event("turn", "跳过出牌阶段", p);
    if (stop() || p.dead || p.returning || g.pending) {
      restore(p);
      return;
    }
    yield* trim(p);
    restore(p);
    if(regular)p.harmed = false;
    g.stage = "结束";
    if (p.dead || p.returning || stop()) return;
    if(regular&&p.stasisPending){p.stasisPending=false;p.stasis=true;yield event("block",name(p)+" 进入不可选定状态",p)}
    if (regular&&p.hero === 106) yield* myst(p, 1, false, false, "凝汇");
    if (p.dead || p.returning || stop()) return;
    if (regular && p.burn !== null) {
      let b = ps[p.burn];
      p.burn = null;
      if (!g.old17 && protectedNow(p))
        yield event("block", "不可选定 · 躲过点燃", p);
      else yield* hurt(b, p, 1, "点燃");
    }
    if(g.pending)yield* resolveClaim();
    if (!p.dead && !p.returning && !stop() && regular && p.debt === p.turns) {
      p.debt = 0;
      yield* hurt(null, p, p.hp, "失去", false, "邪能契约");
    }
    if (
      !p.dead &&
      !p.returning &&
      !stop() &&
      g.attr &&
      !p.acted &&
      !wasSkipped
    ) {
      yield event("ability", "消耗战 · 未行动", p);
      yield* hurt(null, p, 1, "消耗");
    }
    if(!g.old54 && p.hero===98&&!p.dead&&!p.returning&&!p.usedCard&&!stop()){
      p.hide=true;
      yield event("ability","游击队",p,null,{skillName:"游击队"});
    }
  }
  function* teleport() {
    const options = living().filter((p) => (g.old30 || p.id !== g.active) && ready(p, 3) && !p.stasis);
    if (!options.length) return;
    let bots = options
      .filter((p) => p.id && (near(p, A) || p.m.length))
      .filter(() => rand() < 0.34);
    let race = bots.length ? Math.floor(2900 + rand() * 2050) : 5000;
    let who =
      options.includes(me) &&
      (yield* yes(
        me,
        "传送 · " +
          name(ps[g.active]) +
          " 的回合已结束，立即获得额外回合？",
        near(me, A) ? 1 : -1,
        5,
        "传送",
        { race, spellPrompt: 3, source: g.active },
      ))
        ? me
        : pick(bots);
    if (!who) return;
    who.spell = true;
    g.extra = true;
    g.active = who.id;
    if(!g.old27){
      yield event("ability",name(who)+" 发动传送",who,null,{spellId:3});
      yield* turn(who,true);
      who.spent=who.more=0;
      if(!stop()&&!g.pending&&g.stage==="结束"){
        yield event("endTurn",name(who)+" 的回合结束",who);
      }
      g.extra=false;
      return;
    }
    reset(who);
    yield event("ability", name(who) + " 发动传送", who, null, { spellId: 3 });
    barrelCount=0;yield* phase(who);
    if(!stop()&&!g.pending)yield* trim(who);
    restore(who);
    who.spent = 0;
    who.more = 0;
    g.extra = false;
  }
  function* possess() {
    const p=ps[g.pending.by], base=structuredClone(p);
    if(p.dead){g.pending=null;return}
    const interrupted={active:g.active,extra:g.extra,stage:g.stage};
    g.extra=true;g.active=p.id;
    try {
      while(g.pending){
        const {seat,loot}=g.pending;
        g.pending=null;
        Object.assign(p,loot,{body41:base,hp:1,vessel:true,vesselSeat:seat,returning:false,skipRest:false,
          guarded:false,hide:false,untouch:false,spirit:false,stasis:false,unlimited:false});
        reset(p);
        yield event("ability","佛耶戈附身"+name(p),p);
        yield* phase(p);
        restore(p);
        const discard=[...p.hand,...p.m,p.weapon,p.armor].filter(Boolean);
        p.m=[];p.hand=[];p.weapon=p.armor=null;
        if(discard.length)yield* revealDrop(p,discard);
      }
    }finally{
      const {kills,threat}=p;
      for(const k of Object.keys(p))delete p[k];
      Object.assign(p,base,{kills,threat});
      if(g.old57)g.extra=false;
      else Object.assign(g,interrupted);
    }
    yield event("ability","佛耶戈回归本体",p);
  }
  function buildAffinity(p,i,spell){
    // Modest weights leave room for the seeded variety in aiBest.
    const runesByHero={87:[2,3],88:[1,2],89:[0,2],90:[2,3],91:[3,1],92:[2,3],93:[1,2],
      94:[3,2],95:[2,4],96:[3,1],98:[4,3],99:[1,3],100:[3,2],101:[0,1],
      102:[3,2],103:[2,3],104:[1,0],105:[2,3],108:[2,3],109:[4,1],110:[4,3],111:[2,0],120:[2,3]};
    const preferred=spell ? ([92,93,96,99,120].includes(p.hero)?[3,2]:
      [89,101,104,109].includes(p.hero)?[1,2]:p.role===R?[0,2]:[2,1]) : runesByHero[p.hero];
    return preferred?.[0]===i ? .23 : preferred?.[1]===i ? .16 : 0;
  }
  g.stage = "选将";
  // The public draft queue is independent of the clockwise turn order.
  const order = g.legacyDraft ? route(g.boss) : g.shuffle(ps);
  g.draftOrder = order.map((p) => p.id);
  for (let p of order) {
    let choices = herb
      .filter((h) => (!g.old22 || h.id!==120) && !ps.some((x) => x.hero === h.id))
      .map((h) => option(h.n, h.id, 0, { hero: h.id }));
    p.hero = yield* ask(p, "选择英雄", choices, "hero", 30);
    p.fixedShield = +(p.hero===104);
    p.v581=!!g.v581;
    p.v582=!!g.v582;
    p.wild = p.role === B || (!g.v581 && p.hero === 95);
    log((p.id === 0 ? "你" : "其他玩家") + "选择了" + name(p));
  }
  for (let p of order) {
    if (p.hero !== 106)
      p.r = yield* ask(
        p,
        "选择符文",
        runes.map((s, i) => option(s, i,waiting(p)?0:buildAffinity(p,i,false))),
        "rune",
        15,
      );
    else p.r = 0;
    p.s = yield* ask(
      p,
      "召唤师技能",
      spells.map((s, i) => option(s, i,waiting(p)?0:buildAffinity(p,i,true))),
      "spell",
      15,
    );
    if(g.v581){
      p.hp=maxLife(p);
      if(capacity(p)===7&&!p.wild)p.seventh=yield* ask(p,"主宰 · 第七张手牌",[option("杀",A,[92,93,99].includes(p.hero)?2:0),option("闪",D,1)],"seventh",15);
    }
    if (p.hero === 98)
      p.m = range(mystLimit(p)).map((i) => ({
        id: 97,
        uid: 2000 + i,
        owner: p.id,
        color: "混",
      }));
  }
  g.stage = "起手牌";
  if(g.v581)for(const p of order)if(rune(p,g.v582?1:2))p.m.push(takeMystery(g.v582?"主宰":"巫术"));
  for (let p of order) yield* draw(p, capacity(p)===7||(p.v582&&rune(p,1))?5:g.openingCount ?? 4, "起手牌", true);
  yield event("start", "执政官先手 · " + name(boss), boss);

  let seat = g.boss;
  while (!stop()) {
    g.normalSeat = seat;
    let p = ps[seat];
    if (!p.dead) {
      yield* turn(p);
      if (stop()) break;
      if (!g.pending && g.stage === "结束") {
        p.spent = 0;
        p.more = 0;
        yield event("endTurn", name(p) + " 的回合结束", p);
        yield* teleport();
      }
      if (g.pending && !stop()) yield* possess();
    }
    seat = (seat + 1) % 5;
    if (seat === g.boss) g.round++;
  }
  g.finished = true;
  g.stage = "终局";
  return g.winner;
}
