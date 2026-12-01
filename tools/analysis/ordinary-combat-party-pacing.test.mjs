import test from "node:test";
import assert from "node:assert/strict";
import {collectCases,variantOptions,observeFight,summarize,variants,profiles}
  from "./ordinary-combat-party-pacing.mjs";
import {generateExpeditionLayout,dungeonNeighbors} from "../../src/game/dungeonLayout.ts";
import {resolveGroupCombat} from "../../src/game/groupCombat.ts";

test("controlled cases use actual class gear, unique actors, authentic site packs and matched options",()=>{
  const cases=collectCases(7351,8,[["tank","DPS","healer"]],[profiles[1]]);
  assert(cases.length>=1);
  assert(cases.some(c=>c.pack===3),"Floor 8 fixture must exercise actual three-Ghoul combat");
  for(const c of cases){
    const layout=generateExpeditionLayout(c.seed,c.floor);
    const site=layout.features.find(f=>f.id===c.site);
    assert(site&&site.kind==="monster");
    assert(dungeonNeighbors(layout,site).some(p=>p.x===c.approach.x&&p.z===c.approach.z));
    assert.equal(new Set(c.options.actors.map(a=>a.id)).size,c.options.actors.length);
    assert.deepEqual(c.options.actors.filter(a=>a.team==="heroes").map(a=>a.role),["tank","DPS","healer"]);
    assert.equal(c.options.actors.filter(a=>a.team==="monsters").length,c.pack);
    const snapshot=structuredClone(c.options);
    assert.deepEqual(variantOptions(c.options,variants[0]),snapshot);
    const changed=variantOptions(c.options,variants[2]);
    assert.deepEqual(changed.actors.filter(a=>a.team==="heroes"),snapshot.actors.filter(a=>a.team==="heroes"));
    changed.actors.forEach((a,i)=>{
      if(a.team==="monsters"){
        const b=snapshot.actors[i];
        assert.equal(a.hp,Math.round(b.hp*1.5));
        assert.equal(a.damage,Math.max(1,Math.round(b.damage*.85)));
        assert.deepEqual({...a,hp:b.hp,maxHp:b.maxHp,damage:b.damage},b);
      }
    });
    assert.deepEqual(c.options,snapshot);
  }
});
test("headless observations match the actual recording motor, with no fabricated result at the horizon",()=>{
  const c=collectCases(7351,1,[["tank","DPS"]],[profiles[1]])[0];
  const row=observeFight(c,variants[0]);
  const replay=resolveGroupCombat(c.options,90);
  assert.equal(row.seconds,Math.round(replay.state.time*1000)/1000);
  if(row.outcome!=="censored")assert.equal(row.outcome,replay.state.outcome);
  assert.equal(row.heroDeaths,replay.state.actors.filter(a=>a.team==="heroes"&&a.hp<=0).length);
  assert.equal(row.heroAttacks,replay.replay.cues.filter(cue=>
    (cue.kind==="attack"||cue.kind==="cast")&&c.options.actors.some(a=>a.team==="heroes"&&a.id===cue.actorId)).length);
  const short=observeFight(c,variants[0],1/60);
  assert.equal(short.outcome,"censored");
  assert.equal(short.seconds,.017);
  const summary=summarize([row,short]);
  assert.equal(summary.censored,1+Number(row.outcome==="censored"));
  assert.equal(summary.completed,Number(row.outcome!=="censored"));
  assert.equal(summary.median,row.outcome==="censored"?null:row.seconds);
});
