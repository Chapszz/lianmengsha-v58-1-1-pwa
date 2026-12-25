// Seating is a view concern. Rules and the score are always resolved in initiator order.
export const gestures = ["石头", "剪刀", "布"];
export function duelSeats(a) {
  const flipped = a.target === 0;
  return {
    north: { id: flipped ? a.who : a.target, play: flipped ? a.left : a.right },
    south: { id: flipped ? a.target : a.who, play: flipped ? a.right : a.left },
    result: flipped ? -a.verdict : a.verdict,
  };
}
export function handSign(move, red = false) {
  return (
    '<img class="signArt" draggable="false" aria-hidden="true" alt="" src="./art/duel' +
    Number(red) +
    move +
    '.png">'
  );
}
const sparks = () =>
  Array.from(
    { length: 20 },
    (_, k) =>
      '<i style="--angle:' +
      18 * k +
      "deg;--range:" +
      (130 + (k % 3) * 35) +
      'px"></i>',
  ).join("");
export function reveal(a, label, ms, icon = () => "") {
  if (a.target == null) {
    return (
      '<div class="duel dice" style="--run:' +
      ms +
      'ms"><div class="duelTitle">' +
      label(a.who) +
      ' · 抽奖机器人</div><div class="diceBox">' +
      [a.left, a.right]
        .map(
          (v, i) =>
            '<div class="die" style="--spin:' +
            (i ? -1 : 1) +
            '"><div class="hiddenMove">?</div><div class="shownMove">' +
            handSign(v, i === 1) +
            "<b>" +
            "" +
            "</b></div></div>",
        )
        .join("") +
      '</div><strong class="scoreText">' +
      ["神秘牌 ×4", "神秘牌 ×2　手牌 ×2", "手牌 ×4", "手牌 ×1"][a.verdict] +
      "</strong></div>"
    );
  }
  const { north, south, result } = duelSeats(a);
  const row = (seat, isTop) =>
    '<div class="duelist ' +
    (isTop ? "north" : "south") +
    '" data-id="' +
    seat.id +
    '"><div class="fighter">' +
    label(seat.id) +
    '<b class="shownMove">' +
    "" +
    '</b></div><div class="strike"><div class="hiddenMove">' +
    handSign(0, isTop) +
    '</div><div class="shownMove">' +
    handSign(seat.play, isTop) +
    "</div></div></div>";
  let score = a.why || "判定",
    updated = "";
  if (a.why?.startsWith("傲慢赌徒")) {
    const pts = (score.match(/\d+/g) || ["0", "0"]).map(Number).slice(0,2);
    if (a.target === 0) pts.reverse();
    score = "傲慢赌徒　·　"+(score.split("·")[1]||"共三局");
    updated =
      '<div class="tally"><span class="hiddenMove">' +
      pts[0] +
      " ∶ " +
      pts[1] +
      '</span><span class="shownMove">' +
      (pts[0] + (result > 0 ? 1 : 0)) +
      " ∶ " +
      (pts[1] + (result < 0 ? 1 : 0)) +
      "</span></div>";
    updated =
      '<div class="points">' +
      label(south.id) +
      updated +
      label(north.id) +
      "</div>";
  }
  let win = !result
    ? "平局"
    : south.id === 0
      ? result > 0
        ? "你赢了"
        : "对手胜出"
      : label(result > 0 ? south.id : north.id) + " 胜";
  return (
    '<div class="duel" style="--run:' +
    ms +
    'ms"><div class="duelTitle">' +
    icon(a.why?.split(" ")[0] || "判定") +
    " " +
    score +
    "</div>" +
    row(north, true) +
    row(south, false) +
    updated +
    '<div class="clash">' +
    sparks() +
    '</div><strong class="scoreText">' +
    win +
    "</strong></div>"
  );
}
