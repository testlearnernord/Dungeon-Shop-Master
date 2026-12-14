import assert from "node:assert/strict";
import test from "node:test";
import {generateExpeditionLayout,dungeonDownStair} from "../../src/game/dungeonLayout.ts";
import {dungeonTileWorldCenter} from "../../src/game/dungeonObservationOrientation.ts";
import {dungeonRoomArtPlan} from "../../src/game/dungeonRoomArtPlan.ts";
import {chamberAtmospherePlan,chamberIntensity,chamberTime,chamberVisibility,EFFECT} from "../../src/game/chamberAtmospherePlan.ts";

test("the same carved sites always get the same bounded effects without mutating a floor",()=>{
  const kinds=new Set<number>();
  for(const seed of [0,42,7351,9321,2026]){
    const maps=[generateExpeditionLayout(seed,1),generateExpeditionLayout(seed,1,["crypt-shortcut"]),
      generateExpeditionLayout(seed,1,["relic-seal"]),
      generateExpeditionLayout(seed,1,["relic-seal","crypt-shortcut"]),
      ...Array.from({length:8},(_,i)=>generateExpeditionLayout(seed,i+2))];
    for(const map of maps){
      const before=structuredClone(map),plans=dungeonRoomArtPlan(map);
      const groups=chamberAtmospherePlan(map,plans);
      assert.deepEqual(groups,chamberAtmospherePlan(map,dungeonRoomArtPlan(map)));
      assert.deepEqual(map,before);
      const reserved=new Set([map.entrance,dungeonDownStair(map),...map.features].map(p=>p.z*map.width+p.x));
      for(const plan of plans){
        const {room,tiles}=plan;
        const effects=groups.filter(g=>g.roomCell===room.z*map.width+room.x);
        assert(effects.length>0&&effects.length<=tiles.length+6);
        for(const {cell,quads,theme} of effects){
          const tile=tiles.find(t=>t.index===cell);
          assert(tile&&!tile.reserved&&!reserved.has(cell));
          assert.equal(theme,plan.theme);
          const centre=dungeonTileWorldCenter(map,{x:cell%map.width,z:Math.floor(cell/map.width)});
          assert(quads.length<=14);
          for(const q of quads){
            kinds.add(q.kind);
            const reach=Math.max(Math.abs(q.x-centre.x),Math.abs(q.z-centre.z));
            assert(reach<1.25);
            if(q.kind===EFFECT.mist){
              assert.equal(theme,"crypt");
              assert.equal(reach,0);
              assert.equal(q.size,1.25);
              assert(q.y<.3);
              assert(tile.x!==plan.floorAccent?.x||tile.z!==plan.floorAccent?.z);
            }
            if(q.kind===EFFECT.ember)assert.equal(theme,"workshop");
            if(q.kind===EFFECT.ember||q.kind===EFFECT.dust)assert(reach+.17+q.size<=1.25);
          }
        }
      }
    }
  }
  assert.deepEqual(kinds,new Set(Object.values(EFFECT)));
});

test("hero sight requires both room centre and source, then restores every index on return",()=>{
  const map=generateExpeditionLayout(7351,1);
  const groups=chamberAtmospherePlan(map,dungeonRoomArtPlan(map));
  const mask=chamberVisibility(groups);
  const i=groups.findIndex(g=>g.cell!==g.roomCell);
  const {cell,roomCell}=groups[i];
  assert.equal(mask(),undefined);
  assert(mask(new Set([cell]))!.every(v=>!v));
  assert.equal(mask(new Set([cell])),undefined);
  const visible=new Set([cell,roomCell]);
  const shown=mask(visible)!;
  assert(shown[i]);
  assert.deepEqual(shown,groups.map(g=>visible.has(g.cell)&&visible.has(g.roomCell)));
  assert.equal(mask(new Set(visible)),undefined);
  assert(mask(new Set())!.every(v=>!v));
  assert(mask()!.every(Boolean));
});

test("flicker follows the same paused world, scrubbable playhead or static accessibility sample",()=>{
  const sample=(world:number,replay:number|null=null,reduce=false)=>
    chamberIntensity(chamberTime(world,replay,reduce),.42);
  assert.notEqual(sample(2),sample(2.2));
  assert.equal(sample(2),sample(70,2));
  assert.equal(sample(100,0),sample(0));
  assert.equal(sample(100,2),sample(175,2));
  assert.equal(sample(700,20,true),sample(0));
  for(let i=0;i<1000;i++)assert(Math.abs(sample(i/20)-2.15)<.37);
});
