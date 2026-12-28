import {gearDemand,ITEMS,preferredShopItemOrder} from "../../src/game/economy.ts";
import {isForgeOutput} from "../../src/game/cellarForge.ts";
import {availableForgeOrders} from "../../src/game/forgeOrders.ts";

// One observation per scripted forecast, not per unique hero or physical visit.
// A funded copy reveals the grade preference suppressed by insufficient gold.
// Never publish that hypothetical demand as a real request.
export function observeDemand(counts,state,hero,plan){
  const count=key=>{counts[key]=(counts[key]??0)+1;};
  count("forecasts");
  if(state.shopCarts.some(c=>c.heroId===hero.id)||state.commissions?.some(c=>c.heroId===hero.id))
    return count("alreadyCommitted");
  const premium=preferredShopItemOrder(hero).filter(isForgeOutput).filter(id=>{
    const price=ITEMS.find(i=>i.id===id).salePrice;
    return gearDemand({...hero,gold:Math.max(price,hero.gold)},id)?.minimum;
  });
  if(!premium.length)return count("noPremiumUpgrade");
  const funded=premium.filter(id=>gearDemand(hero,id)?.minimum);
  if(!funded.length)return count("shortOnGold");
  if(plan.items.some(line=>funded.includes(line.itemId)))return count("matchingShelf");
  if(plan.items.length)return count("otherBasket");
  if(!plan.minimum||!funded.includes(plan.wantedItemId))return count("otherNeed");
  const order=availableForgeOrders(state).find(o=>o.heroId===hero.id&&o.output===plan.wantedItemId);
  count(!order?"unconfirmed":order.action==="release"?"held":"offered");
}
