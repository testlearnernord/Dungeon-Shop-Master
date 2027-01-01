import { expect, test, type Page } from "@playwright/test";
import type { GameState } from "../src/game/gameState";

async function loadSavedGame(page: Page): Promise<GameState | null> {
  // Reads join the same ordered queue as autosaves, so completion is not a wall-clock guess.
  return page.evaluate(async () => {
    const path = "/Dungeon-Shop-Master/src/game/campaignSave.ts";
    const { CampaignStorage } = await import(path);
    return new CampaignStorage().loadGame();
  });
}

async function expectAuthoritativeVisitors(page: Page, state: GameState) {
  const expected = state.adventurers.filter(({ status }) => status === "at-shop")
    .map(({ id, name, role, status }) => ({ id, name, role, status }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const inspect = () => page.evaluate(async () => {
    const path = "/Dungeon-Shop-Master/tests/scene.ts";
    return (await import(path)).inspectNpcVisuals();
  });
  const assertVisuals = async () => {
    const visuals = await inspect();
    expect(visuals.visitors.map(({ id, name, role, status }) => ({ id, name, role, status }))
      .sort((a, b) => a.id.localeCompare(b.id))).toEqual(expected);
    expect(new Set(visuals.visitors.map(({ id }) => id)).size).toBe(expected.length);
    expect(visuals.visitors.every(({ hasLabel, unpickable }) => hasLabel && unpickable)).toBe(true);
    // Include child meshes to catch orphaned actors left outside the root-node map.
    expect([...new Set(visuals.npcMeshes.map((name: string) => /^npc-(adventurer-\d+)-/.exec(name)?.[1]))].sort())
      .toEqual(expected.map(({ id }) => id).sort());
    return visuals.frame;
  };
  const frame = await assertVisuals();
  await expect.poll(async () => (await inspect()).frame).toBeGreaterThan(frame + 2);
  await assertVisuals();
}

async function campaignMenu(page: Page) {
  if(await page.locator("#shop-status-content").isHidden())await page.locator("#toggle-shop-status").click();
  await page.locator(".shop-management-details").evaluate((element: HTMLDetailsElement) => { element.open = true; });
  await page.locator(".campaign-panel").evaluate((element: HTMLDetailsElement) => { element.open = true; });
}

async function exportSave(page: Page) {
  await campaignMenu(page);
  const downloaded = page.waitForEvent("download");
  await page.locator("#export-save").click();
  const stream = await (await downloaded).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString());
}

async function importSave(page: Page, content: string) {
  await page.locator("#save-file").setInputFiles({
    name: "campaign.json", mimeType: "application/json", buffer: Buffer.from(content),
  });
}

async function confirmImport(page: Page, content: string, accept = true) {
  const dialog = page.waitForEvent("dialog");
  const selecting = importSave(page, content);
  const confirmation = await dialog;
  if (accept) await confirmation.accept();
  else await confirmation.dismiss();
  await selecting;
}

// Persistence tests deliberately isolate material mutations at a paused
// world tick. Real continuous dawn, physical movement and saved traffic are
// covered by overnight, fullDaySleepAudit and shopTrafficReload. Do not
// simulate 24 calendar days without moving the physical customers.
const boot=async(page:Page)=>{
  await page.goto("./?e2e-pause-world");
  await expect(page.locator("#save-status")).toHaveText(/^(Saved Day 1\.|Continued saved Day 1\.)/,{timeout:30000});
};
const buy=async(page:Page)=>{
  if(await page.locator("#wholesale").isHidden())
    await page.locator("#open-wholesale").click();
  await page.getByRole("button",{name:"Buy 1 Waybread",exact:true}).click();
  await expect(page.locator("#wholesale-message")).toContainText("Bought 1 Waybread");
  await page.locator("#close-wholesale").click();
};
async function awaitBalance(page:Page,balance:number){
  await expect.poll(async()=>(await loadSavedGame(page))?.shopEconomy.balance,
    {timeout:30000}).toBe(balance);
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.",{timeout:30000});
}

test("committed inventory and economy autosave, reload exactly and continue deterministically",async({page})=>{
  const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));
  await boot(page);
  await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {withStockedSmallShelf}=await import("/Dungeon-Shop-Master/tests/browserShelfFixture.ts");
    await new CampaignStorage().saveGame(withStockedSmallShelf(createGameState()));
  });
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  await buy(page);
  await awaitBalance(page,18);
  const stock=await page.evaluate(()=>(window as Window&{__shopTestStockItem:(slot:string,item:string)=>string})
    .__shopTestStockItem("shelf-1-slot-1","bread"));
  expect(stock).toContain("Waybread");
  await expect.poll(async()=>(await loadSavedGame(page))?.shopEconomy.slots.find(s=>s.id==="shelf-1-slot-1")?.quantity,
    {timeout:30000}).toBe(1);
  const prior=await exportSave(page);
  expect(await loadSavedGame(page)).toEqual(prior.payload);
  expect(prior.payload.events.filter((e:{type:string})=>e.type==="sale")).toHaveLength(0);
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  expect((await exportSave(page)).payload).toEqual(prior.payload);
  await expectAuthoritativeVisitors(page,prior.payload);
  const expected=await page.evaluate(async(state)=>{
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const store=new GameStore(state);
    store.purchase("bread",1,1000);
    return store.state.shopEconomy;
  },prior.payload);
  await page.locator("#toggle-shop-status").click();
  await buy(page);
  await awaitBalance(page,16);
  const after=(await exportSave(page)).payload;
  expect(after.shopEconomy).toEqual(expected);
  expect(after.worldClock).toEqual(prior.payload.worldClock);
  expect(await loadSavedGame(page)).toEqual(after);
  expect(errors).toEqual([]);
});

test("imports validate before confirmation; new game and overwrite require confirmation",async({page})=>{
  await boot(page);
  const initial=await exportSave(page);
  await page.locator("#toggle-shop-status").click();
  await buy(page);await awaitBalance(page,18);
  const saved=await exportSave(page);
  for(const content of ["{broken",JSON.stringify({...saved,schemaVersion:999}),
    JSON.stringify({...saved,payload:{...saved.payload,rngState:-1}})]){
    await importSave(page,content);
    await expect(page.locator("#save-status")).toContainText("Import rejected:");
    expect((await exportSave(page)).payload).toEqual(saved.payload);
  }
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  await expect(page.locator("#menu-load")).toBeEnabled();
  page.once("dialog",dialog=>dialog.dismiss());
  await page.locator("#new-game").click();
  await expect(page.locator("#main-menu")).toBeVisible();
  expect(await loadSavedGame(page)).toEqual(saved.payload);
  await page.locator("#menu-load").click();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  expect((await exportSave(page)).payload).toEqual(saved.payload);
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  await expect(page.locator("#menu-load")).toBeEnabled();
  page.once("dialog",dialog=>dialog.accept());
  await page.locator("#new-game").click();
  await page.locator("#skip-prologue").click();
  await expect(page.locator("#galvik-prologue")).toBeHidden({timeout:20000});
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
  expect((await exportSave(page)).payload).toEqual(initial.payload);
  await confirmImport(page,JSON.stringify(saved),false);
  expect((await exportSave(page)).payload).toEqual(initial.payload);
  await confirmImport(page,JSON.stringify(saved));
  await awaitBalance(page,18);
  expect((await exportSave(page)).payload).toEqual(saved.payload);
  await page.goto("./?e2e-pause-world");
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  expect((await exportSave(page)).payload).toEqual(saved.payload);
  await expectAuthoritativeVisitors(page,saved.payload);
});

test("storage denial remains playable and exportable without destroying data",async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,"indexedDB",{get(){throw new DOMException("Storage denied","SecurityError");}});
  });
  await page.goto("./?e2e-pause-world");
  await expect(page.locator("#save-status")).toContainText("Save error:",{timeout:30000});
  await buy(page);
  expect((await exportSave(page)).payload.shopEconomy.balance).toBe(18);
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  await expect(page.locator("#new-game")).toBeEnabled();
  page.once("dialog",dialog=>dialog.accept());
  await page.locator("#new-game").click();
  await page.locator("#skip-prologue").click();
  await expect(page.locator("#galvik-prologue")).toBeHidden({timeout:20000});
  await expect(page.locator("#day")).toHaveText("Day 1");
  await expect(page.locator("#save-status")).toContainText("Save error:");
});

test("a 220-day metadata history survives import and reload without a parallel event HUD",async({page})=>{
  await boot(page);
  // A deliberately authored validation fixture for large historical metadata,
  // not a claim that 220 days of combat/economy have been simulated.
  const content=await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {createSave}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {emptyShopTraffic}=await import("/Dungeon-Shop-Master/src/game/shopTraffic.ts");
    const {firstWorldTickOfDay}=await import("/Dungeon-Shop-Master/src/game/worldClock.ts");
    const {activateLiveDungeon}=await import("/Dungeon-Shop-Master/src/game/liveDungeonRuntime.ts");
    const base=createGameState(),day=221,tick=firstWorldTickOfDay(day);
    const state=activateLiveDungeon({...base,day,
      worldClock:{...base.worldClock,tick},
      shopTraffic:emptyShopTraffic(day,tick),
      shopEconomy:{...base.shopEconomy,dailySales:{day,units:0,revenue:0}},
      events:[...base.events,...Array.from({length:220},(_,i)=>({
        id:"day-"+(i+2)+":started",type:"day-started" as const,day:i+2,
        message:"Day "+(i+2)+" began.",
      }))],
    });
    return JSON.stringify(createSave(state));
  });
  await confirmImport(page,content);
  await expect(page.locator("#save-status")).toHaveText("Saved Day 221.",{timeout:30000});
  const imported=await exportSave(page);
  expect(imported.payload.events).toEqual(JSON.parse(content).payload.events);
  expect(imported.payload.day).toBe(221);
  await expect(page.locator("#day-history, #world-events")).toHaveCount(0);
  await expect(page.locator("#world-event-feed")).toHaveCount(1);
  expect(await page.locator("#adventurer-roster li").count()).toBeLessThanOrEqual(20);
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 221.");
  expect((await exportSave(page)).payload).toEqual(imported.payload);
});

test("corrupt latest stays untouched until explicit backup recovery",async({page})=>{
  await boot(page);
  const original=await loadSavedGame(page);expect(original).not.toBeNull();
  await buy(page);await awaitBalance(page,18);
  await page.evaluate(async()=>{
    await new Promise<void>((resolve,reject)=>{
      const open=indexedDB.open("dungeon-shop-master-campaign",1);
      open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{
        const db=open.result,transaction=db.transaction("saves","readwrite");
        const store=transaction.objectStore("saves"),get=store.get("campaign");
        get.onsuccess=()=>store.put({...get.result,latest:"{corrupt"},"campaign");
        transaction.oncomplete=()=>{db.close();resolve();};
        transaction.onabort=()=>{db.close();reject(transaction.error);};
      };
    });
  });
  await page.reload();
  await expect(page.locator("#save-status")).toContainText("Save error:");
  await buy(page);
  expect((await exportSave(page)).payload.shopEconomy.balance).toBe(18);
  await page.reload();
  await expect(page.locator("#save-status")).toContainText("Save error:");
  expect((await exportSave(page)).payload.shopEconomy.balance).toBe(20);
  await campaignMenu(page);
  page.once("dialog",dialog=>dialog.accept());
  await page.locator("#recover-save").click();
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.",{timeout:30000});
  expect(await loadSavedGame(page)).toEqual(original);
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  expect((await exportSave(page)).payload).toEqual(original);
});

test("rapid material commits wait for blocked storage and reload the latest queued snapshot",async({page})=>{
  await boot(page);
  const initial=await loadSavedGame(page);expect(initial).not.toBeNull();
  const release=await page.evaluateHandle(async()=>{
    return new Promise<()=>void>((resolve,reject)=>{
      const open=indexedDB.open("dungeon-shop-master-campaign",1);
      open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{
        const db=open.result,transaction=db.transaction("saves","readwrite");
        let holding=true;
        const keepAlive=()=>{
          const get=transaction.objectStore("saves").get("campaign");
          get.onsuccess=()=>{if(holding)keepAlive();};
        };
        transaction.oncomplete=transaction.onabort=()=>db.close();
        keepAlive();resolve(()=>{holding=false;});
      };
    });
  });
  try{
    await buy(page);
    await expect(page.locator("#save-status")).toHaveText("Saving Day 1…");
    await buy(page);
    await buy(page);
    await expect(page.locator("#merchant-gold")).toHaveText("Merchant gold: 14g");
    await expect(page.locator("#save-status")).toHaveText("Saving Day 1…");
  }finally{
    await release.evaluate(unlock=>unlock());
    await release.dispose();
  }
  await awaitBalance(page,14);
  const saved=await exportSave(page);
  expect(saved.payload.shopEconomy.bag.bread).toBe(initial!.shopEconomy.bag.bread+3);
  expect(await loadSavedGame(page)).toEqual(saved.payload);
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  expect((await exportSave(page)).payload).toEqual(saved.payload);
  await expectAuthoritativeVisitors(page,saved.payload);
});

test("quota failures preserve memory and later writes recover without a stale snapshot",async({page})=>{
  await boot(page);
  await page.evaluate(()=>{
    const original=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){
      IDBObjectStore.prototype.put=original;
      throw new DOMException("Quota exceeded","QuotaExceededError");
    };
  });
  await test.step("failed write leaves the purchased goods in memory",async()=>{
    await buy(page);
    await expect(page.locator("#save-status")).toContainText("Save error:",{timeout:30000});
    await expect(page.locator("#save-status")).toContainText("Quota exceeded");
    await expect(page.locator("#merchant-gold")).toHaveText("Merchant gold: 18g");
  });
  await test.step("the error must not block export or overwrite the durable save",async()=>{
    expect((await exportSave(page)).payload.shopEconomy.balance).toBe(18);
    expect((await loadSavedGame(page))?.shopEconomy.balance).toBe(20);
  });
  await test.step("another real purchase saves the newest snapshot",async()=>{
    if(await page.locator("#shop-status-content").isVisible())
      await page.locator("#toggle-shop-status").click();
    await buy(page);await awaitBalance(page,16);
  });
  const saved=await exportSave(page);
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  expect((await exportSave(page)).payload).toEqual(saved.payload);
});
