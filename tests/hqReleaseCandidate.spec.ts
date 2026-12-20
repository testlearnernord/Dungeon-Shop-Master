import {expect,test,type Page} from "@playwright/test";

// Dedicated explicit RC scope. Keep the existing ordinary E2E and CI
// behavior unchanged, and use the exact game save/clock APIs, not fake actors.
test.skip(process.env.DSM_HQ_RC!=="1","Explicit HQ release-candidate scope");
type Actor={id:string;dioramaFightId?:string;status?:string;anatomy?:string;visible?:boolean;legacyVisible?:boolean;position?:number[]|null;anatomyPerformance?:unknown;bodyPerformance?:unknown;cue?:string;action?:string;replayTime?:number|null;recordedEquipment?:unknown;portrait?:number|null;acting?:{time:number;live:boolean}};
type Snapshot={active:boolean;floor:number|null;worldTick:number;candidates:{id:string}[];detail:null|{resident:number;pending:number;visibleCount:number;limit:number;actors:Actor[]};mapResources:null|{meshes:number;skeletons:number;transforms:number;groups:number;activeHqAnchors:number};arena:{id:string;phase:string;visual:Actor|null}[]};
async function read(page:Page):Promise<Snapshot>{
  return page.evaluate(()=>{
    const hook=(window as Window&{__hqDungeonPreviewSnapshot?:()=>unknown}).__hqDungeonPreviewSnapshot;
    if(!hook)throw Error("RC build missing HQ dungeon diagnostics");
    return hook() as Snapshot;
  });
}
const ready=(a:Actor|undefined|null)=>!!a&&a.status==="ready"&&a.anatomy==="ready"&&a.visible===true&&a.legacyVisible===false;
async function waitFloor(page:Page,ids:string[]){
  await expect.poll(async()=>{
    const s=await read(page);
    return ids.every(id=>ready(s.detail?.actors.find(a=>a.id===id)));
  },{timeout:150000,intervals:[500,1000,2000]}).toBe(true);
  const s=await read(page);
  expect(s.detail!.resident).toBeLessThanOrEqual(8);
  expect(s.detail!.pending).toBeLessThanOrEqual(2);
  expect(s.detail!.actors.filter(a=>a.visible).every(a=>ready(a))).toBe(true);
  expect(s.mapResources!.activeHqAnchors).toBeLessThanOrEqual(8);
  expect(new Set(s.detail!.actors.map(a=>a.id)).size).toBe(s.detail!.actors.length);
  return s;
}
async function saved(page:Page){
  return page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const s=await new CampaignStorage().loadGame();
    if(!s)throw Error("Missing actual saved campaign");
    return {tick:s.worldClock.tick,adventurers:s.adventurers,parties:s.dungeonParties,worlds:s.dungeonWorlds,live:s.liveDungeon,events:s.events,gold:s.shopEconomy.balance};
  });
}
async function sampleFrames(page:Page){
  return page.evaluate(()=>new Promise<{count:number;p50:number;p95:number;max:number;over50:number}>(resolve=>{
    const values:number[]=[];let previous=0;
    function frame(t:number){
      if(previous>0)values.push(t-previous);previous=t;
      if(values.length<24){requestAnimationFrame(frame);return;}
      const sorted=[...values].sort((a,b)=>a-b);
      resolve({count:values.length,p50:sorted[Math.floor((values.length-1)*.5)],p95:sorted[Math.floor((values.length-1)*.95)],max:sorted.at(-1)!,over50:values.filter(v=>v>50).length});
    }
    requestAnimationFrame(frame);
  }));
}
// Seed the actual IndexedDB campaign before starting the renderer. The
// previous double boot (new game, then overwrite and reload) needlessly
// raced first-open storage and Vite startup work on a fresh context.
// Only the isolated fixture document is intercepted, never the game or DB.
async function prepareFixture(page:Page){
  const route="**/Dungeon-Shop-Master/__hq-rc-fixture__";
  await page.route(route,r=>r.fulfill({status:200,contentType:"text/html",body:"<!doctype html><title>RC campaign fixture</title>"}));
  await page.goto("./__hq-rc-fixture__");
  await page.unroute(route);
  await page.evaluate(async()=>{
    await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    await import("/Dungeon-Shop-Master/src/game/dungeonLayout.ts");
    await import("/Dungeon-Shop-Master/src/game/spatialDungeonExploration.ts");
    await import("/Dungeon-Shop-Master/src/game/heroProgression.ts");
    await import("/Dungeon-Shop-Master/src/game/hqCombatCue.ts");
  });
}
async function bootSaved(page:Page){
  // Read back through the actual storage adapter before loading the real
  // game. No storage mock, retries of failed transactions or longer DB timeout.
  const seeded=await saved(page);
  await page.goto("./?e2e-pause-world=1&hq-anatomy=1");
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.",{timeout:60000});
  await expect(page.locator("body")).toHaveAttribute("data-hq-shop-preview","ready");
  await expect(page.locator("#day")).toHaveText("Day 1");
  expect(await saved(page)).toEqual(seeded);
}
async function seedMultiFloor(page:Page){
  const ids=await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {generateExpeditionLayout,dungeonNeighbors}
      =await import("/Dungeon-Shop-Master/src/game/dungeonLayout.ts");
    const base=createGameState(7351);
    const [one,two,three,four]=base.adventurers;
    const layout=generateExpeditionLayout(7351,1);
    const layoutTwo=generateExpeditionLayout(7351,2);
    const beyond=dungeonNeighbors(layout,layout.entrance)[0];
    if(!beyond)throw Error("Seeded floor needs a connected second tile");
    const roster=base.adventurers.map(hero=>{
      if([one.id,two.id,three.id].includes(hero.id))
        return {...hero,status:"exploring" as const,floor:1 as const,
          traits:hero.id===three.id?["brave","careful","generous"] as const:
            hero.id===one.id?[] as const:["reckless","greedy","stubborn"] as const,
          ...(hero.id===three.id?{inventory:{...hero.inventory,
            finds:{"iron-ore":1,coal:2}}}:{})};
      if(hero.id===four.id)
        return {...hero,status:"exploring" as const,floor:2 as const};
      return {...hero,status:"at-shop" as const,floor:"shop" as const,
        shopStayDays:0};
    });
    const entry=(x:number,z:number,width:number)=>z*width+x;
    const first=layout.entrance;
    const state={
      ...base,adventurers:roster,
      dungeonParties:[{memberIds:[one.id,two.id],floor:1 as const,formedDay:1}],
      dungeonWorlds:[
        {floor:1 as const,world:{
          resolvedFeatureIds:[],heroes:[
            {heroId:one.id,...first,visited:[entry(first.x,first.z,layout.width)]},
            {heroId:two.id,...first,visited:[entry(first.x,first.z,layout.width)]},
            {heroId:three.id,...beyond,visited:[
              entry(first.x,first.z,layout.width),entry(beyond.x,beyond.z,layout.width)]},
          ],
        }},
        {floor:2 as const,world:{
          resolvedFeatureIds:[],heroes:[{
            heroId:four.id,...layoutTwo.entrance,
            visited:[entry(layoutTwo.entrance.x,layoutTwo.entrance.z,layoutTwo.width)],
          }],
        }},
      ],
    };
    const store=new GameStore(state);
    store.enableLiveDungeon();
    await new CampaignStorage().saveGame(store.state);
    return [one.id,two.id,three.id,four.id];
  });

  return ids;
}
test("RC: three LIVE heroes, selected identity, floor switch and teardown preserve campaign",async({page},info)=>{
  test.setTimeout(600000);
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await prepareFixture(page);
  const ids=await seedMultiFloor(page);
  await bootSaved(page);
  const before=await saved(page),start=Date.now();
  await page.locator("#open-dungeon").click();
  await expect(page.locator("#dungeon-floor-select")).toHaveValue("1");
  const cold=await waitFloor(page,ids.slice(0,3)),coldMs=Date.now()-start;
  const frames=await sampleFrames(page);
  await page.locator('#dungeon-hero-strip button[data-hero-id="'+ids[2]+'"]').click();
  const focused=await waitFloor(page,[ids[2]]);
  await page.locator("#dungeon-whole-floor").click();
  const restored=await waitFloor(page,ids.slice(0,3));
  await page.locator('#dungeon-floor-controls button[data-floor="2"]').click();
  const floorTwo=await waitFloor(page,[ids[3]]);
  expect(floorTwo.detail!.actors.every(a=>a.id===ids[3])).toBe(true);
  const warmStart=Date.now();
  await page.locator('#dungeon-floor-controls button[data-floor="1"]').click();
  const returned=await waitFloor(page,ids.slice(0,3)),returnMs=Date.now()-warmStart;
  await page.locator("#close-dungeon").click();
  await expect.poll(async()=>{const s=await read(page);return !s.active&&s.detail===null&&s.mapResources===null&&s.arena.length===0;}).toBe(true);
  expect(await saved(page)).toEqual(before);
  expect(errors).toEqual([]);
  const report={surface:"LIVE floor",ids,coldMs,returnMs,frames,cold,focused,restored,floorTwo,returned,afterClose:await read(page),unchangedCampaign:true};
  console.log("HQ RC floor evidence",JSON.stringify(report));
  await info.attach("hq-rc-floor.json",{body:JSON.stringify(report,null,2),contentType:"application/json"});
});
test("RC: genuine saved LIVE encounter uses HQ anatomy; arena handoff does not advance battle",async({page},info)=>{
  test.setTimeout(360000);
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await prepareFixture(page);
  const heroId=await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const {DUNGEON_STEP_INTERVAL_TICKS,LIVE_COMBAT_INTERVAL_TICKS}=await import("/Dungeon-Shop-Master/src/game/liveDungeonRuntime.ts");
    const {CampaignStorage,createSave,parseSave}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    // Match the natural scheduler crossing-fight contract in
    // tests/unit/liveDungeonWorld.test.ts. No assumption that the first
    // adjacent Ghoul is attacked after a single map step.
    const store=new GameStore(createGameState(7351));
    store.enableLiveDungeon();
    let elapsed=0;
    const crossing=()=>store.state.liveDungeon.combats.find(c=>c.startedTick<store.state.liveDungeon.lastStepTick);
    while(elapsed<10000&&!crossing()){
      store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
      elapsed+=DUNGEON_STEP_INTERVAL_TICKS;
    }
    const fight=crossing();
    if(!fight)throw Error("No authentic crossing fight within 10000 ticks");
    // Rewind is unnecessary: choose a naturally sampled supported presentation
    // phase, not a forged actor or altered combat result. The subsequent
    // paused arena assertions still require actual visible HQ anatomy.
    const {hqCombatCue}=await import("/Dungeon-Shop-Master/src/game/hqCombatCue.ts");
    let selected:string|undefined;
    for(let i=0;i<60&&!selected;i++){
      const current=store.state.liveDungeon.combats.find(c=>c.id===fight.id);
      if(!current)break;
      const frame=current.frames.at(-1);
      if(frame){
        selected=current.heroIds.find(id=>{
          const spec=current.encounter.options.actors.find(a=>a.id===id);
          const actor=frame.actors.find(a=>a.id===id);
          return !!spec?.equipment&&!!actor&&actor.hp>0&&hqCombatCue(spec,actor,frame.t,0,current.frames,current.state.cues).status==="hq";
        });
      }
      if(!selected)store.advanceWorldTime(LIVE_COMBAT_INTERVAL_TICKS);
    }
    if(!selected)throw Error("Authentic crossing fight lacks a supported visible hero pose");
    // Validate the genuine checkpoint through the actual save codec.
    const restored=parseSave(JSON.stringify(createSave(store.state)));
    await new CampaignStorage().saveGame(restored);
    return selected;
  });

  await bootSaved(page);
  const before=await saved(page);
  await page.locator("#open-roster").click();
  const card=page.locator("#roster-detail-list details.roster-card[data-hero-id='"+heroId+"']");
  await expect(card).toBeVisible();
  await card.locator("summary").click();
  await card.locator(".roster-watch-live").click();
  await expect(page.locator("#dungeon-mode-description")).toContainText("whole-floor dungeon overview",{timeout:30000});
  await expect(page.locator("#dungeon-watch-live-combat")).toBeVisible({timeout:30000});
  // The actual in-combat hero must retain HQ anatomy in the overview, not
  // silently fall back to the legacy figure until the detailed arena opens.
  const overview=await waitFloor(page,[heroId]);
  expect(overview.detail?.actors.find(a=>a.id===heroId)?.dioramaFightId).toBeTruthy();
  expect(await saved(page)).toEqual(before);
  const start=Date.now();
  await page.locator("#dungeon-watch-live-combat").click();
  await expect.poll(async()=>ready((await read(page)).arena.find(a=>a.id===heroId)?.visual),{timeout:150000,intervals:[500,1000,2000]}).toBe(true);
  const arena=await read(page),loadMs=Date.now()-start;
  expect(arena.detail?.resident??0).toBe(0);
  expect(arena.arena.filter(a=>a.visual?.visible).every(a=>ready(a.visual))).toBe(true);
  const frames=await sampleFrames(page);
  expect(await saved(page)).toEqual(before);
  await page.locator("#dungeon-return-from-combat").click();
  await expect.poll(async()=>(await read(page)).arena.length).toBe(0);
  await page.locator("#close-dungeon").click();
  await expect.poll(async()=>{const s=await read(page);return !s.active&&s.detail===null&&s.mapResources===null;}).toBe(true);
  expect(await saved(page)).toEqual(before);
  expect(errors).toEqual([]);
  const report={surface:"LIVE arena",heroId,loadMs,frames,overview,arena,afterClose:await read(page),unchangedCampaign:true};
  console.log("HQ RC arena evidence",JSON.stringify(report));
  await info.attach("hq-rc-arena.json",{body:JSON.stringify(report,null,2),contentType:"application/json"});
});


// Explicit manual HQ replay scope; this never expands ordinary PR CI.
test("RC: historical exploration HQ samples, rewind and teardown",async({page},info)=>{
  test.setTimeout(360000);
  const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));
  await prepareFixture(page);
  const fixture=await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const {DUNGEON_STEP_INTERVAL_TICKS}=await import("/Dungeon-Shop-Master/src/game/liveDungeonRuntime.ts");
    const {CampaignStorage,createSave,parseSave}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {buildDungeonPlayback}=await import("/Dungeon-Shop-Master/src/game/dungeonReplayPlayback.ts");
    const {heroPortraitIndex}=await import("/Dungeon-Shop-Master/src/game/heroIdentity.ts");
    const store=new GameStore(createGameState(7351));store.enableLiveDungeon();
    const recorded=()=>store.state.events.find(e=>e.type==="dungeon-live"&&e.dungeonReplay?.steps.some(s=>s.action==="walk")&&store.state.adventurers.some(h=>h.id===e.dungeonReplay?.heroId));
    for(let ticks=0;ticks<10000&&!recorded();ticks+=DUNGEON_STEP_INTERVAL_TICKS)store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
    const event=recorded(),record=event?.dungeonReplay;
    if(!event||!record)throw Error("No authentic recorded walk within bounded scheduler window");
    const hero=store.state.adventurers.find(h=>h.id===record.heroId)!;
    const timeline=buildDungeonPlayback(record),walk=timeline.segments.find(s=>s.kind==="walk")!;
    const mid=Math.round((walk.start+walk.end)*500/timeline.duration);
    const restored=parseSave(JSON.stringify(createSave(store.state)));
    await new CampaignStorage().saveGame(restored);
    return {eventId:event.id,id:hero.id,portrait:heroPortraitIndex(hero.id,hero.name),equipment:record.appearance.equipment,mid};
  });
  await bootSaved(page);
  const before=await saved(page);
  await page.locator("#open-dungeon").click();
  await page.locator("#dungeon-open-archive").click();
  await page.locator("#dungeon-replay-select").selectOption(fixture.eventId);
  const playback=page.locator("#dungeon-play");
  if((await playback.textContent())?.includes("Pause"))await playback.click();
  await expect(playback).toContainText("Play");
  const seek=async(value:number)=>page.locator("#dungeon-timeline").evaluate((node,n)=>{
    const slider=node as HTMLInputElement;slider.value=String(n);
    slider.dispatchEvent(new Event("input",{bubbles:true}));
  },value);
  const sample=async(value:number)=>{
    await seek(value);
    const s=await waitFloor(page,[fixture.id]);
    const a=s.detail!.actors.find(a=>a.id===fixture.id)!;
    expect(a.portrait).toBe(fixture.portrait);expect(a.recordedEquipment).toEqual(fixture.equipment);
    expect(a.acting?.live).toBe(false);expect(a.replayTime).not.toBeNull();
    return {position:a.position,action:a.action,time:a.replayTime,face:a.acting?.time};
  };
  const start=await sample(0),walk=await sample(fixture.mid);
  expect(walk.action).toBe("hero.walk");
  expect(walk.position).not.toEqual(start.position);
  expect(await sample(0)).toEqual(start);
  expect(await sample(fixture.mid)).toEqual(walk);
  await page.locator("#dungeon-replay-select").selectOption("preview");
  await expect.poll(async()=>(await read(page)).detail?.resident??0).toBe(0);
  await page.locator("#close-dungeon").click();
  await expect.poll(async()=>{const s=await read(page);return !s.active&&s.detail===null&&s.mapResources===null;}).toBe(true);
  expect(await saved(page)).toEqual(before);expect(errors).toEqual([]);
  const report={fixture,start,walk,unchangedCampaign:true};
  console.log("HQ RC historical exploration evidence",JSON.stringify(report));
  await info.attach("hq-rc-historical.json",{body:JSON.stringify(report,null,2),contentType:"application/json"});
});


test("RC: tabletop HQ miniature LOD, proximity and cleanup",async({page},info)=>{
  test.setTimeout(300000);
  const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));
  await prepareFixture(page);
  const ids=await seedMultiFloor(page);
  await bootSaved(page);
  const before=await saved(page);
  const inspect=()=>page.evaluate(async()=>{
    const helper=await import("/Dungeon-Shop-Master/tests/scene.ts");
    return helper.inspectGalviksLiveTable();
  });
  const aim=()=>page.evaluate(async()=>{
    const helper=await import("/Dungeon-Shop-Master/tests/scene.ts");
    if(helper.shopSceneReady())helper.aimAtGalviksTable();
  });
  const started=Date.now();
  await expect.poll(async()=>{
    await aim();
    const snapshot=await inspect();
    return snapshot.hqMiniatures?.visible??0;
  },{timeout:150000,intervals:[500,1000,2000]}).toBe(3);
  const cold=await inspect();
  expect(cold.hqMiniatures?.resident).toBe(3);
  expect(cold.hqMiniatures?.pending).toBe(0);
  expect(cold.hqMiniatures?.actors.map(a=>a.id).sort()).toEqual(ids.slice(0,3).sort());
  expect(cold.hqMiniatures?.actors.every(a=>a.visible&&!a.legacyVisible&&a.parented&&a.anatomy==="disabled")).toBe(true);
  expect(cold.hqMiniatureAnchors).toBe(3);
  expect(cold.hqMiniatureWeaponOrphans).toBe(0);
  const frames=await sampleFrames(page);
  await page.evaluate(async()=>{
    const helper=await import("/Dungeon-Shop-Master/tests/scene.ts");
    const p=helper.inspectPlayer();
    helper.inspectPlayer({x:p.x+6,y:p.y,z:p.z});
  });
  await expect.poll(async()=>(await inspect()).hqMiniatureAnchors).toBe(0);
  expect((await inspect()).hqMiniatures?.resident).toBe(0);
  await expect.poll(async()=>{
    await aim();return (await inspect()).hqMiniatures?.visible??0;
  },{timeout:150000,intervals:[500,1000,2000]}).toBe(3);
  await page.locator("#open-dungeon").click();
  await expect.poll(async()=>(await inspect()).hqMiniatureAnchors).toBe(0);
  await page.locator("#close-dungeon").click();
  expect(await saved(page)).toEqual(before);expect(errors).toEqual([]);
  const report={cold,frames,elapsedMs:Date.now()-started,unchangedCampaign:true};
  console.log("HQ RC tabletop miniature evidence",JSON.stringify(report));
  await info.attach("hq-rc-table.json",{body:JSON.stringify(report,null,2),contentType:"application/json"});
});
