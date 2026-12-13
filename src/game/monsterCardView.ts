import type {DungeonLayout} from "./dungeonLayout.ts";
import type {LiveFloorSpectatorFrame} from "./liveFloorSpectator.ts";
import {ghoulPackActorId,ghoulSiteCombatProfile,isEliteGhoulSite,observedGhoulPackSize} from "./ghoulPack.ts";
import {monsterLevel,monsterKillCount,monsterXpProgress,monsterRewardGold} from "./monsterProgression.ts";
export interface MonsterCardView{
 readonly key:string;readonly siteId:string;readonly actorId:string;readonly species:"ghoul"|"troll";
 readonly name:string;readonly floor:number;readonly cycle:number;readonly x:number;readonly z:number;
 readonly level:number;readonly xp:number;readonly progress:number;readonly kills:number;
 readonly health:number;readonly maxHealth:number;readonly damage:number;readonly armor:number;
 readonly activity:string;readonly ability:string;readonly rewardGold:number;readonly gear:string;
 readonly bonusItems:number;
}
export function projectMonsterCards(layout:DungeonLayout,frame:LiveFloorSpectatorFrame,bossXp=0):MonsterCardView[]{
 const result:MonsterCardView[]=[];
 const stats=(xp:number)=>({level:monsterLevel(xp),xp,progress:monsterXpProgress(xp),kills:monsterKillCount(xp),
   gear:monsterLevel(xp)>=5?"T2 gear possible":monsterLevel(xp)>=3?"T1 gear possible":"Base salvage",
   bonusItems:Math.min(3,monsterLevel(xp)-1)});
 for(const m of frame.monsters??[]){
   const siteIndex=layout.features.filter(f=>f.kind==="monster").findIndex(f=>f.id===m.id);
   const source={x:m.homeX,z:m.homeZ};
   const fight=frame.fights.find(f=>f.featureId===m.id);
   const count=m.packHp?.length??observedGhoulPackSize(layout,source,m.siteCycle);
   for(let i=0;i<count;i++){
     const actorId=ghoulPackActorId(m.id,i),xp=m.packXp?.[i]??0;
     const profile=ghoulSiteCombatProfile(layout,source,m.siteCycle,1,"current",layout.seed,xp);
     const actor=fight?.actors.find(a=>a.id===actorId&&a.team==="monsters");
     if(fight&&!actor)continue;
     const health=fight?.frame.actors.find(a=>a.id===actorId)?.hp??m.packHp?.[i]??profile.hp;
     if(health<=0)continue;
     const spec=actor??profile,elite=isEliteGhoulSite(layout,source,m.siteCycle);
     result.push({key:frame.floor+":"+m.id+":"+m.siteCycle+":"+actorId,siteId:m.id,actorId,species:"ghoul",
       name:(elite?"Elite Ghoul":monsterLevel(xp)>=3?"Frenzied Ghoul":monsterLevel(xp)>=2?"Veteran Ghoul":"Ghoul")+" "+String(siteIndex+1).padStart(2,"0")+(count>1?" · "+(i+1):""),
       floor:frame.floor,cycle:m.siteCycle,x:m.x,z:m.z,...stats(xp),health,maxHealth:spec.maxHp,damage:spec.damage,armor:spec.armor,
       activity:fight?"In combat":m.mode.replaceAll("_"," "),ability:spec.meleeAbility==="heavy"?"Heavy strike":"Claw attack",
       rewardGold:monsterRewardGold(elite?6:2,xp)});
   }
 }
 for(const fight of frame.fights.filter(f=>f.featureId==="cave-troll")){
   const a=fight.actors.find(a=>a.team==="monsters"&&a.id==="cave-troll");
   if(!a)continue;const health=fight.frame.actors.find(s=>s.id===a.id)?.hp??a.hp;if(health<=0)continue;
   result.push({key:"10:cave-troll:0:"+a.id,siteId:fight.featureId,actorId:a.id,species:"troll",name:"Cave Troll",
     floor:10,cycle:0,x:fight.x,z:fight.z,...stats(bossXp),health,maxHealth:a.maxHp,damage:a.damage,armor:a.armor,
     activity:"In combat",ability:"Grapple throw",rewardGold:monsterRewardGold(60,bossXp)});
 }
 return result;
}
