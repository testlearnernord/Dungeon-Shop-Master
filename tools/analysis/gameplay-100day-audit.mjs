// Diagnostic runner only. Never called by gameplay or the normal PR CI.
// Executes the real GameStore/clock/combat engine with explicit scripted
// merchant actions. Physical NPC walking is NOT emulated in Node.
import { renameSync, writeFileSync } from "node:fs";
import {createHash} from "node:crypto";
import {galvikUnlockBlock} from "../../src/game/galvikProgression.ts";
import { GameStore } from "../../src/game/gameStore.ts";
import { createGameState } from "../../src/game/gameState.ts";
import { forecastShoppingIntents } from "../../src/game/shopperIntents.ts";
import { quoteBeggingRequest } from "../../src/game/shopCredit.ts";
import { ITEMS,ECONOMY,unclaimedStock } from "../../src/game/economy.ts";
import {wantsChestBuyback} from "../../src/game/dungeonBuyback.ts";
import {BUYBACK_DOCK} from "../../src/game/buybackChestPlacement.ts";
import {FORGE_OUTPUTS,FORGE_RECIPES,isForgeOutput} from "../../src/game/cellarForge.ts";
import {createCampaignTelemetry,createCombatExposureTelemetry,createBossExposureTelemetry} from "./campaign-progression-telemetry.mjs";
import {equipmentEffects} from "../../src/game/gearCatalog.ts";
import {gearEconomySnapshot,merchantStock,newBuybackMetrics,recordAuditBuyback,purchaseUsedGearForAudit,USED_GEAR_CASH_RESERVE} from "./campaign-economy-telemetry.mjs";
import {heroProgression} from "../../src/game/heroProgression.ts";
import {createProgressionLoopTelemetry} from "./progression-loop-telemetry.mjs";

// Opt-in dynamic import keeps the copied historical baseline runner usable.
const createPulse=process.env.AUDIT_PULSE==="1"?(await import("./campaign-pulse.mjs")).initializePulse():null;
const trialPolicy=process.env.AUDIT_COMMISSION_TRIAL==="1"?await import("./commission-trial.mjs"):null;
const observeDemand=trialPolicy||process.env.AUDIT_COMMISSION_DEMAND==="1"
  ?(await import("./commission-demand.mjs")).observeDemand:null;
const createUtilityShadow=process.env.AUDIT_UTILITY_SHADOW==="1"
  ?(await import("./hero-utility-shadow.mjs")).createHeroUtilityShadow:null;

// Opt-in: audit an actual, deterministic Galvik intervention against the same
// storefront policy, not a simulated item or a global visibility override.
const galleryTreatment=process.env.AUDIT_GALLERY_TREATMENTS
  ? await import("./gallery-preparation-audit.mjs"):null;
const treatments=process.env.AUDIT_GALLERY_TREATMENTS?.split(",")??["passive"];
if(treatments.some(t=>t!=="passive"&&t!=="kindle-shortcut"))throw Error("Unknown gallery treatment");

const DAYS = Number(process.env.AUDIT_DAYS ?? 100);
const SEED = Number(process.env.AUDIT_SEED ?? 7351);
const MODES = (process.env.AUDIT_MODES ?? "absent,consumables,equipment,full").split(",");
if (!Number.isSafeInteger(DAYS) || DAYS < 1 || DAYS > 200) throw Error("AUDIT_DAYS 1..200");
const itemById = new Map(ITEMS.map(x=>[x.id,x]));
const catalog = ["bread","healing-herb","iron-sword","leather-vest"];
const placements = [
  {id:"shelf-1",x:-7,z:0,rotation:0},
  {id:"shelf-2",x:7,z:0,rotation:2},
];
const targets = {bread:3,"healing-herb":3,"iron-sword":2,"leather-vest":2,spear:2,staff:2,
  ...Object.fromEntries(FORGE_OUTPUTS.map(id=>[id,1]))};
const slotIds = {bread:"shelf-1-slot-1","healing-herb":"shelf-1-slot-2",
  "iron-sword":"shelf-1-slot-3","leather-vest":"shelf-1-slot-4",
  spear:"shelf-2-slot-1",staff:"shelf-2-slot-2",
  ...Object.fromEntries(FORGE_OUTPUTS.map((id,i)=>[id,"shelf-3-slot-"+(i+1)]))};
const forges=mode=>mode==="forge"||mode==="forge-credit"||mode==="forge-used";
const buysUsedGear=mode=>mode==="forge-used";
const grantsCredit=mode=>mode==="forge-credit";
const buysSalvage=mode=>mode==="buyback"||forges(mode);
const eligibleSkus = mode => forges(mode) ? [...catalog,"spear","staff",...FORGE_OUTPUTS] :
  mode==="tier1"||mode==="buyback" ? [...catalog,"spear","staff"] :
  mode==="full" ? catalog :
  mode==="consumables" ? catalog.slice(0,2) :
  mode==="equipment" ? catalog.slice(2) : [];
const counts = values => Object.fromEntries([...new Set(values)].sort().map(v=>[v,values.filter(x=>x===v).length]));
const add = (object,key,value) => object[key]=(object[key]??0)+value;
const sum = (arr,fn) => arr.reduce((t,v)=>t+fn(v),0);
function snap(s,dayCompleted) {
  const living=s.adventurers.filter(h=>h.status!=="dead");
  const dead=s.adventurers.filter(h=>h.status==="dead");
  const originalLiving=living.filter(h=>Number(h.id.split("-")[1])<=10);
  const goldLiving=sum(living,h=>h.gold),goldDead=sum(dead,h=>h.gold);
  return {
    dayCompleted, populationTotal:s.adventurers.length, living:living.length,
    dead:dead.length, originalLiving:originalLiving.length,
    peakLevel:Math.max(...s.adventurers.map(h=>h.level)),
    peakLivingLevel:Math.max(0,...living.map(h=>h.level)),
    peakXp:Math.max(...s.adventurers.map(h=>h.xp)),
    meanLivingLevel:living.length?+(sum(living,h=>h.level)/living.length).toFixed(2):0,
    activeFloors:counts(living.map(h=>String(h.floor))),
    statuses:counts(living.map(h=>h.status)),
    shopGold:s.shopEconomy.balance, heroGoldLiving:goldLiving,
    heroGoldDead:goldDead,totalRecordedGold:s.shopEconomy.balance+goldLiving+goldDead,
    spendableGold:s.shopEconomy.balance+goldLiving,
    weapons:living.filter(h=>h.equipment.weapon).length,
    armor:living.filter(h=>h.equipment.armor).length,
    hasHealing:living.filter(h=>h.inventory.healing>0).length,
    hasBread:living.filter(h=>h.inventory.bread>0).length,
    zeroGold:living.filter(h=>h.gold===0).length,
    physicalFinds:sum(living,h=>sum(Object.values(h.inventory.finds??{}),v=>v??0)),
    heroesWithTwoPhysicalFinds:living.filter(h=>
      sum(Object.values(h.inventory.finds??{}),v=>v??0)>=2).length,
    heroPlans:counts(s.liveDungeon.plans.map(p=>p.action)),
    worldSiteCycles:sum(s.dungeonWorlds,w=>w.world.siteCycles?.length??0),
    floorsCleared:s.dungeonFloors.filter(f=>f.cleared).map(f=>f.floor),
    activeCombats:s.liveDungeon.combats.length+(s.liveDungeon.partyBossCombat?1:0),
    events:s.events.length,
    unrecoveredFinds:sum(living,h=>sum(Object.values(h.inventory.finds??{}),v=>v??0)),
  };
}
function setup(mode,diagnostic) {
  const store=new GameStore(createGameState(SEED),diagnostic);
  if(mode!=="absent")for(const draft of placements){
    const response=store.placeFurniture(draft);
    if(response!=="Shelf placement saved.")throw Error("Shelf setup rejected: "+response);
  }
  // Identical extra physical shelf in both salvage treatments. Use the real
  // placement validator; never invent inaccessible stock or extra bag space.
  if(buysSalvage(mode)){
    const third=[{x:-7,z:-4},{x:7,z:-4},{x:-7,z:4},{x:7,z:4}]
      .map(p=>({id:"shelf-3",...p,rotation:p.x<0?0:2}))
      .find(p=>store.previewFurniturePlacement(p)===null);
    if(!third||store.placeFurniture(third)!=="Shelf placement saved.")
      throw Error("No valid third shelf for the matched salvage comparison");
  }
  store.enableLiveDungeon();
  return store;
}
function restock(store,mode,metrics){
  for(const itemId of eligibleSkus(mode)){
    const slotId=slotIds[itemId];
    for(let i=0;i<3;i++){
      const slot=store.state.shopEconomy.slots.find(s=>s.id===slotId);
      if(!slot || slot.quantity>=targets[itemId])break;
      const availableUnits=()=>metrics.commissionTrial?unclaimedStock(store.state,itemId).freeBag:
        store.state.shopEconomy.bag[itemId];
      let available=availableUnits();
      if(!available&&isForgeOutput(itemId)){
        if(galvikUnlockBlock(store.state,"forge"))break;
        const reserve=store.state.shopEconomy.materialStorage;
        const recipe=FORGE_RECIPES[itemId];
        const used=Object.values(store.state.shopEconomy.bag).reduce((n,q)=>n+q,0);
        if(used>=ECONOMY.bagCapacity||Object.entries(recipe).some(([id,n])=>reserve[id]<n))break;
        const before=store.state;
        const msg=store.craftAtForge(itemId);
        if(store.state===before)throw Error("Real forge rejected available recipe: "+msg);
        add(metrics.craftedUnits,itemId,1);
        metrics.merchantMilestones.firstCraft??={tick:store.state.worldClock.tick,itemId};
        for(const [id,n] of Object.entries(recipe))if(n)add(metrics.materialsConsumed,id,n);
        available=availableUnits();
      }
      if(!available){
        if(isForgeOutput(itemId))break; // Never buy T2 from the supplier.
        const before=store.state.shopEconomy.balance;
        const msg=store.purchase(itemId,Math.min(2,targets[itemId]-slot.quantity),
          metrics.nextRequestId++);
        if(store.state.shopEconomy.balance===before){
          // A single unit may still fit the remaining merchant budget.
          const one=store.purchase(itemId,1,metrics.nextRequestId++);
          if(store.state.shopEconomy.balance===before)break;
        }
        const diff=before-store.state.shopEconomy.balance;
        metrics.wholesaleSpent+=diff;
        add(metrics.wholesaleUnits,itemId,diff/itemById.get(itemId).wholesaleCost);
        available=availableUnits();
      }
      if(!available)break;
      const before=store.state.shopEconomy.bag[itemId];
      const msg=store.transfer(slotId,itemId,"stock",
        Math.min(available,targets[itemId]-slot.quantity));
      if(store.state.shopEconomy.bag[itemId]===before)
        throw Error("Shelf stock rejected: "+itemId+" "+msg);
    }
  }
}
// Idealized arrival at the real chest dock, using production acceptance,
// prices and treasury. No retired per-item purchase API or artificial caps.
// These results do not measure browser pathfinding or human timing.
function purchaseSalvage(store,metrics){
  for(const hero of store.state.adventurers){
    if(!wantsChestBuyback(store.state,hero.id))continue;
    const before=store.state;
    if(!store.buybackAtChest(hero.id,BUYBACK_DOCK))continue;
    recordAuditBuyback(metrics,before,store.state);
  }
}
function actShop(store,mode,metrics){
  // All shop service and door completion below are externally scripted
  // idealized player/NPC actions. They use actual game mutations, not direct
  // balance/HP/stat edits, but do not model a human's movement or timing.
  if(buysSalvage(mode))purchaseSalvage(store,metrics);
  if(buysUsedGear(mode))purchaseUsedGearForAudit(store,metrics,targets,eligibleSkus(mode));
  const trial=metrics.commissionTrial;
  if(trial&&trialPolicy.collectOrder(store,trial)){
    metrics.servedCustomers++;
    metrics.gateExits++;
  }
  if(trial?.paid!==undefined&&!trial.exploration){
    const buyer=store.state.adventurers.find(h=>h.id===trial.heroId);
    if(buyer?.status==="exploring"&&typeof buyer.floor==="number")
      trial.exploration={tick:store.state.worldClock.tick,floor:buyer.floor,equipment:buyer.equipment};
  }
  if(mode!=="absent")restock(store,mode,metrics);
  const people=store.state.adventurers.filter(h=>h.status==="at-shop");
  for(const hero of people){
    const forecast=forecastShoppingIntents(store.state).get(hero.id);
    if(!forecast)continue;
    if(metrics.commissionDemand&&!forecast.minimum)
      observeDemand(metrics.commissionDemand,store.state,hero,forecast);
    if(mode!=="absent" && forecast.items.length){
      let successes=0;
      for(const line of forecast.items){
        const before=store.state.shopCarts.find(c=>c.heroId===hero.id)?.lines.length??0;
        store.pickUpShopItem(hero.id,line.slotId);
        const after=store.state.shopCarts.find(c=>c.heroId===hero.id)?.lines.length??0;
        if(after>before)successes++;
      }
      if(successes){
        const before=store.state.shopEconomy.balance;
        const eventStart=store.state.events.length;
        const msg=store.payReservedCart(hero.id,false);
        if(store.state.shopEconomy.balance>before) {
          metrics.servedCustomers++;
          const forgedSale=store.state.events.slice(eventStart).find(e=>e.type==="sale"&&isForgeOutput(e.itemId));
          if(forgedSale)metrics.merchantMilestones.firstPaidForgedSale??={
            tick:forgedSale.worldTick??store.state.worldClock.tick,
            buyerId:hero.id,itemId:forgedSale.itemId,receiptId:forgedSale.id,revenue:forgedSale.revenue};
          if(store.completePhysicalShopExit(hero.id,13)){
            metrics.gateExits++;
            const first=metrics.merchantMilestones.firstPaidForgedSale;
            if(first?.buyerId===hero.id)metrics.merchantMilestones.firstForgedBuyerExit??={
              tick:store.state.worldClock.tick,buyerId:hero.id};
          }
          continue;
        }
        add(metrics.failedCheckout,msg,1);
        store.returnShopCart(hero.id);
      }
    }
    if(forecast.reason==="cannot-afford"&&forecast.wantedItemId){
      // Resolve each petition once, immediately, in both scripted treatments.
      // This measures potential demand, NOT physical waiting or employee speed.
      const quote=quoteBeggingRequest(store.state,hero.id);
      if(quote){
        metrics.begging.requests++;
        add(metrics.begging.byItem,quote.itemId,1);
        if(quote.available){
          metrics.begging.available++;
          add(metrics.begging.availableByItem,quote.itemId,1);
          metrics.begging.availableStickerGold+=quote.price;
          if(grantsCredit(mode)){
            const before=store.state;
            const message=store.issueShopCredit(hero.id);
            if(store.state===before)throw Error("Eligible audit credit rejected: "+message);
            metrics.begging.granted++;
            continue;
          }
        }else metrics.begging.outOfStock++;
      }else metrics.begging.rejectedQuote++;
    }
    if(forecast.reason==="unavailable"&&forecast.wantedItemId){
      // Real authoritative 60-second request expiry, not a fake free sale.
      store.startShopRequest(hero.id,forecast.wantedItemId,"unavailable");
      if(metrics.commissionDemand&&forecast.minimum)
        observeDemand(metrics.commissionDemand,store.state,hero,forecast);
      if(trial&&forecast.minimum){
        const output=trialPolicy.tryOrder(store,hero.id,trial);
        if(output){
          metrics.merchantMilestones.firstCraft??={tick:trial.ordered,itemId:output};
          add(metrics.craftedUnits,output,1);
          for(const [id,n] of Object.entries(FORGE_RECIPES[output]))if(n)add(metrics.materialsConsumed,id,n);
        }
      }
    }else {
      store.walkOutWithoutPurchase(hero.id,forecast.reason);
      // Count actual committed shop-walkout events in the day ledger.
    }
  }
  // Model the observed exit at the real door through its original API.
  // This explicitly replaces the unavailable Babylon pedestrian simulator.
  for(const hero of store.state.adventurers.filter(h=>h.status==="departing")){
    if(store.completePhysicalShopExit(hero.id,13))metrics.gateExits++;
  }
}
function summarizeEvents(metrics,added,knownDead){
  const bossEntryTicks=new Set();
  for(const e of added){
    if(e.type==="dungeon-live"&&
       e.message?.includes(" entered Floor 10 together to challenge the Cave Troll."))
      bossEntryTicks.add(e.day+":"+e.worldTick);
    add(metrics.eventTypes,e.type,1);
    if(e.type==="sale"){
      add(metrics.salesUnits,e.itemId??"unknown",e.quantity??0);
      add(metrics.salesRevenue,e.itemId??"unknown",e.revenue??0);
    }
    if(e.type==="healed")add(metrics.healingUsed,e.itemId??"unknown",e.quantity??0);
    if(e.type==="debt-repayment")metrics.debtRepaidGold+=e.repaidGold??0;
    if(e.type==="shop-credit"){
      add(metrics.credits,e.itemId??"unknown",e.debtGold??0);
      add(metrics.creditUnits,e.itemId??"unknown",e.quantity??0);
    }
    if(e.type==="dungeon-live"&&e.dungeonReplay){
      const replay=e.dungeonReplay;
      for(const step of replay.steps??[])add(metrics.replayStepActions,step.action,1);
      for(const encounter of replay.encounters??[])add(metrics.encounterOutcomes,
        encounter.combat?.outcome??"unknown",1);
    }
  }
  metrics.bossAttempts+=bossEntryTicks.size;
}
function classifyDeaths(metrics,previous,state,added) {
  const old=new Map(previous.map(h=>[h.id,h]));
  for(const hero of state.adventurers){
    if(hero.status!=="dead"||old.get(hero.id)?.status==="dead")continue;
    const relevant=added.filter(e=>e.adventurerId===hero.id);
    // Only current committed replay/event contracts can explain a death.
    // Floor 10 is the unique real party boss; retired Solo-F6 events and
    // dedicated F7 replay payloads must never classify modern campaigns.
    const replay=relevant.find(e=>e.dungeonReplay&&
      (e.dungeonReplay.steps?.some(st=>st.action==="death")||
       e.dungeonReplay.encounters?.length));
    const steps=replay?.dungeonReplay?.steps??[];
    const encounters=replay?.dungeonReplay?.encounters??[];
    const origin=old.get(hero.id);
    const cause=origin?.floor===10||hero.floor===10?"boss":
      encounters.length?"combat":
      steps.some(step=>step.action==="trap")?"trap":"unclassified";
    add(metrics.deathCauses,cause,1);
    add(metrics.deathFloors,String(hero.floor),1);
    const equipment=equipmentEffects(hero.role,hero.equipment);
    metrics.deathRecords.push({day:state.day,id:hero.id,level:hero.level,
      floor:hero.floor,cause,weapon:!!equipment.weapon,armor:!!equipment.vest,
      role:hero.role,startingHero:metrics.startingIds.has(hero.id)});
  }
}
function run(mode,treatment){
  const telemetry=createCampaignTelemetry(SEED);
  const combatExposure=createCombatExposureTelemetry();
  const bossExposure=createBossExposureTelemetry();
  // Movement observations use the same fixed cadence on both revisions.
  // Leave the long-run audit's original 200-tick sampling untouched.
  const loop=process.env.AUDIT_PROGRESSION_LOOP==="1"?createProgressionLoopTelemetry():null;
  const shadow=createUtilityShadow?.();
  const stateDigest=process.env.AUDIT_STATE_DIGEST==="1"?createHash("sha256"):null;
  const store=setup(mode,entry=>{
    if(entry.stage!=="movement")telemetry.observe(entry);
  });
  const galleryIntervention=galleryTreatment?.applyGalleryTreatment(store,treatment);
  telemetry.sample(store.state);loop?.sample(store.state);shadow?.sample(store.state);
  const digest=()=>{if(stateDigest)stateDigest.update(JSON.stringify(store.state)).update("\n");};
  digest();
  const pulse=createPulse?.(store.state,mode,treatment,SEED);
  const initial=snap(store.state,0);
  const metrics={
    mode,seed:SEED,daysRequested:DAYS,
    ...(trialPolicy&&forges(mode)?{commissionTrial:{missingMaterials:0}}:{}),
    ...(observeDemand?{commissionDemand:{}}:{}),
    ...(galleryIntervention?{galleryIntervention}:{}),
    model:"real GameStore, scripted storefront and autonomous boss readiness",
    stockPolicy:eligibleSkus(mode),
    usedGearPolicy:buysUsedGear(mode)?{mode:"explicit-idealized-shortage-only",cashReserve:USED_GEAR_CASH_RESERVE}:"decline-all",
    gearEconomyInitial:gearEconomySnapshot(store.state),gearEconomyDaily:[],
    gearEconomyInterpretation:"End-of-day ownership and potential upgrade eligibility. Gross affordability excludes competing needs/carts; not predicted purchases. No source attribution for fungible gear after stocking. Actual accepted used receipts and crafted/wholesale units are separate flows.",
    starting:initial, startingIds:new Set(store.state.adventurers.map(h=>h.id)),
    milestones:[initial], eventTypes:{}, salesUnits:{},
    salesRevenue:{},healingUsed:{},credits:{},creditUnits:{},debtRepaidGold:0,replayStepActions:{},
    begging:{policy:grantsCredit(mode)?"approve-available":"decline-all",requests:0,
      available:0,outOfStock:0,rejectedQuote:0,granted:0,byItem:{},availableByItem:{},availableStickerGold:0},
    encounterOutcomes:{}, deathCauses:{},deathFloors:{},deathRecords:[],
    wholesaleUnits:{},wholesaleSpent:0,influxGold:0,
    ...newBuybackMetrics(),materialsConsumed:{},craftedUnits:{},
    merchantMilestones:{firstCraft:null,firstPaidForgedSale:null,firstForgedBuyerExit:null,firstForgedBuyerExploration:null},
    lateEventTypes:{}, xpGrowthDays:[], servedCustomers:0,
    activitySamples:{living:0,offDuty:0,exploring:0,count:0},
    shortExpeditions:{completed:0,within600Ticks:0,withoutRecordedRewardOrFight:0},
    unservedCustomers:0,gateExits:0,
    bossAttempts:0,failedCheckout:{},nextRequestId:1,
  };
  const renewed=new Map();
  for(let completed=1;completed<=DAYS;completed++){
    const before=store.state.adventurers;
    const firstEvent=store.state.events.length;
    const startDay=store.state.day;
    for(let step=0;step<144;step++){
      actShop(store,mode,metrics);
      if(loop){
        for(let sample=0;sample<4;sample++){
          store.advanceWorldTime(50);loop.sample(store.state);
          if(step===0&&sample===0&&completed===Number(process.env.AUDIT_SURVEY_SNAPSHOT_DAY))
            writeFileSync(`survey-${SEED}-${encodeURIComponent(mode)}-${treatment}-day${completed}.json`,JSON.stringify(store.state));
        }
      }else store.advanceWorldTime(200);
      const first=metrics.merchantMilestones.firstPaidForgedSale;
      if(first&&!metrics.merchantMilestones.firstForgedBuyerExploration){
        const hero=store.state.adventurers.find(h=>h.id===first.buyerId);
        if(hero?.status==="exploring"&&typeof hero.floor==="number")
          metrics.merchantMilestones.firstForgedBuyerExploration={
            tick:store.state.worldClock.tick,buyerId:hero.id,floor:hero.floor,weapon:hero.equipment.weapon,armor:hero.equipment.armor};
      }
      telemetry.sample(store.state);shadow?.sample(store.state);digest();
      pulse?.sample(store.state);
      const active=store.state.adventurers.filter(h=>h.status!=="dead");
      metrics.activitySamples.living+=active.length;
      metrics.activitySamples.offDuty+=active.filter(h=>h.status==="off-duty").length;
      metrics.activitySamples.exploring+=active.filter(h=>h.status==="exploring").length;
      metrics.activitySamples.count++;
    }
    actShop(store,mode,metrics);
    telemetry.finishDay(store.state);
    store.endDay();
    telemetry.sample(store.state);loop?.sample(store.state);shadow?.sample(store.state);digest();
    if(store.state.day!==startDay+1)throw Error("World day did not advance");
    const added=store.state.events.slice(firstEvent);
    summarizeEvents(metrics,added);
    for(const event of added){
      const id=event.adventurerId;
      if(!id)continue;
      if(event.type==="dungeon-live"&&event.message.includes("began a new expedition")&&
        event.worldTick!==undefined)
        renewed.set(id,{tick:event.worldTick,activity:false});
      const previous=renewed.get(id);
      if(!previous)continue;
      if(event.type==="dungeon-live"&&
        (event.dungeonHighlight==="treasure"||event.dungeonReplay?.encounters?.length))
        previous.activity=true;
      if(event.type==="shop-arrival"&&event.worldTick!==undefined){
        metrics.shortExpeditions.completed++;
        if(event.worldTick-previous.tick<=600){
          metrics.shortExpeditions.within600Ticks++;
          if(!previous.activity)metrics.shortExpeditions.withoutRecordedRewardOrFight++;
        }
        renewed.delete(id);
      }
      if(event.type==="hero-death-signal")renewed.delete(id);
    }
    combatExposure.observe(added);
    bossExposure.observe(added);
    if(completed>20)for(const e of added)add(metrics.lateEventTypes,e.type,1);
    for(const e of added.filter(e=>e.type==="influx")){
      const newcomer=store.state.adventurers.find(h=>h.id===e.adventurerId);
      if(newcomer)metrics.influxGold+=newcomer.gold;
    }
    if(sum(before,h=>h.xp)!==sum(store.state.adventurers,h=>h.xp))
      metrics.xpGrowthDays.push(completed);
    classifyDeaths(metrics,before,store.state,added);
    const result=snap(store.state,completed);
    pulse?.finish(store.state,result,metrics,telemetry.deepestFloor());
    metrics.gearEconomyDaily.push(gearEconomySnapshot(store.state));
    if([1,5,10,20,25,50,75,80,100,150,200].includes(completed)||
       completed===DAYS)metrics.milestones.push(result);
    if(completed%10===0||completed===DAYS)
      console.log("AUDIT_PROGRESS "+JSON.stringify({
        mode,treatment,completed,living:result.living,dead:result.dead,
        shopGold:result.shopGold,heroesGold:result.heroGoldLiving,
        peakLevel:result.peakLevel,events:result.events,
        deepestFloor:telemetry.deepestFloor()
      }));
  }
  const reportPhase=phase=>console.log("AUDIT_REPORT_PHASE "+JSON.stringify({mode,treatment,phase}));
  reportPhase("final-snapshot");
  const final=snap(store.state,DAYS);
  metrics.final=final;
  metrics.gearEconomyFinal=gearEconomySnapshot(store.state);
  metrics.activitySamples.offDutyShare=metrics.activitySamples.offDuty/Math.max(1,metrics.activitySamples.living);
  metrics.activitySamples.exploringShare=metrics.activitySamples.exploring/Math.max(1,metrics.activitySamples.living);
  // Final cohort turnover and death equipment are not exposure-adjusted
  // hazard estimates. Keep them explicit instead of treating a full
  // replacement roster as proof of successful survival.
  const deaths=metrics.deathRecords;
  metrics.survival={
    entrants:final.populationTotal,dead:final.dead,
    deadShare:final.populationTotal?final.dead/final.populationTotal:0,
    initialEntrants:metrics.startingIds.size,initialSurvivors:final.originalLiving,
    initialSurvivalShare:metrics.startingIds.size?final.originalLiving/metrics.startingIds.size:0,
    recordedDeaths:deaths.length,
    unarmedDeaths:deaths.filter(d=>!d.weapon).length,
    fullyEquippedDeaths:deaths.filter(d=>d.weapon&&d.armor).length,
    earlyDeaths:deaths.filter(d=>d.level<=3).length,
    upperFloorDeaths:deaths.filter(d=>typeof d.floor==="number"&&d.floor<=3).length,
  };
  metrics.roleSurvival=Object.fromEntries(["tank","DPS","healer"].map(role=>{
    const entrants=store.state.adventurers.filter(h=>h.role===role);
    const living=entrants.filter(h=>h.status!=="dead");
    return [role,{entrants:entrants.length,living:living.length,
      dead:entrants.length-living.length,deadShare:entrants.length?(entrants.length-living.length)/entrants.length:0,
      veterans:living.filter(h=>h.level>=5).length,
      peakLivingLevel:Math.max(0,...living.map(h=>h.level)),
      deepestLiving:Math.max(0,...living.map(h=>typeof h.floor==="number"?h.floor:h.lastDungeonFloor??0))}];
  }));
  delete metrics.startingIds;
  reportPhase("progression");
  metrics.progression=telemetry.report();
  if(loop)metrics.progressionLoop=loop.report();
  if(shadow)metrics.utilityShadow=shadow.report();
  if(stateDigest)metrics.stateDigest=stateDigest.digest("hex");
  reportPhase("combat-exposure");
  const {byContext,bySoloRisk,...exposureSummary}=combatExposure.report();
  metrics.combatExposure={...exposureSummary,byContext,bySoloRisk};
  reportPhase("boss-exposure");
  metrics.bossExposure=bossExposure.report();
  metrics.newHeroes=sum(store.state.events,e=>e.type==="influx"?1:0);
  // Request expiries are committed asynchronously by the LIVE clock, not
  // necessarily by a direct shopper action in actShop().
  metrics.unservedCustomers=metrics.eventTypes["shop-walkout"]??0;
  metrics.bossVictory=final.floorsCleared.includes(10);
  metrics.paidUnits=sum(Object.values(metrics.salesUnits),x=>x);
  metrics.paidGold=sum(Object.values(metrics.salesRevenue),x=>x);
  metrics.debtOutstanding=sum(store.state.shopDebts,d=>d.outstandingGold);
  if(sum(Object.values(metrics.credits),n=>n)-metrics.debtRepaidGold!==metrics.debtOutstanding)
    throw Error("Debt principal ledger imbalance");
  metrics.begging.resolvedVisits=metrics.servedCustomers+metrics.unservedCustomers+metrics.begging.granted;
  metrics.begging.shareOfResolvedVisits=metrics.begging.requests/Math.max(1,metrics.begging.resolvedVisits);
  if(metrics.begging.available+metrics.begging.outOfStock!==metrics.begging.requests||
     sum(Object.values(metrics.creditUnits),n=>n)!==metrics.begging.granted)
    throw Error("Credit demand ledger imbalance");
  metrics.estimatedDungeonGoldCreated=final.totalRecordedGold-
    initial.totalRecordedGold+metrics.wholesaleSpent-metrics.influxGold;
  metrics.lastXpGrowthDay=metrics.xpGrowthDays.at(-1)??null;
  metrics.remainingGoods={bag:store.state.shopEconomy.bag,
    materialReserve:store.state.shopEconomy.materialStorage,
    shelves:store.state.shopEconomy.slots.map(s=>({itemId:s.itemId,quantity:s.quantity}))};
  metrics.topSurvivors=store.state.adventurers.filter(h=>h.status!=="dead")
    .sort((a,b)=>b.xp-a.xp).slice(0,12).map(h=>({
      id:h.id,level:h.level,xp:h.xp,physicalFinds:
        sum(Object.values(h.inventory.finds??{}),v=>v??0),role:h.role,
      hp:h.health,maxHp:heroProgression(h).maxHealth,gold:h.gold,
      weapon:h.equipment.weapon,armor:h.equipment.armor,status:h.status,
      floor:h.floor
    }));
  reportPhase("conservation");
  // Conservation checks are independent of the report and use genuine
  // final store state. Starting reserve is zero. No external material source.
  for(const id of ["iron-ore","coal","ghoul-leather"]){
    if((metrics.materialsBought[id]??0)-(metrics.materialsConsumed[id]??0)!==
       store.state.shopEconomy.materialStorage[id])throw Error("Material ledger imbalance: "+id);
  }
  for(const id of FORGE_OUTPUTS){
    const acquired=(metrics.craftedUnits[id]??0)+(metrics.usedGearBought[id]??0)+
      metrics.gearEconomyInitial.items[id].total;
    const accounted=(metrics.salesUnits[id]??0)+(metrics.creditUnits[id]??0)+merchantStock(store.state,id).total;
    if(acquired!==accounted)throw Error("T2 merchant stock ledger imbalance: "+id);
  }
  delete metrics.nextRequestId;
  // Daily per-hero telemetry is intentionally retained in the JSON artifact,
  // not dumped as a huge single line into GitHub's job log.
  reportPhase("ready");
  return metrics;
}
function logReport(metrics){
  const {daily,lifetimeHeroes,dungeonGeometry,...progressionSummary}=metrics.progression;
  const {byContext,bySoloRisk,...exposureSummary}=metrics.combatExposure;
  // Keep the full diagnostics in the saved artifact; bound the log even
  // when a long-lived campaign generates many death and boss records.
  const {deathRecords,topSurvivors,milestones,gearEconomyDaily,...summary}=metrics;
  const {attempts,...bossSummary}=metrics.bossExposure;
  console.log("AUDIT_REPORT "+JSON.stringify({...summary,progression:progressionSummary,
    combatExposure:exposureSummary,bossExposure:bossSummary}));
}
const reports=[],failures=[];
function persistReports(){
  const path="gameplay-100day-audit.json";
  writeFileSync(path+".tmp",JSON.stringify({reports,failures},null,2));
  renameSync(path+".tmp",path);
}
console.log("AUDIT_START "+JSON.stringify({DAYS,SEED,MODES,treatments,commit:process.env.GITHUB_SHA??"local"}));
for(const mode of MODES)for(const treatment of treatments){
  try{
    const report=run(mode,treatment);
    reports.push(report);
    console.log("AUDIT_REPORT_PHASE "+JSON.stringify({mode,treatment,phase:"persist"}));
    persistReports();
    logReport(report);
  }
  catch(error){
    const failure={mode,treatment,message:String(error),stack:error?.stack??""};
    failures.push(failure);
    console.error("AUDIT_FAILURE "+JSON.stringify(failure));
    persistReports();
  }
}
persistReports();
if(failures.length)process.exitCode=1;