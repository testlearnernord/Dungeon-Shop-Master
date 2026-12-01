// Short headless diagnostic; no alternate walker, simulation or state writes.
import {GameStore} from "../../src/game/gameStore.ts";
import {createGameState} from "../../src/game/gameState.ts";
import {DUNGEON_STEP_INTERVAL_TICKS} from "../../src/game/dungeonPacing.ts";
const seeds=process.argv[2]?[Number(process.argv[2])]:[7351,42,2026,9321];
const ticks=process.argv[3]?Number(process.argv[3]):2400;
if(!Number.isSafeInteger(ticks)||ticks<50||ticks>28800||
  seeds.some(seed=>!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff))
  throw Error("Use a uint32 seed and 50–28800 ticks.");
const same=(a,b)=>a&&b&&a.x===b.x&&a.z===b.z;
for(const seed of seeds){
  const counts={decisions:0,solo:0,party:0,moves:0,waits:0,revisits:0,
    newTiles:0,sites:0,encounters:0,reversals:0,tacticalReversals:0};
  const actions={},history=new Map(),examples=[];
  const store=new GameStore(createGameState(seed),entry=>{
    if(entry.stage!=="movement"||!entry.movement)return;
    const m=entry.movement,c=entry.checks;
    const key=entry.floor+":"+[...entry.memberIds].sort().join("+");
    const prior=history.get(key);
    const action=m.tacticalAction??"NORMAL";
    actions[action]=(actions[action]??0)+1;
    counts.decisions++;
    counts[entry.memberIds.length>1?"party":"solo"]++;
    if(c.moved)counts.moves++;
    if(c.waiting)counts.waits++;
    if(c.moved&&!c.newPersonalTile)counts.revisits++;
    if(c.newPersonalTile)counts.newTiles++;
    counts.sites+=m.resolvedSites;
    if(c.encounter)counts.encounters++;
    if(prior&&prior.tick+DUNGEON_STEP_INTERVAL_TICKS===entry.tick&&
      prior.checks.moved&&c.moved&&same(prior.movement.from,m.to)&&
      same(prior.movement.to,m.from)){
      counts.reversals++;
      if(m.tacticalAction||prior.movement.tacticalAction){
        counts.tacticalReversals++;
        if(examples.length<12)examples.push({previous:prior,current:entry});
      }
    }
    history.set(key,entry);
    if(process.env.DSM_MOVEMENT_TRACE==="1")
      console.log(JSON.stringify({seed,...entry}));
  });
  store.enableLiveDungeon();
  store.advanceWorldTime(ticks);
  console.log("MOVEMENT_AUDIT "+JSON.stringify({seed,ticks,counts,actions,examples,
    living:store.state.adventurers.filter(h=>h.health>0).length,
    fallen:store.state.adventurers.filter(h=>h.health<=0).length}));
}
