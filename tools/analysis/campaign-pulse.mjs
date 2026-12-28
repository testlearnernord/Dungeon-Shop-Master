import {appendFileSync,closeSync,openSync} from "node:fs";
import {monsterLevel} from "../../src/game/monsterProgression.ts";

// Claim a fresh output once per invocation, not once per matrix scenario.
export function initializePulse(path="campaign-pulse.jsonl"){
  closeSync(openSync(path,"wx"));
  return (initial,mode,treatment,seed)=>createPulse(initial,mode,treatment,seed,path);
}

export function createPulse(initial,mode,treatment,seed,path="campaign-pulse.jsonl"){
  const starters=new Set(initial.adventurers.map(h=>h.id));
  let modes={},maxLevel=1,active=0,samples=0;
  function sample(s){
    samples++;
    for(const {world} of s.dungeonWorlds)for(const m of world.monsters??[]){
      modes[m.mode]=(modes[m.mode]??0)+1;
      if(m.mode==="ENGAGED"||m.mode==="CHASING")active++;
      for(const xp of m.packXp??[])maxLevel=Math.max(maxLevel,monsterLevel(xp));
    }
  }
  function finish(s,snapshot,metrics,deepest){
    const heroes=s.adventurers.filter(h=>h.status!=="dead");
    const {salesUnits,salesRevenue,servedCustomers,wholesaleSpent,buybackGold,commissionDemand,
      craftedUnits,eventTypes,encounterOutcomes,deathCauses,failedCheckout}=metrics;
    const row={mode,treatment,seed,...snapshot,originalLiving:heroes.filter(h=>starters.has(h.id)).length,
      deepest,ghouls:{modes,active,samples,maxLevel},trollXp:s.caveTrollXp??0,
      heroes:heroes.map(h=>[h.id,h.role,h.level,h.xp,h.gold,h.health,h.status,h.floor,h.equipment.weapon,h.equipment.armor,h.inventory.bread,h.inventory.healing]),
      salesUnits,salesRevenue,servedCustomers,wholesaleSpent,buybackGold,commissionDemand,
      craftedUnits,eventTypes,encounterOutcomes,deathCauses,failedCheckout};
    appendFileSync(path,JSON.stringify(row)+"\n");
    modes={};maxLevel=1;active=0;samples=0;
  }
  return {sample,finish};
}
