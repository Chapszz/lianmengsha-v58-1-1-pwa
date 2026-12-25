// Bounded search over public combat information and the acting hero's resources.
// Never accept the game object, the pile or an opponent's hand here.
export function bestAttackLine(self, target, cards) {
  const start={
    hp:target.hp, shield:target.shield, armor:target.armor, empty:target.empty, dodges:target.dodges,
    range:self.range, attack:self.attack, weapon:self.weapon, shots:self.shots,
    remaining:self.remaining, energy:self.energy, ammo:self.ammo, twin:self.twin,
    boost:self.boost, marked:target.marked, cycle:self.cycle, flash:target.flash,
    cost:0, gain:0, used:0, faith:1, usedWeapon:false
  };
  let best=null, budget=190;
  // Collapse identical choices, keeping separate copies when both could be used.
  const actions=cards.filter(c=>c.allowed).sort((a,b)=>a.priority-b.priority).slice(0,13);
  function search(state,path) {
    if(budget--<=0 || path.length>=4)return;
    const tried=new Set();
    for(const [i,a] of actions.entries()){
      if(state.used&(1<<i) || tried.has(a.key) || a.energy>state.energy)continue;
      const card=a.fuel||a.op?.c;
      if(card && path.some(prev=>(prev.fuel||prev.op?.c)===card))continue;
      tried.add(a.key);
      const s={...state};
      if(!a.repeat)s.used|=1<<i;
      s.energy-=a.energy;
      s.cost+=a.cost;
      if(self.hero===92 && a.secret)s.remaining++;
      let damage=0,slash=false,uncertain=false;
      switch(a.kind){
        case "barrel":if(s.marked)continue;s.marked=true;break;
        case "mana":
          if(s.energy>0&&self.hero!==92)continue;
          s.energy++;break;
        case "weapon":
          if(s.usedWeapon || s.attack>a.attack && a.id!==77)continue;
          s.weapon=a.id;s.attack=a.attack;s.range=a.range;s.usedWeapon=true;
          if(a.id===77)s.remaining=Infinity;
          break;
        case "forge":
          if(!s.weapon)continue;
          if(s.range<target.distance)s.range++;else s.attack++;
          break;
        case "disarm":
          if(s.empty)continue;
          s.dodges=0;s.empty=true;break;
        case "strip":
          if(!s.armor&&!s.shield)continue;
          s.armor=0;s.shield=0;break;
        case "power":
          if(s.boost || self.hp<=2)continue;
          s.boost=1;break;
        case "double":
          if(s.twin || s.dodges!==1 || s.flash || s.armor===8)continue;
          s.twin=true;break;
        case "direct": damage=a.amount;break;
        case "strike":{
          if((!a.converted&&!s.ammo) || s.remaining<=0 || s.range<target.distance || !target.attackable)continue;
          if(!a.converted)s.ammo--; s.shots++;s.remaining--;slash=true;
          const fourth=[96,99].includes(self.hero)&&++s.cycle===4;
          if(fourth)s.cycle=0;
          if(fourth && self.hero===96)s.remaining++;
          const ignores=s.weapon===24 || self.pierce;
          const need=s.twin || (fourth&&self.hero===99)?2:1;
          damage=s.attack+s.boost+Number(fourth)+Number(self.hero===93&&s.shots===2)+Number(s.weapon===44&&s.empty);
          if(s.dodges>=need){
            s.dodges-=need;
            s.gain+=.55*need;
            damage=0;
            if(s.twin)s.cost+=5;
          }else if(s.armor===8 && !ignores)uncertain=true;
          s.boost=0;s.twin=false;
          break;
        }
      }
      if(damage && s.flash){s.flash=false;damage=0;s.gain+=.65}
      if(damage && s.armor===38 && !(slash&&(s.weapon===24||self.pierce)))damage=1;
      if(damage && s.marked){damage++;s.marked=false}
      if(uncertain)s.faith*=.65;
      const absorbed=Math.min(s.shield,damage);
      s.shield-=absorbed;s.hp-=damage-absorbed;
      if(slash && damage && s.weapon===61)s.gain+=Math.min(self.missing,damage)*.6;
      const route=path.concat(a);
      const lethal=s.hp<=0;
      const priority=target.priority+Math.min(1.5,target.threat*.15);
      const utility=((start.hp-Math.max(0,s.hp))*2+(start.shield-s.shield)*.85+
        (lethal?(target.revive?3:10):0)+s.gain)*s.faith-s.cost+priority;
      if(damage && (!best || best.utility<utility))best={utility,lethal,route};
      if(!lethal && budget>0)search(s,route);
    }
  }
  search(start,[]);
  return best;
}
