import assert from "node:assert/strict";
import test from "node:test";
import type {WorldEvent} from "../../src/game/gameState.ts";
import {hqEmotionFromWorldEvent,hqEmotionsFromCombatCue,hqEmotionFromVictory,projectHqEmotion,type HqEmotionFact} from "../../src/game/hqHeroEmotionProjection.ts";

const world=(overrides:Partial<WorldEvent>):WorldEvent=>({id:"world-1",type:"shop-walkout",day:1,message:"ignored",adventurerId:"a",...overrides});
test("emotion projection uses committed shop facts, not localized messages or ambiguous walkouts",()=>{
  assert.equal(hqEmotionFromWorldEvent(world({message:"cannot afford"}),0),null);
  assert.equal(hqEmotionFromWorldEvent(world({shopReason:"no-need"}),0),null);
  const sad=hqEmotionFromWorldEvent(world({shopReason:"cannot-afford"}),2)!;
  assert.equal(sad.emotion,"sad");assert.equal(sad.heroId,"a");
  assert.equal(hqEmotionFromWorldEvent(world({type:"sale",quantity:0}),2),null);
  assert.equal(hqEmotionFromWorldEvent(world({type:"sale",quantity:2}),2)?.emotion,"happy");
  assert.equal(hqEmotionFromWorldEvent(world({type:"shop-credit",debtGold:5}),2)?.emotion,"happy");
  assert.equal(hqEmotionFromWorldEvent(world({type:"hero-death-signal"}),2),null);
  assert.equal(hqEmotionFromWorldEvent(world({type:"dungeon-live",dungeonHighlight:"treasure"}),2)?.emotion,"surprised");
  assert.equal(hqEmotionFromWorldEvent(world({type:"dungeon-live",dungeonHighlight:"trap"}),2)?.emotion,"fear");
  assert.equal(hqEmotionFromWorldEvent(world({adventurerId:undefined}),2),null);
});
test("combat projection respects actual target/actor roles and observed hero membership",()=>{
  const heroes=new Set(["a","b"]);
  const hit=hqEmotionsFromCombatCue({t:1,kind:"hit",actorId:"ghoul",targetId:"a",amount:10},"fight",0,10,heroes);
  assert.equal(hit.length,1);assert.equal(hit[0].heroId,"a");assert.equal(hit[0].emotion,"pain");
  assert.deepEqual(hqEmotionsFromCombatCue({t:1,kind:"hit",actorId:"a",targetId:"ghoul",amount:10},"fight",1,10,heroes),[]);
  assert.deepEqual(hqEmotionsFromCombatCue({t:1,kind:"hit",actorId:"ghoul",targetId:"a",amount:0},"fight",2,10,heroes),[]);
  assert.equal(hqEmotionsFromCombatCue({t:1,kind:"lava",actorId:"b",amount:2},"fight",3,10,heroes)[0]?.heroId,"b");
  assert.equal(hqEmotionsFromCombatCue({t:1,kind:"grab",actorId:"troll",targetId:"b"},"fight",4,10,heroes)[0]?.emotion,"fear");
  assert.equal(hqEmotionsFromCombatCue({t:1,kind:"heal",actorId:"a",targetId:"b",amount:2},"fight",5,10,heroes)[0]?.heroId,"b");
  assert.deepEqual(hqEmotionsFromCombatCue({t:1,kind:"death",actorId:"a",targetId:"troll"},"fight",6,10,heroes),[]);
});
test("projection prioritizes pain, decays, respects expressiveness and supports replay seeking",()=>{
  const heroes=new Set(["a"]);
  const happy=hqEmotionFromVictory("fight","a",10)!;
  const pain=hqEmotionsFromCombatCue({t:1,kind:"hit",actorId:"ghoul",targetId:"a",amount:5},"fight",1,10.2,heroes)[0];
  const future=hqEmotionFromVictory("later","a",20)!;
  const facts:readonly HqEmotionFact[]=Object.freeze([happy,pain,future]);
  assert.equal(projectHqEmotion(facts,"a",10.3).emotion,"pain");
  assert.equal(projectHqEmotion(facts,"a",10.3,.5).intensity,pain.intensity*.5);
  assert.equal(projectHqEmotion(facts,"a",10.1).emotion,"happy");
  assert(projectHqEmotion(facts,"a",10.8).intensity<pain.intensity);
  assert.equal(projectHqEmotion(facts,"a",11.4).emotion,"happy");
  assert.deepEqual(projectHqEmotion(facts,"a",15),{emotion:"neutral",intensity:0,sourceId:null});
  assert.equal(projectHqEmotion(facts,"b",10.3).emotion,"neutral");
  assert.equal(projectHqEmotion(facts,"a",NaN).emotion,"neutral");
  assert.equal(projectHqEmotion(facts,"a",10.3,0).emotion,"neutral");
  assert.deepEqual(projectHqEmotion([...facts].reverse(),"a",10.3),projectHqEmotion(facts,"a",10.3));
  assert.deepEqual(projectHqEmotion(facts,"a",9),{emotion:"neutral",intensity:0,sourceId:null});
  assert.equal(projectHqEmotion([{...happy,id:"z"},{...happy,id:"a"}],"a",10).sourceId,"a");
});
