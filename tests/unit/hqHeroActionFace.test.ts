import assert from "node:assert/strict";
import test from "node:test";
import {HQ_HERO_ACTIONS} from "../../src/game/hqHeroActions.ts";
import {HQ_ACTION_FACE,sampleHqActionFace,sampleHqSpeech,hqLabAttentionOffset} from "../../src/game/hqHeroActionFace.ts";

test("every HQ action declares facial acting and attention",()=>{
  assert.deepEqual(Object.keys(HQ_ACTION_FACE).sort(),[...HQ_HERO_ACTIONS].sort());
  for(const action of HQ_HERO_ACTIONS){
    for(const time of [0,.17,.5,1.7,2.6,4]){
      const f=sampleHqActionFace(action,time,.65,"speaker");
      assert([f.mouth,f.smile,f.intensity,f.blink].every(v=>Number.isFinite(v)&&v>=0&&v<=1));
      assert.equal(f.speaking,["shop.conversation","shop.request.attention","dungeon.party.gesture"].includes(action));
      assert.deepEqual(f,sampleHqActionFace(action,time,.65,"speaker"));
    }
  }
  assert.equal(HQ_ACTION_FACE["shop.inspect"].attention,"item");
  assert.equal(HQ_ACTION_FACE["hero.walk"].attention,"heading");
  assert.equal(HQ_ACTION_FACE["combat.attack.spear"].attention,"enemy");
  assert.equal(HQ_ACTION_FACE["combat.heal.spell"].attention,"ally");
  assert.equal(HQ_ACTION_FACE["combat.death"].attention,"none");
  assert.equal(sampleHqActionFace("combat.death",2,1).track,false);
  assert.equal(sampleHqActionFace("combat.death",2,1).blink,1);
});
test("conversation requires a speaker and has irregular articulation and pauses",()=>{
  const times=Array.from({length:280},(_,i)=>i/100),mouth=times.map(t=>sampleHqActionFace("shop.conversation",t,.5,"speaker").mouth);
  assert(Math.max(...mouth)>.4&&Math.min(...mouth)===0);
  assert(mouth.slice(245).every(v=>v===0));
  for(const t of times){
    assert.equal(sampleHqActionFace("shop.conversation",t,.5,"listener").mouth,0);
    assert.equal(sampleHqActionFace("shop.conversation",t,.5).speaking,false);
  }
  assert.equal(sampleHqSpeech(NaN),0);
  assert.notEqual(sampleHqSpeech(.5,0),sampleHqSpeech(.5,1));
  assert(hqLabAttentionOffset("item",0)[1]<hqLabAttentionOffset("partner",0)[1]);
  assert(hqLabAttentionOffset("partner",-1)[0]<hqLabAttentionOffset("partner",1)[0]);
});
