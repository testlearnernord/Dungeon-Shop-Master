import {expect,test,type Page} from "@playwright/test";

// Dedicated explicit RC scope. Keep the existing ordinary E2E and CI
// behavior unchanged, and use the exact game save/clock APIs, not fake actors.
test.skip(process.env.DSM_HQ_RC!=="1","Explicit HQ release-candidate scope");
type Actor={id:string;status?:string;anatomy?:string;visible?:boolean;legacyVisible?:boolean;position?:number[]|null;anatomyPerformance?:unknown;bodyPerformance?:unknown;cue?:string};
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
    return {tick:s.worldClock.tick,adventurers:s.adventurers,parties:s.dungeonParties,worlds:s.dungeonWorlds,live:s.liveDungeon,events:s.events,gold:s.shopEconomy.gold};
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
async function boot(page:Page){
  await page.goto("./?e2e-pause-world=1&hq-anatomy=1");
  await expect(page.locator("#save-status")).toHaveText(/^(?:Saved|Continued saved) Day 1\.$/,{timeout:60000});
  await expect(page.locator("body")).toHaveAttribute("data-hq-shop-preview","ready");
  // Warm the same browser-side source imports before writing a fixture.
  await expect.poll(async()=>{
    try{
      return await page.evaluate(async()=>{
        await import("/Dungeon-Shop-Master/src/game/gameState.ts");
        await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
        await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
        await import("/Dungeon-Shop-Master/src/game/dungeonLayout.ts");
        await import("/Dungeon-Shop-Master/src/game/spatialDungeonExploration.ts");
        await import("/Dungeon-Shop-Master/src/game/heroProgression.ts");
        return true;
      });
    }catch(error){if(/Execution context was destroyed|Failed to fetch dynamically imported module/.test(String(error)))return false;throw error;}
  },{timeout:30000,intervals:[200,400,800]}).toBe(true);
  await expect(page.locator("#save-status")).toHaveText(/^(?:Saved|Continued saved) Day 1\.$/,{timeout:60000});
}
test("RC: three LIVE heroes, selected identity, floor switch and teardown preserve campaign",async({page},info)=>{
  test.setTimeout(600000);
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await boot(page);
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

  await page.reload();await expect(page.locator("#day")).toHaveText("Day 1",{timeout:60000});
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
  await boot(page);
  const heroId=await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const {DUNGEON_STEP_INTERVAL_TICKS}=await import("/Dungeon-Shop-Master/src/game/liveDungeonRuntime.ts");
    const {generateExpeditionLayout,dungeonNeighbors}=
      await import("/Dungeon-Shop-Master/src/game/dungeonLayout.ts");
    const {emptySpatialDungeonWorld}=await import("/Dungeon-Shop-Master/src/game/spatialDungeonExploration.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const initial=createGameState(7351);
    const map=generateExpeditionLayout(7351,1);
    const monster=map.features.find(f=>f.kind==="monster"&&
      dungeonNeighbors(map,f).length>0);
    if(!monster)throw Error("Missing seeded dungeon monster");
    const approach=dungeonNeighbors(map,monster)[0];
    const monsterIndex=monster.z*map.width+monster.x;
    const visited=map.tiles.flatMap((tile,index)=>
      tile!=="wall"&&index!==monsterIndex?[index]:[]);
    const hero=initial.adventurers.find(h=>h.status==="exploring"&&h.floor===1);
    if(!hero)throw Error("Missing real explorer");
    // Match the genuine active-fight unit fixture: a prepared explorer
    // and only the selected site still active, so resource priorities do
    // not redirect this presentation test toward an unrelated chest.
    const {heroProgression}=await import("/Dungeon-Shop-Master/src/game/heroProgression.ts");
    const armed={...hero,role:"tank" as const,equipment:{weapon:"Iron Sword",armor:"Leather Vest"},
      traits:["brave","quiet","stubborn"] as const};
    const ready={...armed,health:heroProgression(armed).maxHealth};
    const store=new GameStore({...initial,
      adventurers:initial.adventurers.map(h=>h.id===hero.id?ready:
        {...h,status:"at-shop" as const,floor:"shop" as const,shopStayDays:0}),
      dungeonWorlds:[{floor:1 as const,world:{
        ...emptySpatialDungeonWorld(),
        resolvedFeatureIds:map.features.filter(f=>f.id!==monster.id).map(f=>f.id),
        heroes:[{heroId:hero.id,...approach,visited}],
      }}],
    });
    store.enableLiveDungeon();
    // One spatial step reaches the known monster; the 10-tick event records
    // an authentic combat frame without accidentally finishing the duel.
    store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS+10);
    if(!store.state.liveDungeon.combats.some(f=>f.heroIds.includes(hero.id)))
      throw Error("Expected authentic running fight");
    await new CampaignStorage().saveGame(store.state);
    return hero.id;
  });

  await page.reload();await expect(page.locator("#day")).toHaveText("Day 1",{timeout:60000});
  const before=await saved(page);
  await page.locator("#open-roster").click();
  const card=page.locator("#roster-detail-list details.roster-card[data-hero-id='"+heroId+"']");
  await expect(card).toBeVisible();
  await card.locator("summary").click();
  await card.locator(".roster-watch-live").click();
  await expect(page.locator("#dungeon-mode-description")).toContainText("whole-floor dungeon overview",{timeout:30000});
  await expect(page.locator("#dungeon-watch-live-combat")).toBeVisible({timeout:30000});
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
  const report={surface:"LIVE arena",heroId,loadMs,frames,arena,afterClose:await read(page),unchangedCampaign:true};
  console.log("HQ RC arena evidence",JSON.stringify(report));
  await info.attach("hq-rc-arena.json",{body:JSON.stringify(report,null,2),contentType:"application/json"});
});
