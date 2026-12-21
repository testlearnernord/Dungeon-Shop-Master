import {currentShopVisitEvents,shopVisitSuffix} from "./npcVisitors.ts";
import type { GameState, WorldEvent } from "./gameState.ts";
import type { ShoppingReason } from "./shopperIntents.ts";

/** A shop visit can end during the actual 3D business day. The NPC walkout is
 * an authoritative transition, not just a disappearing mesh: a hero who left
 * cannot buy goods during the next end-day settlement after late restocking.
 * No sale, gold change, paid cart or dungeon simulation is invented here.
 */
export function walkOutWithoutPurchase(
  state:GameState, heroId:string, reason:ShoppingReason, message?:string,
):GameState {
  const hero=state.adventurers.find(person=>person.id===heroId);
  if(!hero||hero.status!=="at-shop"||hero.health<=0||
    state.shopCarts.some(cart=>cart.heroId===heroId&&cart.lines.length>0))
    return state;
  const already=currentShopVisitEvents(state.events,state.day,heroId)
    .some(event=>event.type==="shop-walkout");
  if(already)return state;
  const walkout:WorldEvent={
    id:`day-${state.day}:${heroId}:shop-walkout`+shopVisitSuffix(state.events,state.day,heroId),
    type:"shop-walkout",day:state.day,worldTick:state.worldClock.tick,
    adventurerId:heroId,shopReason:reason,
    message: message??(reason==="unavailable"
      ?`${hero.name} is leaving the shop angry: their supplies were sold out.`
      :reason==="cannot-afford"
      ?`${hero.name} is leaving the shop without buying anything.`
      :`${hero.name} is leaving the shop without needing anything.`),
  };
  return {
    ...state,
    adventurers:state.adventurers.map(person=>person.id===heroId?
      {...person,status:state.liveDungeon.enabled?"departing" as const:"returning" as const,
        floor:state.liveDungeon.enabled?"shop" as const:"transit" as const,shopStayDays:0}:person),
    events:[...state.events,walkout],
  };
}
