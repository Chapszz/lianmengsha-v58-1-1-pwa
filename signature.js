import { H, M } from "./data.js";
import { spots } from "./scene.js";
import { say, sample } from "./sound.js";

// Each motif has a different projectile, trail, colour and burst.
const palettes = {
  87: ["d593ff", "mirror", 3],
  88: ["ff325e", "blade", 8],
  89: ["fff29b", "light", 6],
  90: ["83dcff", "blade", 6],
  91: ["ffaa31", "cards", 3],
  92: ["5acbff", "bolt", 2],
  93: ["40cbff", "wind", 2],
  94: ["ffc353", "lance", 5],
  95: ["aedfff", "lance", 3],
  96: ["ffbd46", "rose", 4],
  98: ["a9ed52", "spore", 8],
  99: ["bfff39", "wind", 5],
  100: ["ffdc78", "bell", 3],
  101: ["49ffe2", "soul", 7],
  102: ["fabc43", "sand", 6],
  103: ["ff862f", "ember", 9],
  104: ["ff6134", "rock", 7],
  105: ["39ffc7", "blade", 1],
  106: ["8f94ff", "orbit", 4],
  108: ["ff91df", "star", 5],
  109: ["859aff", "arc", 4],
  110: ["ffbf64", "cog", 8],
  120: ["73e3ff","wind",3],
  111: ["6affa9", "light", 3],
};
const glyphs = {
  mirror: "M0 -48L23 0 0 48 -23 0Z M0 -27L12 0 0 27 -12 0Z",
  blade: "M-49 0L20 -7 53 0 19 7Z M-29 -16L-22 0 -29 16 -36 0Z",
  light: "M0 -52L6 -7 51 0 6 6 0 52 -6 6 -51 0 -6 -7Z",
  cards: "M-22 -35H22V35H-22Z M0 -20L14 0 0 20 -14 0Z",
  bolt: "M-68 2L5 -7 44 0 5 7Z",
  wind: "M-21 -51Q62 0 -21 51Q26 0 -21 -51Z",
  lance: "M-59 0L-8 -4 -13 -13 55 0 -13 13 -8 4Z",
  rose: "M0 0C-40 -42 40 -42 0 0C42 -40 42 40 0 0C40 42 -40 42 0 0C-42 40 -42 -40 0 0Z",
  spore:
    "M-36 4Q-27 -47 0 -39Q29 -45 36 4Q0 12 -36 4M-11 11H11L16 31Q0 37 -16 31Z",
  bell: "M-30 18Q-23 10 -22 -9Q-19 -37 0 -34Q19 -37 22 -9Q23 10 30 18Z M-8 25Q0 42 8 25Z",
  soul: "M-53 -17Q-22 3 -10 -16C23 -45 48 -3 22 17Q0 35 -48 19L-21 13Z M-4 -10L10 -4 0 2Z M13 -4L26 -12 23 0Z",
  sand: "M-39 21L0 -38 39 21Z M-18 13L0 -14 18 13Z",
  ember: "M-44 8Q-14 -7 -20 -30C38 -28 47 20 11 28Q-22 32 -44 8Z",
  rock: "M-38 -9L-15 -33 24 -20 38 13 6 34 -28 22Z M-15 -33L4 7 38 13 4 7 -28 22Z",
  orbit: "M-53 16Q12 -34 50 -18Q26 14 -53 16M-39 12Q12 -18 39 -13Q14 5 -39 12",
  star: "M0 -45L12 -13 43 -12 18 8 26 39 0 21 -26 39 -18 8 -43 -12 -12 -13Z",
  arc: "M16 -49L-27 8 -4 5 -18 46 30 -11 6 -9Z",
  cog: "M-9 -37H9L12 -24 24 -27 31 -18 24 -7 37 -4V8L23 12 28 23 18 31 7 24 4 37H-9L-13 23 -26 28 -32 17 -23 6 -37 3V-9L-22 -13 -27 -26 -17 -31 -8 -23Z M-13 0A13 13 0 1 0 13 0A13 13 0 1 0 -13 0",
};
export function configureCue(a) {
  const h = H[a.hero];
  if (!h) return;
  let skill = a.skillName;
  if (a.fx === "ability")
    skill ??= h.skills.find((s) => a.text.includes(s[0]))?.[0];
  if (a.fx === "draw" && !a.transfer && a.why !== "巨神之力")
    skill =
      h.skills.find((s) => s[0] === a.why)?.[0] ||
      (a.hero === 91 && a.why === "摸牌"
        ? "老千"
        : a.hero === 108 && a.why === "折跃"
          ? "巧手"
          : "");
  if (a.fx === "plant") skill = "种蘑菇";
  if (a.fx === "recast" && a.hero === 110) skill = "废料回收";
  if (a.fx === "slash" && a.hero === 99 && a.four) skill = "双重打击";
  if(a.windSlash)skill="斩钢闪";
  if (a.fx === "slash" && a.virtual) skill = "低语";
  if (a.fx === "block" && a.hero === 105 && a.text.includes("免疫"))
    skill = "天灵";
  if (a.fx === "ability" && a.text.includes("佛耶戈附身")) {
    a.possess = true;
    skill = "君命";
  }
  if (skill) {
    a.skillName = skill;
    a.detail =
      H[a.possess ? 105 : a.hero].skills.find((s) => s[0] === skill)?.[2] ||
      a.detail;
  }
}
export function voiceEvent(a) {
  if (a.heard) return;
  a.heard = true;
  const { hero: h, victim: t, fx, skillName: n } = a;
  if (fx==="judgeWin" || a.as || a.fromSecret) say(h,"随机牌");
  const gear=fx==="card"&&!a.barrel&&["武器","防具"].includes(M[a.card?.id]?.type)?a.card.id:a.acquired?a.gear:0;
  if (fx==="card" && !gear && a.card && !a.text.includes("设置火药"))say(h,"随机牌");
  if(fx==="hit" && t && (!a.loss || a.requiem)) {
    say(t,"受伤时");
    if(a.zoeWitness)say(108,"龙王受伤时");
  }
  if(a.barrelNo){sample("barrel41");return say(103,a.barrelNo===1?"火药触发造成额外伤害时":"连桶"+Math.min(4,a.barrelNo));}
  if (fx==="draw" && ["追击","废料回收","护卫","巨神之力"].includes(a.why)) return;
  if (fx==="draw" && n==="光芒四射" && !a.ordinary) return;
  if (fx === "death") {
    say(t, "阵亡时", true);
    if(a.zoeWitness)say(108,"龙王阵亡时");
    if (a.refresh) say(92, "大招获得刷新时", true);
    if (h === 105) say(h, "击杀英雄时", true);
    if (a.songKill)
      say(
        101,
        [
          "",
          "2号大招造成首次击杀时",
          "2号大招造成第2次击杀时",
          "2号大招造成第三次死亡时",
        ][a.songKill],
        true,
      );
    return;
  }
  if (!h) return;
  if(h===96 && (fx==="slash" || a.hand==="杀")){
    say(h,"每第"+a.strikeNo+"次杀",true);
    return;
  }
  if (fx === "slash" || a.hand === "杀")
    say(h,
      h===93 ? (fx==="slash" ? "永恩每第"+(a.strikeNo===2?2:1)+"次使用杀" : "打出杀时") :
      h===120 && a.windSlash ? "1号技能发动时" : /^使用杀死?时$/);
  if (a.hand === "闪") return say(h, /^(打出|使用)闪时$/);
  if (a.owner != null) say(103, "火药被抵消掉时");
  if (fx === "hit") {
    if (h === 98 && a.cause?.includes("蘑菇")) say(h, "蘑菇牌造成伤害时");
    const other =
      { 89: "光辉女郎", 106: "铸星龙王", 88: "不祥之刃", 91: "卡牌大师" }[t] ||
      H[t]?.n;
    say(h, "对" + other + "造成伤害时");
    return;
  }
  if (gear) {
    const item=M[gear];
    if(!item.atk)say(h,"装备防具时");
    else if(h===90 && gear===59 || h===96 && ["卢安娜的飓风","夺萃之镰","饮血剑"].includes(item.n))say(h,"装备"+item.n+"时");
    else say(h,h===103?/^装备武器/:"装备武器时");
  }
  if (fx === "card" && h === 94 && a.card?.id === 36) say(h, "使用【强攻】时");
  if(fx==="draw" && h===90 && a.triggerType)
    return say(h,"1号技能用"+a.triggerType+"牌发动时");

  if (a.layers)
    return say(
      h,
      a.layers > 4 ? /^契约[1-4]层时$/ : "契约" + a.layers + "层时",
    );
  if (a.windSlash || !n || fx === "soul") return;
  if (a.possess) return say(105, "2号技能发动时");
  if (n === "天灵") return say(h, "被黑色神秘牌作为目标时");
  if (n === "枪火谈判")
    return say(h, a.text.includes("引爆") ? "火药触发造成额外伤害时" : "放置火药时");
  if (n === "星体束缚") {
    if (a.attack) say(h, "跳过别人摸牌阶段时");
    if (a.spell) say(h, "跳过别人出牌阶段时");
    return;
  }
  if (n === "调和命运") return say(h, "发动大招时");
  if (n === "绝念斩") return say(h, "3号技能发动时");
  if (n === "老千")
    return say(
      h,
      a.qty === 4 ? "1号技能发动摸4张牌时" : "1号技能发动摸三张牌时",
    );
  if (n === "巧手") return say(h, a.ordinary ? "神秘牌打完时" : "手牌打完时");
  if (n === "光芒四射") return !a.shatter && say(h, "2号技能生效后摸牌时");
  if (n === "种蘑菇") return say(h, /^2号技能发动时版本/);
  if (n === "艾欧尼亚热诚" || n === "契约") return;
  const i = n === "死亡莲华" ? 3 : H[h].skills.findIndex((s) => s[0] === n) + 1;
  say(
    h,
    new RegExp("^(发动" + i + "号技能时|" + i + "号(技能|大招)发动时)$"),
    H[h].skills.some((s) => s[0] === n && s[1] === "大招"),
  );
}
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
function seal(kind, n) {
  return (
    '<svg viewBox="-90 -90 180 180"><g class="whirl">' +
    repeat(
      n,
      (i) =>
        '<path transform="rotate(' +
        (i * 360) / n +
        ') translate(54) scale(.42)" fill-rule="evenodd" d="' +
        glyphs[kind] +
        '"/>',
    ) +
    '</g><path fill-rule="evenodd" d="' +
    glyphs[kind] +
    '"/></svg>'
  );
}
function angel() {
  return (
    '<svg class="wingPair" viewBox="-205 -130 410 260">' +
    [-1, 1]
      .map(
        (sign) =>
          '<g transform="scale(' +
          sign +
          ' 1)">' +
          repeat(
            7,
            (i) =>
              '<path transform="rotate(' +
              i * 8 +
              ' 12 20)" d="M10 20 Q54 -41 92 -47 Q151 -65 190 -120 Q175 -47 102 -28 Q50 -15 10 20Z" opacity="' +
              (1 - i * 0.075) +
              '"/>',
          ) +
          "</g>",
      )
      .join("") +
    '<ellipse cy="-76" rx="62" ry="13" fill="none" stroke-width="6"/><path d="M0 -48L10 0 45 10 10 19 0 71 -10 19 -45 10 -10 0Z"/></svg>'
  );
}
export function heroFX(a, g) {
  if (!a.angel && !a.skillName) return "";
  const profile = palettes[a.possess ? 105 : a.hero];
  if (!profile) return "";
  const [color, kind, n] = profile,
    [x, y0] = spots[a.who],
    y = y0 - 91;
  const to = a.recipients?.length ? a.recipients : [a.target ?? a.who];
  return to
    .map((id) => {
      const [tx, ty0] = spots[id],
        ty = ty0 - 91,
        d = Math.hypot(tx - x, ty - y),
        rad = Math.atan2(ty - y, tx - x);
      const move = d > 10 && !a.shatter,
        beam = ["light", "bolt", "lance", "arc"].includes(kind);
      const from = move
        ? '<div class="sigPath" style="width:' +
          d +
          "px;transform:rotate(" +
          rad +
          'rad)">' +
          (beam
            ? repeat(
                kind === "bolt" ? 2 : 1,
                (i) => '<i class="laser" style="--j:' + i + '"></i>',
              )
            : "") +
          repeat(
            kind === "soul" ? 8 : kind === "blade" ? 4 : 3,
            (i) =>
              '<div class="sigShot" style="--j:' +
              i +
              ";--lift:" +
              (i % 2 ? 1 : -1) * (i ? 15 + i * 7 : 0) +
              'px">' +
              (i && kind === "soul"
                ? "<i></i>"
                : '<svg viewBox="-60 -60 120 120"><path fill-rule="evenodd" d="' +
                  glyphs[kind] +
                  '"/></svg>') +
              "</div>",
          ) +
          "</div>"
        : "";
      return (
        '<div class="signature sig-' +
        kind +
        (a.shatter ? " shattering" : "") +
        '" style="--tone:#' +
        (a.angel ? "ffdf86" : color) +
        ";--lag:" +
        (move ? 570 : 0) +
        "ms;left:" +
        x +
        "px;top:" +
        y +
        'px">' +
        from +
        '<div class="impact" style="left:' +
        (tx - x) +
        "px;top:" +
        (ty - y) +
        'px">' +
        (a.angel ? angel() : seal(kind, n)) +
        repeat(
          16,
          (i) =>
            '<i style="--spin:' +
            i * 22.5 +
            "deg;--travel:" +
            (80 + (i % 5) * 18) +
            'px"></i>',
        ) +
        "</div></div>"
      );
    })
    .join("");
}
