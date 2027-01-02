import {setupCursedThreshold} from "./cursedThreshold.ts";
import {createPrologueAction} from "./game/prologueAction.ts";
import {installShopLightBudget} from "./game/shopLighting.ts";
import {createPrologue} from "./prologue.ts";
import {setupGalvikProgressHud} from "./galvikProgressHud.ts";
import {DUNGEON_STEP_INTERVAL_TICKS} from "./game/dungeonPacing.ts";
import {createBuybackChest} from "./game/buybackChestVisual.ts";
import {setupShopRewardFeedback} from "./game/shopRewardFeedback.ts";
import {wantsChestBuyback,wantsUsedGearVisit,availableUsedGear} from "./game/dungeonBuyback.ts";
import { createMerchantActions } from "./game/merchantActions.ts";
import {setupWallTorchPlacements} from "./game/wallTorchVisuals.ts";
import { createShopRoomVisuals } from "./game/shopRoomVisuals.ts";
import { createCashierSfx } from "./cashierSfx.ts";
import { setupGameSfx } from "./gameSfx.ts";
import {setupPerformanceHud} from "./performanceHud.ts";
import {RenderQualityController} from "./game/renderQualityController.ts";
import type {RenderQualityMode} from "./game/adaptiveResolution.ts";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { createFirstPersonCamera } from "./game/firstPersonController";
import {type ItemId} from "./game/economy.ts";
import {Quickbar} from "./game/quickbar.ts";
import {loadQuickbar,setupInventoryHud} from "./inventoryHud.ts";

import { GameStore } from "./game/gameStore";
import { WorldClockPacer } from "./game/worldClockPacer.ts";
import { setupLiveDungeonHud } from "./liveDungeonHud.ts";
import { hqAnatomyEnabled } from "./game/hqAnatomyPolicy.ts";
import {WORLD_TICKS_PER_GAME_MINUTE,lastWorldTickOfDay} from "./game/worldClock.ts";
import {advanceSleepSlice} from "./game/sleepAdvance.ts";
import {advancePhysicalShopWorldTicks} from "./game/shopWorldAdvance.ts";
import { InteractionSystem } from "./game/interactionSystem";
import { NpcVisualSystem } from "./game/npcVisualSystem";
import { manuallyPaidVisitors,currentShopVisitEvents,type VisitorSnapshot } from "./game/npcVisitors.ts";
import { forecastShoppingIntents } from "./game/shopperIntents.ts";
import { setupNpcTrafficDebug } from "./game/npcTrafficDebug.ts";
import { CombatLabController } from "./game/combatLabController.ts";
import { DungeonViewer } from "./game/dungeonViewer";
import {ObservationTransitionDirector} from "./game/observationTransitionDirector.ts";
import { createRosterBoard } from "./game/rosterBoard";
import {setupWallPortraitVisuals} from "./game/wallPortraitVisuals.ts";
import { setupRosterBoardHud } from "./rosterBoardHud";
import { Shop } from "./game/shop";
import { setupBlueprintHud } from "./blueprintHud.ts";
import { setupBedroomFurnitureVisuals } from "./game/bedroomFurnitureVisuals.ts";
import {setupCellarFurnitureVisuals} from "./game/cellarFurnitureVisuals.ts";
import {setupCellarForgeVisuals} from "./game/cellarForgeVisuals.ts";
import {setupCellarForgeHud} from "./forgeHud.ts";
import {setupGraveyardHud} from "./graveyardHud.ts";
import {setupCellarTableVisuals} from "./game/cellarTableVisuals.ts";
import {setupWorldClockVisuals} from "./game/worldClockVisuals.ts";
import {setupCellarPondVisuals} from "./game/cellarPondVisuals.ts";
import {setupFishingHud} from "./fishingHud.ts";

import {setupEmployeeHud} from "./employeeHud.ts";
import {setupEmployeeVisuals} from "./game/employeeVisuals.ts";
import "./employeeHud.css";
import { buildWorld } from "./game/world";
import { setupDayHud } from "./dayHud";
import {setupWorldEventFeed} from "./worldEventFeedHud.ts";
import type {WorldFeedTarget} from "./game/worldFeedProjection.ts";
import {sleepEchoReplayTarget} from "./ledgerSleepEchoes.ts";
import {BOSS_INTRO_SECONDS,GROUP_COMBAT_INTRO_SECONDS} from "./game/groupCombatIntro.ts";
import {WorldHeroCards} from "./worldHeroCards.ts";
import {findCommittedDeathFootage} from "./game/deathFootage.ts";
import { setupMerchantLedger, type MerchantLedger } from "./merchantLedger.ts";
import { setupBedtime, type BedtimeController } from "./bedtime.ts";
import { setupEconomyHud } from "./economyHud";
import { setupSalesHud } from "./salesHud";
import {setupExpeditionArchiveHud} from "./expeditionArchiveHud.ts";
import { currentDayReceipts } from "./game/saleView";
import { loadCampaign, setupCampaignHud } from "./campaignHud";
import { setupSoundtrack } from "./soundtrack";
import {chooseCampaign,hideMainMenu} from "./mainMenu.ts";
import {tableMusicNear} from "./soundtrackPolicy.ts";
import {CELLAR_FLOOR_Y} from "./game/cellarRoom.ts";
import "./mainMenu.css";
import { setupCashierHud } from "./cashierHud.ts";
import { setupBeggarHud } from "./beggarHud.ts";
import { setupDebtBookHud } from "./debtBookHud.ts";
import { setupShopStatusToggle,
  setupTransientStatus,setupShopServiceBrief } from "./shopHudLayout";
import { setupAdventurerOverview } from "./adventurerOverview";
import { setupHudMouseMode } from "./hudMouseMode";
import { setupInterfaceIcons,watchInterfaceDialogs } from "./uiIcons.ts";
import "./styles.css";
import "./uiTheme.css";
import "./merchantLedger.css";
import "./beggarHud.css";
import "./blueprintHud.css";
import "./debtBookHud.css";
import "./fishingHud.css";
import "./heroBuybackHud.css";
import "./immersiveUi.css";
import "./cashierLive.css";
import "./expeditionArchive.css";
import "./dungeonMapHud.css";
import "./observationTransition.css";
import "./worldEventFeed.css";
import "./forgeHud.css";
import "./heroCard.css";
import "./inventoryHud.css";
import "./liveDungeonInterface.css";
import "./shopInterface.css";
import "./combatInterface.css";

async function startGame(): Promise<void> {
// Existing E2E fixtures explicitly use the test build's direct boot; dedicated
// title-screen coverage opts into the production startup path.
const showMenu=import.meta.env.VITE_E2E!=="1"||
  new URLSearchParams(location.search).has("e2e-main-menu");
const soundtrack=setupSoundtrack(showMenu?"menu":"shop");
const sfx=setupGameSfx();
if(!showMenu)hideMainMenu();
if(showMenu&&import.meta.env.VITE_HQ_SHOP_PREVIEW==="1"&&hqAnatomyEnabled(location.search)){
  void import("./game/hqShopPreviewBootstrap.ts").then(module=>module.prefetchHqRuntimeLibrary(import.meta.env.BASE_URL)).catch(error=>console.warn("HQ menu prefetch unavailable",error));
}
const loadedCampaign=await loadCampaign();
const campaign=showMenu?await chooseCampaign(loadedCampaign):{...loadedCampaign,opening:undefined};
if(!campaign.opening)soundtrack.setScene("shop");
setupInterfaceIcons();
watchInterfaceDialogs();
setupShopStatusToggle();
setupAdventurerOverview();
const canvas = document.querySelector<HTMLCanvasElement>("#renderCanvas");
const inventoryElement = document.querySelector<HTMLDivElement>("#inventory");
const statusElement = document.querySelector<HTMLDivElement>("#status");

if (!canvas || !inventoryElement || !statusElement) {
  throw new Error("The game canvas and HUD must exist before the game starts.");
}

const prologue=campaign.opening?createPrologue(campaign.opening,soundtrack,sfx):null;
setupHudMouseMode(canvas);

const statusHud = statusElement;
setupTransientStatus(statusHud);
const engine = new Engine(canvas, true, { antialias: true, preserveDrawingBuffer: false });
const scene = new Scene(engine);
const renderQuality=new RenderQualityController(engine);
const runtimePerf=setupPerformanceHud({
  details:()=>renderQuality.diagnostics(scene),
  cycleQuality:()=>renderQuality.cycle(),
});
const camera = createFirstPersonCamera(canvas, scene);
installShopLightBudget(scene,()=>!!prologue?.active);
prologue?.prepare(scene);
const worldItems = buildWorld(scene);
const store = new GameStore(campaign.state);
let isShopActive = () => !prologue?.active;
const threshold=setupCursedThreshold(scene,camera,canvas,store,sfx,()=>isShopActive(),()=>employeeVisuals.tettel,
  ()=>({visuals:tableVisuals,floor:dungeon.selectedLiveFloor}));
setupWallTorchPlacements(scene,store);
const heroCards = new WorldHeroCards(store,visible=>{
  // The world keeps ticking, but an inspection must release FPS mouse-look.
  if(!isShopActive())return;
  if(visible){
    camera.detachControl();
    if(document.pointerLockElement===canvas)void document.exitPointerLock();
  }else if(!document.querySelector("dialog[open]")&&
           !document.body.classList.contains("blueprint-active")){
    camera.attachControl(canvas,true);
  }
});

// Live time is the exclusive owner in real gameplay. Unit fixtures that
// directly advance a legacy day do not run simultaneous spatial motors.
store.enableLiveDungeon();
const worldClockPacer = new WorldClockPacer();
// A strict test-only boot gate: exercise a real Save/Reload checkpoint with
// ZERO intervening 50ms world ticks before Playwright can inspect it.
// Normal players never see this URL switch; there is still one world clock.
if(import.meta.env.VITE_E2E==="1"&&
   new URLSearchParams(window.location.search).has("e2e-pause-world"))
  worldClockPacer.setPaused("e2e",true);
// E2E-only CPU attribution for the real world clock. No extra engine,
// timer, render or save mutation. Vite eliminates this in production builds.
const profileCounters=new Map<string,{ms:number;calls:number;maxMs:number}>();
const profile=<T>(phase:string,work:()=>T):T=>{
  if(import.meta.env.VITE_E2E!=="1")return work();
  const start=performance.now();
  try{return work();}
  finally{
    const elapsed=performance.now()-start;
    const old=profileCounters.get(phase)??{ms:0,calls:0,maxMs:0};
    profileCounters.set(phase,{ms:old.ms+elapsed,calls:old.calls+1,
      maxMs:Math.max(old.maxMs,elapsed)});
  }
};

if(import.meta.env.VITE_E2E==="1")store.setPerformanceProfiler(profile);

let ignoreNextClockFrame=false;
document.addEventListener("visibilitychange",()=>{
  worldClockPacer.reset();
  ignoreNextClockFrame=true;
});
setupBedroomFurnitureVisuals(scene,store);
setupCellarFurnitureVisuals(scene,store);
const forgeVisuals=setupCellarForgeVisuals(scene,store);
worldItems.push({id:"cellar-forge-anvil",mesh:forgeVisuals.anvil,kind:"cellar-forge"});
const forgeHud=setupCellarForgeHud(store,output=>{
  if(output==="ghoul-leather-vest")sfx.play("forge-leather");
  else {forgeVisuals.flash();sfx.play("forge-hammer");}
},scene);
const tableVisuals=setupCellarTableVisuals(scene,store);
setupWorldClockVisuals(scene,store);
const roomVisuals=createShopRoomVisuals(scene);
const cellarVisuals=createShopRoomVisuals(scene,"cellar");
let lastDrawnRoom:typeof store.state.shopRoom|null=null;
let lastDrawnCellar:typeof store.state.cellarRoom|null=null;
const refreshRoom=()=>{
  const room=store.state.shopRoom;
  if(room===lastDrawnRoom)return;
  lastDrawnRoom=room;
  roomVisuals.update(room);
};
const refreshCellar=()=>{
  if(store.state.cellarRoom===lastDrawnCellar)return;
  lastDrawnCellar=store.state.cellarRoom;
  cellarVisuals.update(store.state.cellarRoom);
};
store.subscribe(refreshRoom);
refreshRoom();
store.subscribe(refreshCellar);
refreshCellar();
const pondMesh=setupCellarPondVisuals(scene,store);
worldItems.push({id:"cellar-fishing-pond",mesh:pondMesh,kind:"cellar-pond"});
const shop = new Shop(scene, store);
const buybackChest=createBuybackChest(scene,store);
worldItems.push({id:"recovered-goods-chest",mesh:buybackChest.mesh,kind:"buyback-chest"});
const board = createRosterBoard(scene, store,import.meta.env.VITE_E2E==="1"?profile:undefined);
const portraitMeshes=setupWallPortraitVisuals(scene,store);
worldItems.push(...portraitMeshes.map(mesh=>({id:mesh.name,mesh,kind:"cellar-door" as const})));
worldItems.push({ id: "adventurer-roster-board", mesh: board.mesh, kind: "roster-board" });
let watchLiveHero:(heroId:string)=>boolean=()=>false;
const openRoster = setupRosterBoardHud(canvas, camera, store,
  id=>watchLiveHero(id),heroCards);
const debtBook=setupDebtBookHud(canvas,camera,store);
let bedtime:BedtimeController|null=null;
let ledger:MerchantLedger|null=null;
let beggarHud:ReturnType<typeof setupBeggarHud>|null=null;
const blueprint=setupBlueprintHud(canvas,camera,store,()=>isShopActive());
// Compile-time opt-in from the isolated HQ Vite server only. Ordinary
// builds never request draft assets, even with arbitrary URL parameters.
const hqShopPreview=import.meta.env.VITE_HQ_SHOP_PREVIEW==="1";
const hqOwner=hqShopPreview
  ?await (await import("./game/hqShopPreviewBootstrap.ts")).createHqShopPreviewOwner(scene,import.meta.env.BASE_URL)
  :undefined;
if(hqShopPreview)document.body.dataset.hqShopPreview=hqOwner?"ready":"fallback";
tableVisuals.setHqOwner(hqOwner);
const npcVisuals = new NpcVisualSystem(scene,hqOwner);
if(hqShopPreview){
  document.title="Dungeon Shop Master";
  (window as Window & {__hqShopPreviewSnapshot?:()=>unknown}).__hqShopPreviewSnapshot=()=>npcVisuals.inspectHqPreview();
}
const employeeVisuals=setupEmployeeVisuals(scene,store);
const graveyardHud=setupGraveyardHud(store,camera,()=>isShopActive());
const employeeHud=setupEmployeeHud(canvas,camera,store,()=>isShopActive());
// The physical customer motor reports exits after removing its outgoing mesh.
// The store commits the event only after saving that motor's new checkpoint.
setupNpcTrafficDebug(npcVisuals);
const trade=setupEconomyHud(canvas,store,()=>isShopActive(),open=>{
  if(open)camera.detachControl();
  else if(isShopActive()&&!document.querySelector("dialog[open]"))camera.attachControl(canvas,true);
});
let currentVisitorSnapshots:readonly VisitorSnapshot[]=[];
const dayClock=setupDayHud(
  canvas, store,
  (current, previous) => {
    currentVisitorSnapshots=current;
    npcVisuals.reconcile(current, previous);
  },
  () => npcVisuals.showSales(currentDayReceipts(store.state)),
  import.meta.env.VITE_E2E==="1"?profile:undefined,
);
/** E2E-only access to the existing authoritative transition.
 * No player-facing shortcut or production build entry point is created. */
if(import.meta.env.VITE_E2E==="1"){
  const hooks=window as Window & {
    __shopTestAdvanceDay?:()=>void;
    __shopTestStockItem?:(slotId:string,itemId:ItemId)=>string;
    __shopTestRestockWait?:(heroId:string,seconds:number)=>void;
    __shopTestReadyCheckout?:()=>string|null;
    __shopTestTraffic?:()=>unknown;
    __shopTestEmployeeAuditSnapshot?:()=>unknown;
    __shopTestPauseWorld?:(paused:boolean)=>void;
    __shopTestSaveTrafficNow?:()=>Promise<unknown>;
    __shopTestHydratedTraffic?:unknown;
    __shopTestAdvanceDungeonTick?:()=>void;
    __shopTestAdvanceWorldTicks?:(ticks:number)=>void;
    __shopTestTimedWorldAdvance?:(ticks:number)=>{
      durationMs:number;advanced:number;eventsAdded:number;
      pendingBefore:number;pendingAfter:number;activeCombats:number;
      heroes:number;day:number;
    };
    __shopTestReadProfile?:()=>Record<string,{ms:number;calls:number;maxMs:number}>;
    __shopTestPresentAt?:(fraction:number)=>unknown;
    __shopTestSetRenderQuality?:(mode:RenderQualityMode)=>void;
    __shopTestRenderQualityInfo?:()=>ReturnType<RenderQualityController["info"]>;
  };
  hooks.__shopTestAdvanceDay=()=>dayClock.endDayFromBed();
  hooks.__shopTestStockItem=(slotId,itemId)=>
    store.transfer(slotId,itemId,"stock");
  hooks.__shopTestRestockWait=(heroId,seconds)=>
    npcVisuals.setRestockTimeForE2E(heroId,seconds);
  hooks.__shopTestReadyCheckout=()=>npcVisuals.readyCheckoutHeroId();
  // This invokes the real scheduled world event owner, not a second
  // explorer/combat engine. Test-only fast-forward avoids a real movement delay.
  hooks.__shopTestAdvanceDungeonTick=()=>store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  // Single genuine scheduler, with a small test-controlled tick count.
  // This only instruments the fast/slow render-path guard; production has
  // no hook and no alternate movement or economic resolver.
  hooks.__shopTestAdvanceWorldTicks=ticks=>store.advanceWorldTime(ticks);
  // Measure the real scheduled event executor + synchronous subscribers,
  // with no synthetic hero/combat decisions. This is deliberately NOT a
  // physically interleaved shop step; only the regular render loop owns
  // interleaved real shopper movement. Never enabled in production.
  hooks.__shopTestTimedWorldAdvance=ticks=>{
    const before=store.state;
    const started=performance.now();
    store.advanceWorldTime(ticks);
    const next=store.state;
    return {durationMs:performance.now()-started,
      advanced:next.worldClock.tick-before.worldClock.tick,
      eventsAdded:next.events.length-before.events.length,
      pendingBefore:before.worldClock.pending.length,
      pendingAfter:next.worldClock.pending.length,
      activeCombats:next.liveDungeon.combats.length,
      heroes:next.adventurers.filter(hero=>hero.health>0).length,
      day:next.day};
  };
  hooks.__shopTestReadProfile=()=>{
    const sample=Object.fromEntries(profileCounters);
    profileCounters.clear();
    return sample;
  };
  hooks.__shopTestSetRenderQuality=mode=>renderQuality.setMode(mode);
  hooks.__shopTestRenderQualityInfo=()=>renderQuality.info();
  // Pure presentation diagnostic: physical source checkpoint and live NPC
  // roots must match exactly before/after a fractional render override.
  hooks.__shopTestPresentAt=fraction=>{
    const {day,worldClock}=store.state;
    const snapshot=()=>npcVisuals.snapshotTraffic(day,worldClock.tick);
    const before=snapshot();
    const during=npcVisuals.renderInterpolated(fraction,snapshot);
    const after=snapshot();
    return {before,during,after};
  };
  hooks.__shopTestTraffic=()=>structuredClone(store.state.shopTraffic);
  // Read-only, compact live measurement. Do not copy replay tapes or sample
  // IndexedDB latency as worker idle time. Available only in E2E builds.
  hooks.__shopTestEmployeeAuditSnapshot=()=>{
    const s=store.state;
    return structuredClone({day:s.day,tick:s.worldClock.tick,
      worker:s.employees[0],actors:s.shopTraffic.actors.map(a=>({
        heroId:a.heroId,phase:a.phase,shoppingPhase:a.shoppingPhase,
        checkoutQueueIndex:a.checkoutQueueIndex})),
      carts:s.shopCarts,requests:s.shopRequests,
      balance:s.shopEconomy.balance,bag:s.shopEconomy.bag,slots:s.shopEconomy.slots,
      debts:s.shopDebts,events:s.events.filter(e=>e.day===s.day&&
        ["sale","tip","shop-credit","debt-repayment","shop-departure","shop-walkout","hero-buyback","discovery-buyback"].includes(e.type))
        .map(({id,type,adventurerId,itemId,quantity,revenue,debtGold,repaidGold,cost,message,shopReason})=>
          ({id,type,adventurerId,itemId,quantity,revenue,debtGold,repaidGold,cost,message,shopReason}))});
  };
  hooks.__shopTestPauseWorld=paused=>worldClockPacer.setPaused("e2e",paused);
  hooks.__shopTestSaveTrafficNow=async()=>{
    const {CampaignStorage}=await import("./game/campaignSave.ts");
    await new CampaignStorage().saveGame(store.state);
    return structuredClone(store.state.shopTraffic);
  };
}
// The forecast is read-only. Only actual reserved checkout transfers gold.
// Stock changes trigger replanning.
let lastShoppingState:typeof store.state|null=null;
const refreshShoppingIntents = () => {
  const state=store.state;
  // World time changes every second. Replan physical routes ONLY if the
  // buyer, money, stock, requests, carts, events, layout or room actually changed.
  // Saved petition countdowns are read directly through their clock accessor.
  if(lastShoppingState&&lastShoppingState.adventurers===state.adventurers&&
    lastShoppingState.buybackChestOpen===state.buybackChestOpen&&
    lastShoppingState.shopEconomy===state.shopEconomy&&
    lastShoppingState.shopRequests===state.shopRequests&&
    lastShoppingState.shopCarts===state.shopCarts&&
    lastShoppingState.shopLayout===state.shopLayout&&
    lastShoppingState.shopRoom===state.shopRoom&&
    lastShoppingState.events===state.events)return;
  lastShoppingState=state;
  npcVisuals.setHqActingFacts(state.events,state.adventurers,()=>store.state.worldClock.tick);
  npcVisuals.setShoppingIntents(
  forecastShoppingIntents(state),
  store.state.shopLayout, shop, store.state.shopCarts,
  (heroId,slotId)=>{
    const previous=store.state;
    store.pickUpShopItem(heroId,slotId);
    return store.state!==previous;
  },
  manuallyPaidVisitors(state.events,state.day),
  (heroId,reason)=>store.walkOutWithoutPurchase(heroId,reason),state.shopRoom,{
    start:(heroId,itemId,reason)=>{
      const due=store.startShopRequest(heroId,itemId,reason);
      return due===null?null:
        (due-store.state.worldClock.tick)/WORLD_TICKS_PER_GAME_MINUTE;
    },
    remaining:heroId=>{
      const remaining=store.shopRequestRemaining(heroId);
      return remaining===null?null:remaining/WORLD_TICKS_PER_GAME_MINUTE;
    },
    shortenE2E:(heroId,seconds)=>store.shortenShopRequestForE2E(heroId,seconds),
    expiredWithoutStock:heroId=>currentShopVisitEvents(store.state.events,store.state.day,heroId)
      .some(event=>event.type==="shop-walkout"&&event.shopReason==="unavailable"),
  },{heroes:new Set(state.adventurers.filter(h=>wantsChestBuyback(state,h.id)||wantsUsedGearVisit(state,h.id)).map(h=>h.id)),
    sell:(heroId,position)=>store.buybackAtChest(heroId,position),
    offer:heroId=>wantsUsedGearVisit(store.state,heroId)?availableUsedGear(store.state,heroId)[0]:undefined,
    accept:(heroId,itemId,position)=>store.acceptUsedGearAtChest(heroId,itemId,position),
    resolved:()=>syncTrafficCheckpoint()});
};
store.subscribe(refreshShoppingIntents);
refreshShoppingIntents();
// The existing physical NPC motor is the ONLY authority for its movement
// checkpoint. A snapshot is committed after a real shop step or material
// player mutation, and never regenerated by another movement algorithm.
let trafficSyncing=false;
let shopTickInProgress=false;
let replacingCampaign=false;
// The authoritative NPC motor always advances after a successful 50ms
// tick. Its checkpoint MUST be saved, even when the actor graph happens
// to be stationary. A deep JSON equality check on all moving actors/routes
// has no meaning on this hot path, and used to run twice every tick.
const syncTrafficCheckpointAfterStep=()=>syncTrafficCheckpoint(true);
const syncTrafficCheckpoint=(committedPhysicalTick=false)=>{
  if(trafficSyncing||replacingCampaign)return;
  const state=store.state;
  const checkpoint=profile("traffic-snapshot",
    ()=>npcVisuals.snapshotTraffic(state.day,state.worldClock.tick));
  // Explicit furniture/roster writes can call this without a world step:
  // keep the equivalence guard in that cold path to avoid no-op commits.
  if(!committedPhysicalTick&&profile("traffic-compare",
    ()=>JSON.stringify(checkpoint)===JSON.stringify(state.shopTraffic)))return;
  trafficSyncing=true;
  try{
    profile("traffic-validate-notify",()=>store.commitShopTraffic(checkpoint));
    if(committedPhysicalTick)npcVisuals.rememberCommittedMotion(
      state.shopTraffic,checkpoint);
    else npcVisuals.clearPresentationMotion();
  }finally{trafficSyncing=false;}
};
const restoreTrafficCheckpoint=()=>{
  const state=store.state;
  npcVisuals.restoreTraffic(state.shopTraffic,currentVisitorSnapshots);
  if(import.meta.env.VITE_E2E==="1")
    (window as Window & {__shopTestHydratedTraffic?:unknown})
      .__shopTestHydratedTraffic=structuredClone(npcVisuals.snapshotTraffic(
        state.day,state.worldClock.tick));
  replacingCampaign=false;
  employeeVisuals.reset();
  if(!state.shopTraffic.initialized)syncTrafficCheckpoint();
};
// On first load, actual visitors and read-only shopping plans already exist.
restoreTrafficCheckpoint();
store.subscribe(()=>{
  if(!shopTickInProgress&&!replacingCampaign&&!trafficSyncing)
    syncTrafficCheckpoint();
});
setupSalesHud(store);
const quickbar=new Quickbar(store.state.devMode?["bread","healing-herb","iron-sword","spear","staff","leather-vest"]:loadQuickbar());
let inventoryView:ReturnType<typeof setupInventoryHud>|null=null;
// Preview owns no persistence listeners, including pagehide and autosave.
if(campaign.opening!=="preview")setupCampaignHud(store, campaign, () => {
  threshold.cancel();
  replacingCampaign=true;
  npcVisuals.reconcile([], []);
  npcVisuals.clearHqActingFacts();
  lastShoppingState=null;
  worldClockPacer.reset();
  dungeon.close();
  bedtime?.reset();
  ledger?.close();
  cashier?.close();
  forgeHud.close();
  employeeHud.close();
  beggarHud?.close();
  blueprint.close();
  debtBook.close();
  interactions.reset();
  camera.position.set(0, 1.7, -4.6);
  camera.rotation.setAll(0);
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
  trade.close();
  statusHud.textContent = "Campaign ready. Click to enter the shop.";
},restoreTrafficCheckpoint,ms=>runtimePerf.recordSave(ms),
  paused=>worldClockPacer.setPaused("main-menu",paused));

let observeTable:()=>boolean=()=>false;
let fishing:ReturnType<typeof setupFishingHud>|null=null;
let cashier:ReturnType<typeof setupCashierHud>|null=null;
beggarHud=setupBeggarHud(canvas,camera,store,npcVisuals,
  ()=>isShopActive(),message=>{statusHud.textContent=message;});
const merchantActions=createMerchantActions(scene,camera,()=>sfx.soundEnabled,()=>sfx.soundVolume,
  ()=>isShopActive(),()=>({fishing:fishing?.grip}));
const interactions = new InteractionSystem(scene, canvas, camera, shop, worldItems, (message) => {
  statusHud.textContent = message;
  inventoryView?.refreshSelection();
}, trade.toggleMarket, 3, openRoster, () => cashier?.open()??"Register unavailable.",
  () => isShopActive(), () => bedtime?.isNearBed()??false,
  () => beggarHud?.openNearest()??false,
  debtBook.open,store,(action,itemId)=>merchantActions.play(action,itemId),
  ()=>fishing?.open()??false,()=>observeTable(),()=>forgeHud.open(),quickbar);
inventoryView=setupInventoryHud(inventoryElement,store,quickbar,{
  trade,
  onSelection:index=>interactions.selectSlot(index),
  onBindingsChanged:()=>interactions.refreshQuickbarSelection(),
});

setupShopServiceBrief(scene,store,npcVisuals,()=>isShopActive(),itemId=>{
  if(!interactions.selectItem(itemId))inventoryView?.open(itemId);
},()=>sfx.play("forge-hammer"));
let nearMusicTable=false;
const ambientScene=()=>{
  nearMusicTable=tableMusicNear(camera.position,store.state.cellarTable,CELLAR_FLOOR_Y,nearMusicTable);
  return nearMusicTable?"dungeon" as const:"shop" as const;
};
fishing=setupFishingHud(canvas,camera,scene,store,sfx);
const cashierSfx=createCashierSfx(()=>sfx.soundEnabled,()=>sfx.soundVolume);
const arena = new CombatLabController(engine, canvas, camera, store, (active) => {
  soundtrack.setArenaMix(active);
  sfx.setArenaMix(active);
  if(!active)soundtrack.setScene(ambientScene());
},sfx,(boss,cue)=>soundtrack.setScene(boss?"boss":"combat",cue),
  seconds=>soundtrack.skipCombatIntro(seconds));
const dungeon = new DungeonViewer(engine, canvas, camera, store, (active) => {
  soundtrack.setScene(active ? "dungeon" : ambientScene());
}, (observingFight,bossFight,live)=>{
  soundtrack.setScene(observingFight
    ?bossFight?"boss":"combat":"dungeon",observingFight
      ?live?(bossFight?BOSS_INTRO_SECONDS:GROUP_COMBAT_INTRO_SECONDS):0
      :undefined,live);
}, seconds=>soundtrack.skipCombatIntro(seconds),sfx);
if(hqShopPreview&&import.meta.env.VITE_E2E==="1"){
  (window as Window & {__hqDungeonPreviewSnapshot?:()=>unknown}).__hqDungeonPreviewSnapshot=()=>dungeon.inspectHqPreview();
}
const observationTransition=new ObservationTransitionDirector(
  scene,camera,canvas,tableVisuals,dungeon,store,()=>isShopActive());
const liveDungeonHud=setupLiveDungeonHud(dungeon,store,worldClockPacer,
  ()=>!observationTransition.isTransitioning&&!document.querySelector("dialog[open]"),
  active=>{soundtrack.setGalvikMix(active);sfx.setGalvikMode(active);});
observeTable=()=>observationTransition.enter();
watchLiveHero=id=>dungeon.openLive(id);
// Exactly one global event layer, shared by the shop, LIVE floors and both
// combat stages. Its projections never schedule, settle or simulate events.
function jumpToWorldEcho(target:WorldFeedTarget):boolean{
  if(target.kind==="death-footage"){
    const tape=findCommittedDeathFootage(store.state,
      target.heroId,target.signalId);
    if(arena.isActive)arena.close();
    if(tape.kind==="active-combat")
      return dungeon.openLiveEncounter(tape.fightId);
    if(tape.kind==="party-boss-recording"){
      if(arena.isActive)arena.close();
      return dungeon.openRecordedPartyBoss(tape.eventId);
    }
    if(tape.kind==="expedition-recording")
      return dungeon.openDeathReplay(tape.eventId,target.heroId);
    // No saved combat or expedition footage, never invent a death scene.
    if(dungeon.isActive)dungeon.close();
    openRoster(target.heroId);
    return true;
  }
  if(target.kind==="hero-profile"){
    // World Feed opens the SAME worldwide expanded inspector, without
    // unloading an in-progress battle or rewinding the Dungeon camera.
    return heroCards.open(target.heroId);
  }
  if(target.kind==="roster"){
    if(arena.isActive)arena.close();
    if(dungeon.isActive)dungeon.close();
    openRoster(target.heroId);
    return true;
  }
  if(target.kind==="recorded-fight"){
    if(arena.isActive)arena.close();
    return dungeon.openRecordedCombat(target.eventId,
      target.featureId,target.siteCycle);
  }
  if(target.kind==="party-boss-recording"){
    if(arena.isActive)arena.close();
    return dungeon.openRecordedPartyBoss(target.eventId);
  }
  if(arena.isActive)arena.close();
  if(target.kind==="combat")return dungeon.openLiveEncounter(target.fightId);
  if(target.kind==="floor-site")
    return dungeon.openFloorSite(target.floor,target.x,target.z);
  if(target.kind==="hero")return watchLiveHero(target.heroId);
  return false;
}
const worldFeed=setupWorldEventFeed(store,jumpToWorldEcho,entries=>dungeon.showWorldRewards(entries));
setupExpeditionArchiveHud(canvas,camera,store,
  (eventId,seconds)=>dungeon.openReplayAt(eventId,seconds),
  eventId=>dungeon.openRecordedPartyBoss(eventId));
isShopActive=()=>!threshold.active&&!prologue?.active&&!arena.isActive&&!dungeon.isActive&&
  !observationTransition.isTransitioning&&
  !(bedtime?.isBlocking??false)&&!(fishing?.isActive??false);
const progressionHud=setupGalvikProgressHud(store,sfx,()=>!replacingCampaign&&isShopActive());
setupShopRewardFeedback(scene,camera,store,sfx,()=>!replacingCampaign&&!arena.isActive&&!dungeon.isActive&&
  !observationTransition.isTransitioning&&!(bedtime?.isBlocking??false));
store.subscribeCommitted((before,after,source)=>{
  if(source==="world"&&!replacingCampaign&&!(bedtime?.isBlocking??false))dungeon.showSupplementalRewards(before,after);
});
/** Shop floor uses the same worldwide Hero Card as LIVE Dungeon.
 * The visual pick is throttled and never enables Babylon NPC mesh picking,
 * so shelf checkout/collision decisions stay untouched. */
let nextShopHover=0;
const heroInspectHint=document.createElement("div");
heroInspectHint.id="hero-inspect-hint";
heroInspectHint.hidden=true;
heroInspectHint.setAttribute("aria-hidden","true");
document.body.append(heroInspectHint);
let nextShopInspectHint=0;
const shopHeroIdAt=(clientX:number,clientY:number)=>
  npcVisuals.heroAtScreen(clientX,clientY,canvas);
const centeredShopHeroId=()=>{
  const rect=canvas.getBoundingClientRect();
  return shopHeroIdAt(rect.left+rect.width/2,rect.top+rect.height/2);
};
npcVisuals.setStateSource(()=>store.state,centeredShopHeroId);
const canInspectShopHero=()=>isShopActive()&&
  !heroCards.isExpandedOpen&&
  !document.querySelector("dialog[open]")&&
  !document.body.classList.contains("blueprint-active");

canvas.addEventListener("pointermove",event=>{
  if(!canInspectShopHero()||document.pointerLockElement===canvas){
    heroCards.hideMini();return;
  }
  const now=performance.now();
  if(now<nextShopHover)return;
  nextShopHover=now+95;
  const id=shopHeroIdAt(event.clientX,event.clientY);
  if(id)heroCards.showMini(id,event.clientX,event.clientY);
  else heroCards.hideMini();
},{passive:true});
canvas.addEventListener("pointerleave",()=>heroCards.hideMini());
// Capture BEFORE the shop pointerdown handler, which otherwise may pick up
// goods and request pointer lock before a later 'click' ever fires.
canvas.addEventListener("pointerdown",event=>{
  if(!canInspectShopHero()||event.button!==0||!event.altKey||
     event.ctrlKey||event.metaKey)return;
  const id=document.pointerLockElement===canvas?centeredShopHeroId():
    shopHeroIdAt(event.clientX,event.clientY);
  if(!id)return;
  event.preventDefault();event.stopImmediatePropagation();
  heroCards.open(id);
},true);
// In pointer-locked FPS, F inspects an actual hero at the reticle.
// Otherwise the existing F urgent-restock shortcut still runs unmodified.
window.addEventListener("keydown",event=>{
  const key=event.key.toLowerCase();
  if((key==="y"||key==="n")&&!event.repeat&&!event.defaultPrevented&&
    !event.ctrlKey&&!event.altKey&&!event.metaKey&&canInspectShopHero()&&
    !(event.target instanceof HTMLElement&&event.target.closest("input,textarea,select,button,[contenteditable]"))){
    const id=centeredShopHeroId();
    if(id&&npcVisuals.resolveUsedGearOffer(id,key==="y")){
      event.preventDefault();event.stopImmediatePropagation();
      return;
    }
  }
  if(event.code!=="KeyF"||event.repeat||event.defaultPrevented||
     event.ctrlKey||event.altKey||event.metaKey||event.shiftKey||
     !canInspectShopHero()||
     (event.target instanceof HTMLElement&&event.target.closest(
       "input,textarea,select,button,[contenteditable]")))return;
  const id=centeredShopHeroId();
  if(!id)return;
  event.preventDefault();event.stopImmediatePropagation();
  heroCards.open(id);
},true);
ledger=setupMerchantLedger(()=>{
  camera.attachControl(canvas,true);
  statusHud.textContent="Morning has come. The shop is open.";
},target=>sleepEchoReplayTarget(store.state,target)!==null,target=>{
  const historical=sleepEchoReplayTarget(store.state,target);
  if(!historical)return false;
  let opened=false;
  try{
    opened=jumpToWorldEcho(historical);
    return opened;
  }finally{
    if(!opened&&dungeon.isActive)dungeon.close();
    if(!opened)camera.detachControl();
  }
},()=>sfx.soundEnabled,()=>sfx.soundVolume);
if(!campaign.opening&&ledger.resumePending(store.state))camera.detachControl();
// Foreground and sleep share the identical ordered physical step. No
// render-only or overnight trade/employee shortcut is allowed.
function advanceSharedPhysicalStep():void{
  profile("npc-step",()=>npcVisuals.advanceWorldTicks(1));
  syncTrafficCheckpointAfterStep();
  for(const exit of npcVisuals.drainCompletedExits())
    store.completePhysicalShopExit(exit.heroId,exit.outerGateZ);
  profile("employee-step",()=>store.advancePhysicalEmployees(cashier?.isOpen??false,beggarHud?.activeHeroId??null));
}
function advanceSharedWorldTicks(ticks:number):void{
  shopTickInProgress=true;
  try{
    advancePhysicalShopWorldTicks(ticks,
      ()=>store.state.worldClock.tick,
      ()=>profile("world-step",()=>store.advanceWorldTime(1)),
      advanceSharedPhysicalStep);
  }finally{shopTickInProgress=false;}
}
type SleepSession={
  before:typeof store.state;target:number;signal:AbortSignal;
  progress:(tick:number,start:number,target:number)=>void;
  resolve:()=>void;reject:(error:unknown)=>void;
};
let overnight:SleepSession|null=null;
if(import.meta.env.VITE_E2E==="1"){
  (window as Window&{__shopTestSleepEchoRecap?:()=>unknown})
    .__shopTestSleepEchoRecap=()=>structuredClone(worldFeed.lastSleep);
}
function finishSleep(session:SleepSession,error?:unknown):void{
  overnight=null;
  // Idempotent after a successful dawn capture; interrupted ticks are real.
  worldFeed.finishSleepCapture(store.state.worldClock.tick,false);
  worldFeed.resumeAfterSleep();
  npcVisuals.setWorldPaused(true);
  worldClockPacer.reset();
  ignoreNextClockFrame=true;
  lastResolutionFrame=0;
  soundtrack.setResting(false);
  sfx.setResting(false);
  // Flush only read-only projections, before the screen becomes visible.
  // Gameplay listeners and all committed physical ticks were never paused.
  board.setResting(false);
  dayClock.setResting(false);
  if(error!==undefined)session.reject(error);else session.resolve();
}
bedtime=setupBedtime(scene,canvas,camera,
  ()=>!arena.isActive&&!dungeon.isActive,
  (signal,progress)=>new Promise<void>((resolve,reject)=>{
    if(overnight)throw Error("A sleep session is already running.");
    const before=store.state;
    worldFeed.beginSleep(before.worldClock.tick);
    overnight={before,target:lastWorldTickOfDay(before.day),signal,progress,resolve,reject};
    worldClockPacer.reset();
    npcVisuals.setWorldPaused(false);
    npcVisuals.setWishBubblesVisible(false);
    soundtrack.setResting(true);
    sfx.setResting(true);
    board.setResting(true);
    dayClock.setResting(true);
    progress(before.worldClock.tick,before.worldClock.tick,overnight.target);
  }),
  ()=>!!ledger&&(ledger.isOpen||ledger.isSuspended));
cashier=setupCashierHud(canvas,camera,store,()=>npcVisuals.readyCheckoutHeroId(),isShopActive,
  (heroId,perfectTiming)=>{
    const before=store.state;
    const result=store.payReservedCart(heroId,perfectTiming);
    if(store.state!==before)merchantActions.play("checkout");
    return result;
  },message=>{statusHud.textContent=message;},cashierSfx.play,cashierSfx.pulse);

let prologueAction=prologue?createPrologueAction(scene,employeeVisuals.tettel,hqOwner):undefined;
if(prologue){
  worldClockPacer.setPaused("prologue",true);
  prologue.mount(scene,camera,canvas,threshold.door,forgeVisuals.flash,()=>{
    prologueAction?.dispose();prologueAction=undefined;employeeVisuals.reset();
    worldClockPacer.setPaused("prologue",false);
    ignoreNextClockFrame=true;
  });
}
let lastResolutionFrame=0;
engine.runRenderLoop(() => {
  if(prologue?.active){
    const lens=prologue.frame();
    if(lens){
      tableVisuals.updateLiveFloor(1,lens.position,prologue.seconds);
      if(prologue.sample.id!=="tettel")employeeVisuals.render(1);
      const castReady=prologueAction?.sample(prologue.seconds,prologue.sample,lens,tableVisuals.filmStage);
      scene.render(true,prologue.paused);
      prologue.afterRender(canvas,castReady);
    }
    return;
  }
  if(overnight){
    tableVisuals.suspendHq();
    const session=overnight;
    try{
      if(session.signal.aborted){finishSleep(session,new Error("Sleep interrupted."));return;}
      if(document.hidden)return; // foreground-only, no hidden-tab catch-up
      if(store.state.day!==session.before.day)throw Error("Day changed during sleep.");
      npcVisuals.setWorldPaused(false);
      advanceSleepSlice(()=>store.state.worldClock.tick,session.target,
        ()=>advanceSharedWorldTicks(1),()=>performance.now());
      session.progress(store.state.worldClock.tick,session.before.worldClock.tick,session.target);
      if(store.state.worldClock.tick===session.target){
        // No remaining daytime ticks for the legacy boundary to fast-forward.
        // Dawn itself is one committed tick, including physical motion.
        // No two-tick gap can restart a cashier's existing service timer.
        shopTickInProgress=true;
        let dawn:typeof store.state;
        try{
          profile("world-step",()=>dayClock.endDayFromBed());
          // Freeze accounting before new-day physical services. A cashier
          // can legitimately complete on this very first tick of day N+1.
          dawn=store.state;
          // Same boundary as the accounting ledger: dawn is included,
          // new-day physical services are not, even at the same tick.
          worldFeed.finishSleepCapture(dawn.worldClock.tick,true);
          // The ledger owns overnight milestones. First-tick services still get a shop notice.
          progressionHud.acknowledgeNight();
          advanceSharedPhysicalStep();
        }finally{shopTickInProgress=false;}
        ledger!.open(session.before,dawn,worldFeed.lastSleep);
        statusHud.textContent="Day closed. The merchant's ledger is open.";
        finishSleep(session);
      }
    }catch(error){finishSleep(session,error);}
    // No Babylon scene rendering, camera movement, table redraw or foreground
    // pacer while the black screen is active. The next frame yields naturally.
    return;
  }
  // One cinematic director advances BEFORE deciding which scene renders.
  // Both scenes continue to observe the single authoritative world clock.
  observationTransition.update(engine.getDeltaTime()/1000);
  const frameMs=ignoreNextClockFrame?0:engine.getDeltaTime();
  ignoreNextClockFrame=false;
  // Read-only crosshair affordance. Avoid costly pointer projections at 144Hz.
  const inspectNow=performance.now();
  if(inspectNow>=nextShopInspectHint){
    nextShopInspectHint=inspectNow+170;
    if(document.pointerLockElement===canvas&&canInspectShopHero()){
      const id=centeredShopHeroId();
      const hero=id?store.state.adventurers.find(h=>h.id===id):null;
      heroInspectHint.hidden=!hero;
      if(hero)heroInspectHint.textContent="F · INSPECT "+hero.name;
    }else heroInspectHint.hidden=true;
  }
  // Cashier is a live, non-modal HUD, not a paused alternate game scene.
  // LIVE spectator is a camera only: the saved world and physical shop
  // customers must continue on the one authoritative 50ms clock.
  const paused=document.hidden||!!ledger?.isSuspended||
    (!isShopActive()&&!threshold.active&&!(fishing?.isActive??false)&&
       !dungeon.isWatchingLive&&!observationTransition.isTransitioning)||
    !!document.querySelector("dialog[open]:not(#cashier-overlay)")||
    document.body.classList.contains("blueprint-active");
  liveDungeonHud.sync();
  npcVisuals.setWorldPaused(paused||worldClockPacer.isPaused);
  const worldStarted=performance.now();
  let stepped=0;
  worldClockPacer.step(frameMs,paused,ticks=>{
    stepped=ticks;
    advanceSharedWorldTicks(ticks);
  });
  const worldElapsed=performance.now()-worldStarted;
  npcVisuals.setWishBubblesVisible(!arena.isActive&&!dungeon.isActive);
  if(ledger?.isSuspended&&!arena.isActive&&!dungeon.isActive){
    ledger.resumeIfReady();
    camera.detachControl();
  }
  graveyardHud.update();
  const renderStarted=performance.now();
  const presentShop=(draw:()=>void)=>{
    const alpha=paused||worldClockPacer.isPaused?1:worldClockPacer.presentationAlpha;
    employeeVisuals.render(alpha);
    npcVisuals.advanceHqDialoguePresentation(engine.getDeltaTime()/1000);
    npcVisuals.renderInterpolated(alpha,draw);
  };
  threshold.update(frameMs/1000);
  if(threshold.active){
    tableVisuals.suspendHq();
    if(threshold.showsShop)presentShop(()=>{
      scene.animate();
      threshold.render(frameMs/1000);
      // The crossing already consumed input and animation for this frame.
      if(!threshold.active)scene.render(false,true);
    });
    else threshold.render(frameMs/1000);
  } else if (dungeon.isActive) {
    tableVisuals.suspendHq();
    dungeon.update(engine.getDeltaTime() / 1000,worldClockPacer.presentationAlpha);
    liveDungeonHud.sync();
    dungeon.currentScene?.render();
  } else if (arena.isActive) {
    tableVisuals.suspendHq();
    arena.update(engine.getDeltaTime() / 1000);
    arena.currentScene?.render();
  } else {
    // The tabletop contains an actual 3D diorama inside THIS shop Scene.
    // It reads the selected LIVE floor, never running a second world engine.
    progressionHud.present();
    buybackChest.update(engine.getDeltaTime()/1000);
    tableVisuals.updateLiveFloor(dungeon.selectedLiveFloor,camera.position);
    presentShop(()=>profile("scene-render",()=>scene.render()));
  }
  // Use the frame just presented, including landing and lethal contact.
  // Table proximity is an audio-only projection. Viewer and arena cues
  // retain priority; entering or leaving the table does not touch world time.
  soundtrack.setVisionGain(threshold.visionGain);
  if(!arena.isActive&&!dungeon.isActive)
    soundtrack.setScene(threshold.visionMusic??(threshold.cartMusic?"cart":threshold.marketMusic?"market":observationTransition.isTransitioning?"dungeon":ambientScene()));
  const now=performance.now();
  const gapMs=lastResolutionFrame?now-lastResolutionFrame:0;
  lastResolutionFrame=now;
  renderQuality.observe({now,gapMs,worldCpuMs:worldElapsed,
    renderCpuMs:now-renderStarted,active:!paused&&!dungeon.isActive&&
      !arena.isActive&&!document.hidden});
  runtimePerf.recordFrame({now,worldMs:worldElapsed,
    renderMs:now-renderStarted,ticks:stepped});
});
window.addEventListener("resize", () => engine.resize());
}

// Developer-only-by-explicit-URL presentation route, before campaign startup.
if(import.meta.env.VITE_HQ_SHOP_PREVIEW==="1"&&new URLSearchParams(location.search).has("appearance-lab")){
  void import("./game/hqHeroAppearanceLab.ts").then(module=>module.startHqHeroAppearanceLab(import.meta.env.BASE_URL));
}else void startGame();
