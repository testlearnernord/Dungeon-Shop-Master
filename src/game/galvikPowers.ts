import type {GameState} from "./gameState.ts";
import {galvikManaCapacity} from "./uniqueRelics.ts";
import {WORLD_TICKS_PER_GAME_MINUTE} from "./worldClock.ts";

export const POWER_COST={wall:20,ebb:35,dredge:25,lumen:30} as const;
export type FloodPower="ebb"|"dredge";
export const EBB_TICKS=60*WORLD_TICKS_PER_GAME_MINUTE;
export const LUMEN_TICKS=60*WORLD_TICKS_PER_GAME_MINUTE;
export const REGEN_TICKS=5*WORLD_TICKS_PER_GAME_MINUTE;
export const CATCH_MANA=15;
export interface GalvikState {
  readonly spent:number;
  readonly since:number;
  readonly ebbUntil:number;
  readonly lumenUntil:number;
  readonly salvage:"empty"|"loose"|"pond";
  readonly salvageCell?:number;
}

function regenerated(state:GameState):number{
  return Math.floor((state.worldClock.tick-state.galvik.since)/REGEN_TICKS);
}
export function manaAvailable(state:GameState):number{
  return galvikManaCapacity(state)-Math.max(0,state.galvik.spent-regenerated(state));
}

/** Carry fractional regeneration through casts, never bank time at full mana. */
export function changeMana(state:GameState,cost:number):GalvikState{
  const {galvik}=state,recovered=regenerated(state);
  const spent=Math.max(0,galvik.spent-recovered);
  const since=spent?galvik.since+recovered*REGEN_TICKS:state.worldClock.tick;
  return {...galvik,spent:Math.max(0,spent+cost),since};
}

export function floodPowerBlock(state:GameState,floor:number,power:FloodPower):string|null{
  if(!state.liveDungeon.enabled||floor!==2)return "Available on Floor 02.";
  if(power==="ebb"&&state.galvik.ebbUntil>state.worldClock.tick)return "The water is already low.";
  if(power==="dredge"){
    if(state.galvik.salvage==="pond")return "Land a fish to recover the ore.";
    if(state.galvik.salvage!=="loose")return "A hero must open a flooded chest first.";
  }
  return manaAvailable(state)<POWER_COST[power]?"Not enough mana.":null;
}

export function castFloodPower(state:GameState,floor:number,power:FloodPower){
  const block=floodPowerBlock(state,floor,power);
  if(block)return {state,message:block};
  const paid=changeMana(state,POWER_COST[power]);
  const {salvageCell:_cell,...withoutDeposit}=paid;
  const galvik:GalvikState=power==="ebb"?{...paid,ebbUntil:state.worldClock.tick+EBB_TICKS}:
    {...withoutDeposit,salvage:"pond"};
  return {state:{...state,galvik},message:power==="ebb"?
    "The sluice is clear for 60 seconds.":"Ore swept to the cellar pond. Land a fish to retrieve it."};
}

/** Floor-wide light is deliberately symmetric: monsters see further too. */
export function lumenPowerBlock(state:GameState,floor:number):string|null{
  if(!state.liveDungeon.enabled||floor!==3)return "Available on Floor 03.";
  if(state.galvik.lumenUntil>state.worldClock.tick)return "The galleries are already illuminated.";
  return manaAvailable(state)<POWER_COST.lumen?"Not enough mana.":null;
}
export function castLumen(state:GameState,floor:number){
  const block=lumenPowerBlock(state,floor);
  if(block)return {state,message:block};
  return {state:{...state,galvik:{...changeMana(state,POWER_COST.lumen),
    lumenUntil:state.worldClock.tick+LUMEN_TICKS}},message:"The galleries are illuminated for 60 seconds."};
}
