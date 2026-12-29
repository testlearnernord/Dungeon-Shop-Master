import {createGameState,type GameState} from "../src/game/gameState.ts";
import {GALVIK_MILESTONES} from "../src/game/galvikProgression.ts";

/** Explicit advanced-campaign fixture; not Dev Mode (normal costs apply). */
export function withUnlockedGalvik<T extends GameState>(state:T):T{
  return {...state,galvikXpTenths:GALVIK_MILESTONES.at(-1)!.xp*10};
}
export function createUnlockedGameState(...args:Parameters<typeof createGameState>):GameState{
  return withUnlockedGalvik(createGameState(...args));
}
