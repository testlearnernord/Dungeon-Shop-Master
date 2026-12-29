import {galvikUnlockBlock} from "./galvikProgression.ts";
import {buybackPose,buybackSolid,buybackDock} from "./buybackChestPlacement.ts";
import {wallTorchPlacementProblem} from "./wallTorchSupport.ts";
import {isWallTorchId,pointTouchesShopBounds} from "./furnitureRegistry.ts";
import type {GameState} from "./gameState.ts";
import type {FurnitureDraft} from "./furnitureBlueprint.ts";
import {isBedroomFurnitureId,replaceBedroomFurniture,
  type BedroomFurniturePlacement} from "./bedroomFurniture.ts";
import {replaceRosterBoard,rosterBoardProblem} from "./rosterBoardPlacement.ts";
import {replaceCounterPlacement,replaceShelfPlacement,
  type ShelfPlacement} from "./shopLayout.ts";
import {shopServiceReachabilityProblem} from "./shopServiceReachability.ts";
import {createEmptyShelfSlots} from "./economy.ts";
import {wallPortraitProblem} from "./wallPortraitPlacement.ts";
import {wallClockProblem} from "./wallClockPlacement.ts";
import {cellarChestProblem,cellarTableProblem,cellarForgeProblem,cellarForgePose,cellarPondPose,cellarPondProblem,CELLAR_ENTRY_X,cellarGraveyardProblem,cellarGraveyardPose,graveyardApproaches} from "./cellarRoom.ts";
import {employeeRoute,employeeStoragePoint,employeeWalkable} from "./employeeNavigation.ts";

export type FurniturePlacementResult={
  readonly state:GameState;
  readonly problem:string|null;
  readonly message:string;
};

/** The one authoritative placement transaction for every existing object.
 * A preview calls the SAME pure function as click/commit. No ghost changes
 * the save. State fields are persisted without an alternative shelf editor.
 *
 * Mounting policies differ, but the transaction, geometry and validation
 * lifecycle do not: floor support, physical overlap, all required service
 * routes and interactions must succeed before any state is mutated.
 */
export function resolveFurniturePlacement(
  state:GameState,draft:FurnitureDraft,
):FurniturePlacementResult{
  const unchanged=(problem:string,message:string):FurniturePlacementResult=>({
    state,problem,message,
  });
  const feature=draft.id==="cellar-forge"?"forge":draft.id==="cellar-pond"?"fishing":draft.id==="cellar-graveyard"?"graveyard":null;
  const block=feature&&galvikUnlockBlock(state,feature);
  if(block)return unchanged(block,block);
  if(draft.id==="galvik-portrait")return unchanged("The portrait is a fixed secret passage.", "The portrait is a fixed secret passage.");
  if(isWallTorchId(draft.id)){
    const pose={id:draft.id,x:draft.x,z:draft.z,rotation:draft.rotation};
    const problem=wallTorchPlacementProblem(pose,state);
    if(problem)return unchanged(problem,problem);
    const wallTorches=[...(state.wallTorches??[]).filter(p=>p.id!==pose.id),pose];
    return {state:{...state,wallTorches},problem:null,message:"Wall torch mounted."};
  }
  if(draft.id==="recovered-goods-chest"){
    const old=buybackPose(state.shopLayout);
    if(old.x===draft.x&&old.z===draft.z&&old.rotation===draft.rotation)
      return {state,problem:null,message:"Recovered Goods Chest placed."};
    if(state.shopTraffic.claims.some(c=>c.role==="buyback")||
      state.shopTraffic.actors.some(a=>["selling-loot","used-gear-offer"].includes(a.shoppingPhase)))
      return unchanged("Wait until the current loot customer has finished.","Wait until the current loot customer has finished.");
    const layout={...state.shopLayout,buyback:{...draft}};
    const problem=shopServiceReachabilityProblem(layout,state.shopRoom);
    if(problem)return unchanged(problem,problem);
    const solid=buybackSolid(layout),dock=buybackDock(layout);
    if([...state.shopTraffic.actors,...state.employees].some(a=>
      pointTouchesShopBounds(solid,a,.45)||Math.hypot(a.x-dock.x,a.z-dock.z)<.75))
      return unchanged("Keep the new chest and dock clear of actors.","Keep the new chest and dock clear of actors.");
    return {state:{...state,shopLayout:layout},problem:null,message:"Recovered Goods Chest placed."};
  }
  if(draft.id==="cellar-graveyard"){
    const old=cellarGraveyardPose(state);
    if(old.x===draft.x&&old.z===draft.z&&old.rotation===draft.rotation)return {state,problem:null,message:"Graveyard placed."};
    if(state.corpseRecovery&&state.corpseRecovery.phase!=="delivered")return unchanged("Finish the current recovery first.","Finish the current recovery first.");
    const problem=cellarGraveyardProblem(draft,state.cellarRoom,state.cellarChest,state.cellarTable,state.cellarForge,state.cellarPond);
    if(problem)return unchanged(problem,problem);
    const candidate={...state,cellarGraveyard:{...draft}},landing={x:CELLAR_ENTRY_X,z:-20.8};
    const dock=employeeStoragePoint(candidate);
    if(!dock||!employeeRoute(candidate,dock,landing)||!graveyardApproaches(draft).some(p=>employeeWalkable(candidate,p)&&employeeRoute(candidate,landing,p))||state.employees.some(e=>e.z< -20.1&&(!employeeWalkable(candidate,e)||!employeeRoute(candidate,e,landing))))return unchanged("Keep the Graveyard and cellar service routes clear.","Keep the Graveyard and cellar service routes clear.");
    return {state:candidate,problem:null,message:"Graveyard placed."};
  }
  if(draft.id==="cellar-pond"){
    const old=cellarPondPose(state);
    if(old.x===draft.x&&old.z===draft.z&&old.rotation===draft.rotation)
      return {state,problem:null,message:"Fishing pond placed."};
    const problem=cellarPondProblem(draft,state.cellarRoom,state.cellarChest,state.cellarTable,state.cellarForge,state.cellarGraveyard);
    if(problem)return unchanged(problem,problem);
    const candidate={...state,cellarPond:{...draft}};
    const landing={x:CELLAR_ENTRY_X,z:-20.8};
    const dock=employeeStoragePoint(candidate);
    if(!dock||!employeeRoute(candidate,dock,landing)||state.employees.some(e=>
      e.z< -20.1&&(!employeeWalkable(candidate,e)||!employeeRoute(candidate,e,landing))))
      return unchanged("Keep the employee's cellar route clear.","Keep the employee's cellar route clear.");
    return {state:candidate,problem:null,message:"Fishing pond placed."};
  }
  if(draft.id==="cellar-forge"){
    const problem=cellarForgeProblem(draft,state.cellarRoom,state.cellarChest,state.cellarTable,state.cellarPond,state.cellarGraveyard);
    if(problem)return unchanged(problem,problem);
    const old=cellarForgePose(state);
    if(old.x===draft.x&&old.z===draft.z&&old.rotation===draft.rotation)
      return {state,problem:null,message:"Cellar forge placed."};
    const candidate={...state,cellarForge:{...draft}};
    const landing={x:CELLAR_ENTRY_X,z:-20.8};
    const dock=employeeStoragePoint(candidate);
    if(!dock||!employeeRoute(candidate,dock,landing))
      return unchanged("Keep the cellar storage route clear.","Keep the cellar storage route clear.");
    for(const employee of state.employees){
      if(employee.z< -20.1&&(!employeeWalkable(candidate,employee)||
        !employeeRoute(candidate,employee,landing)))
        return unchanged("Keep the employee's cellar route clear.","Keep the employee's cellar route clear.");
    }
    return {state:candidate,problem:null,message:"Cellar forge placed."};
  }
  if(draft.id==="cellar-chest"){
    const problem=cellarChestProblem(draft,state.cellarRoom,state.cellarForge,state.cellarPond,state.cellarGraveyard) ??
      cellarTableProblem(state.cellarTable,state.cellarRoom,draft,state.cellarForge,state.cellarPond,state.cellarGraveyard);
    if(problem)return unchanged(problem,problem);
    const old=state.cellarChest;
    if(old.x===draft.x&&old.z===draft.z&&old.rotation===draft.rotation)
      return {state,problem:null,message:"Cellar chest placed."};
    return {state:{...state,cellarChest:{...draft}},problem:null,message:"Cellar chest placed."};
  }
  if(draft.id==="cellar-table"){
    const problem=cellarTableProblem(draft,state.cellarRoom,state.cellarChest,state.cellarForge,state.cellarPond,state.cellarGraveyard);
    if(problem)return unchanged(problem,problem);
    const old=state.cellarTable;
    if(old.x===draft.x&&old.z===draft.z&&old.rotation===draft.rotation)
      return {state,problem:null,message:"Galvik's Table placed."};
    return {state:{...state,cellarTable:{...draft}},
      problem:null,message:"Galvik's Table placed."};
  }
  if(draft.id==="world-clock"){
    const problem=wallClockProblem(draft,state.shopLayout,state.shopRoom,
      state.rosterBoard,state.wallPortrait);
    if(problem)return unchanged(problem,problem);
    const old=state.wallClock;
    if(old.x===draft.x&&old.z===draft.z&&old.rotation===draft.rotation)
      return {state,problem:null,message:"World clock mounted."};
    return {state:{...state,wallClock:{x:draft.x,z:draft.z,rotation:draft.rotation}},
      problem:null,message:"World clock mounted."};
  }
  if(draft.id==="adventurer-board"){
    const result=replaceRosterBoard(state.rosterBoard,draft,
      state.shopLayout,state.shopRoom);
    if(result.message!=="Adventurer board placed.")
      return unchanged(result.message,result.message);
    const clockProblem=wallClockProblem(state.wallClock,state.shopLayout,
      state.shopRoom,result.placement!,state.wallPortrait);
    if(clockProblem)return unchanged(clockProblem,clockProblem);
    if(state.wallPortrait){
      const blocked=wallPortraitProblem(state.wallPortrait,state.shopLayout,
        state.shopRoom,result.placement!);
      if(blocked)return unchanged(blocked,blocked);
    }
    return {state:result.placement===state.rosterBoard?state:
      {...state,rosterBoard:result.placement},problem:null,
      message:result.message};
  }
  if(isBedroomFurnitureId(draft.id)){
    const result=replaceBedroomFurniture(state.bedroomFurniture,
      draft as BedroomFurniturePlacement);
    if(result.message!=="Bedroom furniture placed.")
      return unchanged(result.message,result.message);
    return {state:result.layout===state.bedroomFurniture?state:
      {...state,bedroomFurniture:result.layout},problem:null,
      message:result.message};
  }
  if(draft.id==="counter"){
    const result=replaceCounterPlacement(state.shopLayout,draft,
      state.shopRoom);
    if(result.message!=="Counter placement saved.")
      return unchanged(result.message,result.message);
    const problem=shopServiceReachabilityProblem(result.layout,state.shopRoom) ??
      wallClockProblem(state.wallClock,result.layout,state.shopRoom,
        state.rosterBoard,state.wallPortrait);
    if(problem)return unchanged(problem,problem);
    return {state:result.layout===state.shopLayout?state:
      {...state,shopLayout:result.layout},problem:null,
      message:result.message};
  }
  const result=replaceShelfPlacement(state.shopLayout,draft as ShelfPlacement,
    state.shopRoom);
  if(result.message!=="Shelf placement saved.")
    return unchanged(result.message,result.message);
  // A new shelf may cover the board even if it leaves the cashier reachable.
  const boardProblem=rosterBoardProblem(
    state.rosterBoard,result.layout,state.shopRoom);
  if(boardProblem)return unchanged(boardProblem,boardProblem);
  if(state.wallPortrait){
    const blocked=wallPortraitProblem(state.wallPortrait,result.layout,
      state.shopRoom,state.rosterBoard);
    if(blocked)return unchanged(blocked,blocked);
  }
  const problem=shopServiceReachabilityProblem(result.layout,state.shopRoom) ??
    wallClockProblem(state.wallClock,result.layout,state.shopRoom,
      state.rosterBoard,state.wallPortrait);
  if(problem)return unchanged(problem,problem);
  const isNew=!state.shopLayout.shelves.some(shelf=>shelf.id===draft.id);
  const economy=isNew?{...state.shopEconomy,
    slots:[...state.shopEconomy.slots,...createEmptyShelfSlots(draft.id)]}
    :state.shopEconomy;
  return {state:result.layout===state.shopLayout?state:
    {...state,shopLayout:result.layout,shopEconomy:economy},
    problem:null,message:result.message};
}
