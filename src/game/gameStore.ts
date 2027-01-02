import {keepsakeForVisit} from "./escapeJourney.ts";
import {awardGalvikXp,GALVIK_XP,galvikUnlockBlock} from "./galvikProgression.ts";
import {refillDevResources} from "./devSession.ts";
import {terrainIntervention,type TerrainBrush} from "./terrainIntervention.ts";
import type {DungeonPoint} from "./dungeonLayout.ts";
import {castFloodPower,castLumen,changeMana,CATCH_MANA,manaAvailable,type FloodPower} from "./galvikPowers.ts";
import {finishWork,type SmithInput} from "./smithing.ts";
import {relicExpansionTier} from "./uniqueRelics.ts";
import { excavateShopRoomCell, isValidShopRoomGeometry, type RoomCell } from "./shopRoomGeometry.ts";
import {openPilotWall} from "./pilotIntervention.ts";
import {startCorpseRecovery} from "./corpseRecovery.ts";
import type {PilotWallId} from "./dungeonLayout.ts";
import { advanceDay, createGameState, type GameState } from "./gameState.ts";
import { buyWholesale, discardBag, transferShelf, assignShelfItem, type MaterialItemId, type ItemId } from "./economy.ts";
import {buybackAtChest,acceptUsedGearAtChest,sellStoredMaterial} from "./dungeonBuyback.ts";
import {answerCommission,reconcileCommissions,serveForgeOrder,type ForgeOrderAction} from "./forgeOrders.ts";
import {craftAtCellarForge,type ForgeOutput} from "./cellarForge.ts";
import type {FurnitureDraft} from "./furnitureBlueprint.ts";
import {resolveFurniturePlacement} from "./furniturePlacement.ts";
import {secretDoorFurnitureProblem} from "./bedroomFurniture.ts";
import { pickUpShopItem, returnShopCart, payReservedShopCart } from "./shopCarts.ts";
import { walkOutWithoutPurchase } from "./shopWalkout.ts";
import { issueShopCredit, quoteBeggingRequest } from "./shopCredit.ts";
import type { ShoppingReason } from "./shopperIntents.ts";
import {validateShopTraffic,type ShopTrafficCheckpoint} from "./shopTraffic.ts";
import {rosterBoardProblem} from "./rosterBoardPlacement.ts";
import {wallPortraitProblem} from "./wallPortraitPlacement.ts";
import {savedTorchSupportProblem} from "./wallTorchSupport.ts";
import {wallClockProblem} from "./wallClockPlacement.ts";
import { advanceWorldUntil, lastWorldTickOfDay,
  WORLD_TICKS_PER_GAME_MINUTE,type ScheduledWorldEvent } from "./worldClock.ts";
import {activateLiveDungeon,commitLiveWorldEvent,LIVE_COMBAT_EVENT_SUBJECT,DUNGEON_WORLD_EVENT_SUBJECT,type DungeonDiagnosticSink} from "./liveDungeonRuntime.ts";
import {containsReplay,MAX_SAVED_REPLAYS} from "./replayRetention.ts";
import {completeObservedShopExit} from "./shopRotation.ts";
import {advanceEmployees,setEmployeePriority,type EmployeeTask} from "./employees.ts";
import {clearResolvedShopRequests,commitShopRequestEvent,
  requestRemainingTicks,shortenShopRequestForTest,startShopRequest} from "./shopRuntime.ts";

/** Optional diagnostic wrapper. It must execute the supplied work exactly
 * once and return its result. The ordinary store never installs one. */
export type StoreProfiler=<T>(phase:string,work:()=>T)=>T;

export class GameStore {
  private current: GameState;
  private readonly listeners = new Set<() => void>();
  private readonly committedListeners=new Set<(before:GameState,after:GameState,source:string)=>void>();
  private readonly purchases = new Set<number>();
  private liveDungeonRequested=false;

  private readonly dungeonDiagnostic?:DungeonDiagnosticSink;
  private profiler?:StoreProfiler;

  setPerformanceProfiler(profiler?:StoreProfiler):void{this.profiler=profiler;}

  constructor(state = createGameState(),dungeonDiagnostic?:DungeonDiagnosticSink) {
    this.current = state;
    this.dungeonDiagnostic=dungeonDiagnostic;
  }

  get state(): GameState {
    return this.current;
  }
  /** Commit the one authoritative physical checkpoint; never alter stock or
   * create another customer AI/world clock in the persistence layer.
   */
  commitShopTraffic(checkpoint:ShopTrafficCheckpoint):void{
    validateShopTraffic(checkpoint,this.current.day,this.current.worldClock.tick,
      new Set(this.current.adventurers.filter(hero=>hero.status==="at-shop"||
         hero.status==="departing"||(!this.current.liveDungeon.enabled&&
         hero.status==="returning")).map(hero=>hero.id)),
      new Set(this.current.shopLayout.shelves.map(shelf=>shelf.id)));
    this.replace({...this.current,shopTraffic:checkpoint});
  }

  setEmployeePriority(id:string,task:EmployeeTask,priority:number):boolean{
    const next=setEmployeePriority(this.current,id,task,priority);
    if(next===this.current)return false;
    this.replace(next);return true;
  }

  /** Same committed physical-shop callback as the customer motor. */
  advancePhysicalEmployees(manualCashierActive=false,manualCreditHeroId:string|null=null):void{
    this.replace(advanceEmployees(this.current,manualCashierActive,manualCreditHeroId),"employee");
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Read-only presentation observers see the exact committed boundary before
   * any ordinary subscriber can synchronously publish another checkpoint. */
  subscribeCommitted(listener:(before:GameState,after:GameState,source:string)=>void):()=>void{
    this.committedListeners.add(listener);return ()=>this.committedListeners.delete(listener);
  }

  /** Public gameplay opts into one live expedition motor. Pure legacy
   * fixtures may still call advanceDay directly without invoking this.
   */
  enableLiveDungeon():void {
    this.liveDungeonRequested=true;
    this.replace(activateLiveDungeon(this.current));
  }
  restore(state: GameState): void {
    this.purchases.clear();
    this.replace(this.liveDungeonRequested?activateLiveDungeon(state):state,"restore");
  }

  private replace(state: GameState,source="other"): void {
    if (state === this.current) return;
    const before=this.current;
    if(state.commissions?.length&&(state.commissions!==before.commissions||state.day!==before.day||
       state.adventurers!==before.adventurers||state.shopCarts!==before.shopCarts))
      state=reconcileCommissions(state);
    // Pure shop request reconciliation after meaningful state changes only.
    // One clock tick must not re-run all shopping forecasts.
    const needsRefresh=state.shopRequests!==this.current.shopRequests||
      state.adventurers!==this.current.adventurers||
      state.shopEconomy!==this.current.shopEconomy||
      state.shopCarts!==this.current.shopCarts||
      state.events!==this.current.events||state.shopDebts!==this.current.shopDebts;
    const profiler=this.profiler;
    this.current=needsRefresh?(profiler?
      profiler("store-"+source+"-request-reconcile",()=>clearResolvedShopRequests(state)):
      clearResolvedShopRequests(state)):state;
    for(const listener of this.committedListeners){
      try{listener(before,this.current,source);}catch(error){console.warn("Committed presentation failed",error);}
    }
    if(profiler){
      profiler("store-"+source+"-notify",()=>{
        for(const listener of this.listeners)listener();
      });
    }else{
      for(const listener of this.listeners)listener();
    }
  }

  /** The physical shop motor calls this only at the genuine outside gate. */
  completePhysicalShopExit(heroId:string,outerGateZ:number):boolean{
    const next=completeObservedShopExit(this.current,heroId,outerGateZ);
    if(next===this.current)return false;
    this.replace(next);
    return true;
  }

  /** Pin a real completed recording for later days, or remove its pin.
   * Only this list is mutated: not the tape, combat, RNG or world time.
   */
  toggleSavedReplay(eventId:string):string {
    const existing=this.current.savedReplayIds;
    if(existing.includes(eventId)){
      this.replace({...this.current,savedReplayIds:existing.filter(id=>id!==eventId)});
      return "Recording removed from saved highlights.";
    }
    const event=this.current.events.find(e=>e.id===eventId);
    if(!event||!containsReplay(event))return "No recording is available to save.";
    if(existing.length>=MAX_SAVED_REPLAYS)
      return "Saved highlight limit reached ("+MAX_SAVED_REPLAYS+"). Remove one first.";
    this.replace({...this.current,savedReplayIds:[...existing,eventId]});
    return "Recording saved for later days.";
  }

  refillDevResources():void{
    if(this.current.devMode)this.replace(refillDevResources(this.current));
  }

  purchase(itemId: ItemId, quantity: number, requestId: number): string {
    if (this.purchases.has(requestId)) return "This order was already processed.";
    this.purchases.add(requestId);
    const result = buyWholesale(this.current, itemId, quantity);
    this.replace(result.state);
    return result.message;
  }

  dispatchCorpseRecovery(heroId:string):string{
    const result=startCorpseRecovery(this.current,heroId);
    if(result.state!==this.current)this.replace(result.state,"tettel-recovery");
    return result.message;
  }
  castFloodPower(floor:number,power:FloodPower):string{
    const result=castFloodPower(this.current,floor,power);
    if(result.state!==this.current)this.replace(result.state,"galvik-"+power);
    return result.message;
  }
  castLumen(floor:number):string{
    const result=castLumen(this.current,floor);
    if(result.state!==this.current)this.replace(result.state,"galvik-lumen");
    return result.message;
  }
  castTerrain(floor:number,brush:TerrainBrush,point:DungeonPoint,reverse:boolean){
    const result=terrainIntervention(this.current,floor,brush,point,reverse);
    if(result.state!==this.current)this.replace(result.state,"galvik-"+result.action);
    return {action:result.action,message:result.message,cost:result.cost};
  }
  castWallbreaker(floor:number,id:PilotWallId):string{
    const result=openPilotWall(this.current,floor,id);
    if(result.state!==this.current)this.replace(result.state,"galvik-wallbreaker");
    return result.message;
  }
  dismissFirstDayHints():void{
    if(!this.current.shopEconomy.firstDayHintsDismissed)
      this.replace({...this.current,shopEconomy:{...this.current.shopEconomy,firstDayHintsDismissed:true}});
  }
  setBuybackReserve(gold:number):boolean{
    if(!Number.isSafeInteger(gold)||gold<0)return false;
    this.replace({...this.current,shopEconomy:{...this.current.shopEconomy,buybackReserve:gold}});
    return true;
  }
  sellStoredMaterial(id:MaterialItemId,quantity:number):boolean{
    const next=sellStoredMaterial(this.current,id,quantity);
    if(next===this.current)return false;
    this.replace(next,"wholesale-salvage");
    return true;
  }
  toggleBuybackChest():string{
    const open=!this.current.buybackChestOpen;
    this.replace({...this.current,buybackChestOpen:open});
    return open?"Recovered Goods: accepting materials.":"Recovered Goods: closed.";
  }
  acceptUsedGearAtChest(heroId:string,itemId:ItemId,position:{x:number;z:number}):boolean{
    const next=acceptUsedGearAtChest(this.current,heroId,itemId,position);
    if(next===this.current)return false;
    this.replace(next,"buyback");return true;
  }
  buybackAtChest(heroId:string,position:{x:number;z:number}):boolean{
    const next=buybackAtChest(this.current,heroId,position);
    if(next===this.current)return false;
    this.replace(next,"buyback");return true;
  }

  /** Real cellar UI calls this once per deliberate recipe selection. */
  finishSmithing(output:ForgeOutput,events:readonly SmithInput[],orderId?:string){
    const grade=finishWork(output,events);
    if(!grade)return {grade:null,message:"Finish both sides first."};
    const quality=grade==="Common"?undefined:grade;
    const result=orderId?serveForgeOrder(this.current,orderId,output,"craft",quality,true):
      craftAtCellarForge(this.current,output,quality,true);
    if(result.state===this.current)return {grade:null,message:result.message};
    this.replace(result.state,"forge");
    return {grade,message:result.message};
  }

  answerCommission(id:string,accept:boolean):void{
    this.replace(answerCommission(this.current,id,accept));
  }

  fulfilForgeOrder(eventId:string,output:ForgeOutput,action:ForgeOrderAction):string{
    const result=serveForgeOrder(this.current,eventId,output,action);
    if(result.state!==this.current)this.replace(result.state,"forge");
    return result.message;
  }

  craftAtForge(output:ForgeOutput):string {
    const result=craftAtCellarForge(this.current,output);
    if(result.state!==this.current)this.replace(result.state,"forge");
    return result.message;
  }

  assignShelfItem(slotId:string,itemId:ItemId|null):string{
    const result=assignShelfItem(this.current,slotId,itemId);
    this.replace(result.state);
    return result.message;
  }

  transfer(slotId: string, itemId: ItemId, direction: "stock" | "remove", units = 1): string {
    // Galvik can take over a shelf before Tettel physically collects its stock.
    // Once collected, in-transit cargo remains reserved until delivery/return.
    let input=this.current;
    if(direction==="stock"&&input.employees.some(e=>
      e.restock?.slotId===slotId&&e.restock.stage==="collect")){
      input={...input,employees:input.employees.map(e=>
        e.restock?.slotId===slotId&&e.restock.stage==="collect"
          ?{...e,restock:null,job:null,route:[],status:"idle" as const,
            nextPlanTick:input.worldClock.tick}:e)};
    }
    const result = transferShelf(input, slotId, itemId, direction, units);
    if(result.state===input)return result.message;
    this.replace(result.state,"shelf-transfer");
    return result.message;
  }

  discard(itemId: ItemId, requestId: number): string {
    if (this.purchases.has(requestId)) return "This order was already processed.";
    this.purchases.add(requestId);
    const result = discardBag(this.current, itemId);
    this.replace(result.state);
    return result.message;
  }

  excavateShopCell(cell:RoomCell):string {
    const room=this.current.shopRoom;
    const result=excavateShopRoomCell(room,cell);
    if(!result.ok)return result.reason;
    // The mineable rock is also a possible *wall mount*. Excavating its
    // supporting stone must not strand a saved board in midair.
    const board=this.current.rosterBoard;
    if(rosterBoardProblem(board,this.current.shopLayout,result.room))
      return "Move the Adventurer Board before mining its supporting rock.";
    if(this.current.wallPortrait&&wallPortraitProblem(this.current.wallPortrait,
      this.current.shopLayout,result.room,board))
      return "Move Galvik's portrait before mining its supporting rock.";
    if(wallClockProblem(this.current.wallClock,this.current.shopLayout,
      result.room,board,this.current.wallPortrait))
      return "Move the World Clock before mining its supporting rock.";
    if(savedTorchSupportProblem({...this.current,shopRoom:result.room}))
      return "Move the wall torch before mining its supporting rock.";
    this.replace({...this.current,shopRoom:result.room});
    return "Rock excavated.";
  }

  toggleShopClosed():boolean {
    const shopClosed=!this.current.shopClosed;
    this.replace({...this.current,shopClosed});
    return shopClosed;
  }

  beginEscape():number {
    const attempt=this.current.escapeAttempts??0;
    this.replace({...this.current,escapeAttempts:attempt+1});
    return attempt;
  }

  finishEscape():void {
    const {escapeAttempts=0,escapeKeepsakes=0,seed}=this.current;
    if(!escapeAttempts)return;
    const earned=keepsakeForVisit(seed,escapeAttempts-1);
    if(earned&&!(escapeKeepsakes&earned))
      this.replace({...this.current,escapeKeepsakes:escapeKeepsakes|earned});
  }

  toggleCellarDoor():string {
    if(!this.current.cellarDoorOpen){
      const problem=secretDoorFurnitureProblem(this.current.bedroomFurniture);
      if(problem)return problem;
    }
    this.replace({...this.current,cellarDoorOpen:!this.current.cellarDoorOpen});
    return this.current.cellarDoorOpen
      ?"The portrait swings aside. A staircase descends into the dark."
      :"Galvik's secret passage is concealed again.";
  }

  recordCellarCatch():string {
    const block=galvikUnlockBlock(this.current,"fishing");
    if(block)return block;
    if(this.current.cellarFishCaught>=1000000)return "Fishing record is full.";
    const state=this.current,galvik=changeMana(state,-CATCH_MANA);
    this.replace({...state,galvik,galvikXpTenths:awardGalvikXp(state,GALVIK_XP.catch),cellarFishCaught:state.cellarFishCaught+1},"fish");
    const restored=manaAvailable(this.current)-manaAvailable(state);
    return "Cave fish caught! Total: "+this.current.cellarFishCaught+"."+
      (restored?" +"+restored+" mana.":"");
  }

  unlockShopExpansion(tier:number):string {
    const room=this.current.shopRoom;
    if(!Number.isSafeInteger(tier)||tier!==room.expansionTier+1||tier>3)
      return "Invalid expansion tier.";
    if(tier>=2&&relicExpansionTier(this.current)<2)
      return "Acquire the Surveyor's Plan through buyback or the Graveyard before expanding further.";
    const next={...room,expansionTier:tier};
    if(!isValidShopRoomGeometry(next))return "Invalid room geometry.";
    this.replace({...this.current,shopRoom:next});
    return "Shop expansion unlocked.";
  }

  /** One authoritative placement path for the shelf, till, bedroom and
   * wall board. Both editors and the preview ask exactly this pure validator.
   */
  previewFurniturePlacement(draft:FurnitureDraft):string|null{
    return resolveFurniturePlacement(this.current,draft).problem;
  }
  placeFurniture(draft:FurnitureDraft):string{
    const result=resolveFurniturePlacement(this.current,draft);
    if(result.problem)return result.problem;
    this.replace(result.state);
    return result.message;
  }
  pickUpShopItem(heroId: string, slotId: string): string {
    const result = pickUpShopItem(this.current, heroId, slotId);
    this.replace(result.state);
    return result.message;
  }

  quoteBeggingRequest(heroId:string) {
    return quoteBeggingRequest(this.current,heroId);
  }

  /** Goods are handed over now, at full sticker price as a debt, not income. */
  issueShopCredit(heroId:string):string {
    const result=issueShopCredit(this.current,heroId);
    this.replace(result.state,"credit");
    return result.message;
  }

  walkOutWithoutPurchase(heroId:string,reason:ShoppingReason):void {
    this.replace(walkOutWithoutPurchase(this.current,heroId,reason));
  }

  returnShopCart(heroId: string): string {
    const result = returnShopCart(this.current, heroId);
    this.replace(result.state);
    return result.message;
  }

  payReservedCart(heroId:string,perfectTiming=false):string {
    const result=payReservedShopCart(this.current,heroId,perfectTiming);
    this.replace(result.state,"checkout");
    return result.message;
  }


  /** Register a real physical visitor's restock/credit petition. */
  startShopRequest(heroId:string,itemId:ItemId,reason:ShoppingReason):number|null{
    this.replace(startShopRequest(this.current,heroId,itemId,reason));
    const request=this.current.shopRequests.find(r=>r.heroId===heroId);
    return request?.dueTick??null;
  }
  shopRequestRemaining(heroId:string):number|null{
    return requestRemainingTicks(this.current,heroId);
  }
  /** Test-only override; production never shortens or resets patience. */
  shortenShopRequestForE2E(heroId:string,remainingSeconds:number):void{
    if(import.meta.env.VITE_E2E!=="1"||!Number.isFinite(remainingSeconds)||
       remainingSeconds<=0)throw new Error("Shop request test hook disabled.");
    this.replace(shortenShopRequestForTest(this.current,heroId,
      Math.max(1,Math.ceil(remainingSeconds*WORLD_TICKS_PER_GAME_MINUTE))));
  }

  /** Clock events and customer walkouts commit on the same world timeline.
   * Dungeon and customer movement owners migrate with #203 and later work.
   */
  advanceWorldTime(ticks:number):void {
    if(!Number.isSafeInteger(ticks)||ticks<0||ticks>100000)
      throw new RangeError("World tick advance must be a bounded nonnegative integer.");
    const oldTick=this.current.worldClock.tick;
    const target=Math.min(lastWorldTickOfDay(this.current.day),oldTick+ticks);
    if(target===oldTick)return;
    const profiler=this.profiler;
    const commit=this.current.liveDungeon.enabled?
      (state:GameState,event:ScheduledWorldEvent)=>commitLiveWorldEvent(state,event,this.dungeonDiagnostic):
      commitShopRequestEvent;
    const advanced=profiler?profiler("world-scheduler",()=>
      advanceWorldUntil(this.current,target,(state,event)=>{
        const kind=event.lane==="expedition"?
          event.subjectId===LIVE_COMBAT_EVENT_SUBJECT?"combat":
          event.subjectId===DUNGEON_WORLD_EVENT_SUBJECT?"movement":"other-expedition":
          event.lane;
        return profiler("world-event-"+kind,()=>commit(state,event));
      })):advanceWorldUntil(this.current,target,commit);
    // Keep saveable clock/checkpoint identities aligned while the committed
    // shop step finishes. The caller replaces the position checkpoint after
    // actually moving the customers.
    this.replace({...advanced,shopTraffic:{
      ...advanced.shopTraffic,tick:advanced.worldClock.tick}},"world");

  }

  endDay(): void {
    // One boundary owner: activation, remaining queued time, request
    // closure and dawn all belong to advanceDay. Do not fast-forward here
    // first; inactive fixtures otherwise skip the dungeon until dusk.
    const state=this.profiler?this.profiler("dawn-reducer",
      ()=>advanceDay(this.current,this.dungeonDiagnostic).state):
      advanceDay(this.current,this.dungeonDiagnostic).state;
    this.replace(state,"dawn");
  }
}
