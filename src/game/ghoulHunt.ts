import type {GameState} from "./gameState.ts";
import {heroCombatAttributes} from "./heroProgression.ts";
import {ghoulCombatProfile} from "./ghoulPack.ts";
import {scaleMonsterStats} from "./monsterProgression.ts";
import {createGroupCombat,type CombatantSpec} from "./groupCombat.ts";

export const HUNT_BOUNDS={minX:-7,maxX:7,minZ:-8,maxZ:8};
export const HUNT_GHOUL="galvik-ghoul";

/** Dream cast, not campaign fighters. Only borrow a face and a name. The
 * sale line requires both a matching equipped sword and the buyer's receipt. */
export function huntingParties(state:Pick<GameState,"adventurers"|"events">){
  const alive=state.adventurers.filter(h=>h.status!=="dead");
  const receipt=(weapon:string,itemId:string)=>alive.find(h=>h.role==="tank"&&h.equipment.weapon===weapon&&
    state.events.some(e=>e.type==="sale"&&e.adventurerId===h.id&&e.itemId===itemId));
  const buyer=receipt("Iron Sword","iron-sword"),smith=receipt("Forged Sword & Shield","forged-sword-shield");
  const used=new Set<string>();
  function hunter(slot:number,role:"tank"|"DPS",tier:1|2){
    const customer=slot===0?buyer:slot===3?smith:undefined;
    const hero=customer??alive.find(h=>h!==buyer&&h!==smith&&h.role===role&&!used.has(h.id));
    const id=hero?.id??"hunter-"+slot;
    used.add(id);
    const name=hero?.name??["Finn","Alric","Enid","Otto","Runa","Torben"][slot];
    const weapon=role==="tank"?tier===1?"Iron Sword":"Forged Sword & Shield":
      tier===1?"Spear":"Forged Spear";
    const armor=tier===2?"Leather Vest":null;
    const equipment={weapon,armor};
    const attributes=heroCombatAttributes({role,level:tier===2?3:1,equipment,inventory:{healing:0,bread:0},
      stats:{maxHealth:role==="tank"?55:40,strength:5+tier,agility:5+tier,intellect:5}});
    return {id,name,role,slot,equipment,attributes,buyer:!!customer};
  }
  return [
    [hunter(0,"tank",1)],
    [hunter(1,"tank",1),hunter(2,"DPS",1)],
    [hunter(3,"tank",2),hunter(4,"DPS",2),hunter(5,"tank",2)],
  ];
}
export type HuntingParty=ReturnType<typeof huntingParties>[number];

/** Fresh encounter per party, carrying actual wounds through the interval.
 * No generated day, LIVE entity, wallet, XP award or campaign RNG. */
export function huntWave(party:HuntingParty,hp?:number){
  const profile=scaleMonsterStats(ghoulCombatProfile(9,17),700);
  // A single empowered host faces up to three hunters. These encounter
  // overrides never change the profiles of dungeon Ghouls.
  const actors:CombatantSpec[]=[
    {...profile,id:HUNT_GHOUL,x:0,z:-3,hp:hp??profile.hp,damage:profile.damage+14,reach:2.6,staggerThreshold:17},
    ...party.map(({id,role,attributes},i)=>({
      id,role,...attributes,team:"heroes" as const,hp:attributes.maxHp,
      x:(i-(party.length-1)/2)*2.8,z:6,
    })),
  ];
  const state=createGroupCombat({actors,bounds:HUNT_BOUNDS,tacticsSeed:17+party.length});
  const player=state.actors.find(a=>a.id===HUNT_GHOUL)!;
  for(const actor of state.actors)if(actor!==player)actor.heading=Math.PI;
  return {actors,state,player,party};
}
