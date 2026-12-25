// One notebook per seat. The only shared inputs are publicly resolved actions.
// Evidence is a tendency toward attacking (+) or protecting (-) the governor.
const clamp=(n,limit)=>Math.max(-limit,Math.min(limit,n));
const hostileCards=new Set([4,10,16,36,40,53,55,62,75]);
export function notebook(observer,governor){
  const evidence=new Map(), attacks=new Map(), aid=new Map();
  const read=id=>evidence.get(id)||0;
  function observe(actor,target,intent){
    if(actor==null||target==null||actor===target||actor===governor||!intent)return;
    const own=target===observer;
    const bias=target===governor?1:-clamp(read(target)/4,.72);
    if(own){
      const history=intent>0?attacks:aid;
      history.set(actor,Math.min(4,(history.get(actor)||0)+Math.abs(intent)));
    }
    if(!bias)return;
    // Recent contradictory actions matter more than an early show of loyalty.
    const prior=read(actor),delta=intent*bias;
    evidence.set(actor,clamp(prior*(prior*delta<0 ? .57 : .94)+delta,6));
  }
  return {read,observe,personal:id=>clamp((attacks.get(id)||0)*.5-(aid.get(id)||0)*.7,2)};
}

export function publicIntent(fx,data){
  if(fx==="slash")return data.hired?0:1.65;
  if(fx==="revive")return -2.6;
  if(fx==="heal"&&data.num>0)return -1.1;
  if(fx==="ability"&&data.shieldGain)return -1.2;
  if(fx==="ability" && data.spellId===0)return 1.6;
  if(fx==="mark")return 1.1;
  if(fx==="card" && data.wardRoot)return data.wardProtect?-1.45:1.45;
  if(fx==="card" && !data.barrel && !data.converting && hostileCards.has(data.card?.id))
    return data.recipients?.length>1 ? .72 : 1.25;
  return 0;
}

export function coverMode({role,trait,round,alive,hp,governorHp,exposure,identified,underFire,fatigue}){
  if(fatigue || alive<=2 || governorHp<=0)return "";
  if(role==="潜客")return alive>=4 && governorHp>=3?"balance":"protect";
  if(role!=="反派" || alive<4 || governorHp<=2 || hp<=1 || exposure>=1 || underFire)return "";
  if(round===1 && trait!=="激进")return "wait";
  if(round<=2 && identified && ["谋略","谨慎","投机"].includes(trait))return "wait";
  return "";
}
