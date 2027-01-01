import {newlyUnlocked,type GalvikUnlock} from "./galvikProgression.ts";
import {heroDisplayNames} from "./heroIdentity.ts";
import type {GameState,WorldEvent} from "./gameState.ts";
import {ITEMS} from "./economy.ts";
import type {SaleReceipt} from "./saleView.ts";

/**
 * The merchant's book is a read-only projection of authoritative events.
 * The transition from day N to N+1 happens outside this module, exactly once.
 */
export interface LedgerSummary {
  readonly overnightUnlocks:readonly GalvikUnlock[];
  readonly closingDay: number;
  readonly morningDay: number;
  readonly beforeGold: number;
  readonly afterGold: number;
  readonly overnightChange: number;
  readonly bookedRevenue: number;
  readonly soldUnits: number;
  /** Loaned goods are a receivable, NOT sales revenue or gold in the till. */
  readonly newCreditGold: number;
  readonly outstandingCreditGold: number;
  readonly credits: readonly WorldEvent[];
  readonly repayments: readonly WorldEvent[];
  readonly repaidCreditGold: number;
  /** Physical goods Galvik purchased from returning adventurers. */
  readonly buybacks: readonly WorldEvent[];
  readonly buybackCost: number;
  readonly receipts: readonly SaleReceipt[];
  readonly visited: number;
  readonly arrivals: number;
  readonly departures: number;
}

export function summarizeLedger(before: GameState, after: GameState): LedgerSummary {
  if (after.day !== before.day + 1) throw new RangeError("A ledger requires one settled day transition.");
  const priorIds = new Set(before.events.map(event => event.id));
  const newlyBooked = after.events.filter(event => !priorIds.has(event.id));
  // Receipts belong to their actual committed day, including overnight
  // work. A sale at the first tick of dawn belongs to tomorrow's folio.
  const closingEvents=after.events.filter(e=>e.day===before.day);
  const sales=closingEvents.filter(e=>e.type==="sale");
  const credits=closingEvents.filter(e=>e.type==="shop-credit");
  const repayments=closingEvents.filter(e=>e.type==="debt-repayment");
  const buybacks=closingEvents.filter(e=>e.type==="hero-buyback"||e.type==="discovery-buyback"||e.type==="relic-buyback");
  const outstandingCreditGold=after.shopDebts.reduce(
    (sum,debt)=>sum+debt.outstandingGold,0);
  const names=heroDisplayNames(after.adventurers);
  const receipts = sales.flatMap((event): SaleReceipt[] => {
    if (!event.itemId || !event.adventurerId || event.quantity === undefined ||
        event.revenue === undefined) return [];
    const item = ITEMS.find(i => i.id === event.itemId);
    if (!item) return [];
    return [{
      id:event.id,day:event.day,heroId:event.adventurerId,
      heroName:names.get(event.adventurerId) ?? "Adventurer",
      itemId:item.id,itemName:item.name,
      quantity:event.quantity,revenue:event.revenue,
    }];
  });
  return {
    overnightUnlocks:after.devMode?[]:newlyUnlocked(before.galvikXpTenths,after.galvikXpTenths),
    closingDay:before.day,morningDay:after.day,
    beforeGold:before.shopEconomy.balance,afterGold:after.shopEconomy.balance,
    overnightChange:after.shopEconomy.balance-before.shopEconomy.balance,
    bookedRevenue:receipts.reduce((sum,r)=>sum+r.revenue,0),
    soldUnits:receipts.reduce((sum,r)=>sum+r.quantity,0),
    newCreditGold:credits.reduce((sum,event)=>sum+(event.debtGold??0),0),
    outstandingCreditGold,credits,buybacks,repayments,
    repaidCreditGold:repayments.reduce((sum,e)=>sum+(e.repaidGold??0),0),
    buybackCost:buybacks.reduce((sum,event)=>sum+(event.cost??0),0),receipts,
    visited:before.adventurers.filter(h=>h.status==="at-shop").length,
    arrivals:newlyBooked.filter(e=>e.type==="shop-arrival").length,
    departures:newlyBooked.filter(e=>e.type==="shop-departure").length,
  };
}

/** A tab-scoped read-only accounting marker. Store only scalar boundaries;
 * never serialize a second campaign or reconstruct cash from merchandise. */
export interface LedgerBoundary {
  beforeXp:number;afterXp:number;
  seed:number;day:number;beforeGold:number;visitorCount:number;
  afterGold:number;outstandingCreditGold:number;beforeEvents:number;afterEvents:number;
}
export function captureLedgerBoundary(before:GameState,after:GameState):LedgerBoundary{
  return {beforeXp:before.galvikXpTenths,afterXp:after.galvikXpTenths,
    seed:after.seed,day:after.day,beforeGold:before.shopEconomy.balance,
    visitorCount:before.adventurers.filter(h=>h.status==="at-shop").length,
    afterGold:after.shopEconomy.balance,
    outstandingCreditGold:after.shopDebts.reduce((sum,d)=>sum+d.outstandingGold,0),
    beforeEvents:before.events.length,afterEvents:after.events.length};
}
export function restoreLedgerSummary(marker:unknown,current:GameState):LedgerSummary|null{
  if(!marker||typeof marker!=="object")return null;
  const p=marker as Partial<LedgerBoundary>;
  const safe=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
  if(p.seed!==current.seed||p.day!==current.day||current.day<2||
    !safe(p.beforeXp)||!safe(p.afterXp)||p.beforeXp>p.afterXp||p.afterXp>current.galvikXpTenths||
    !safe(p.beforeGold)||!safe(p.afterGold)||!safe(p.visitorCount)||
    !safe(p.outstandingCreditGold)||!safe(p.beforeEvents)||!safe(p.afterEvents)||
    p.beforeEvents>p.afterEvents||p.afterEvents>current.events.length||
    current.events[p.afterEvents-1]?.day!==current.day)return null;
  const prior:GameState={...current,galvikXpTenths:p.beforeXp,day:current.day-1,
    events:current.events.slice(0,p.beforeEvents),
    shopEconomy:{...current.shopEconomy,balance:p.beforeGold}};
  const dawn:GameState={...current,galvikXpTenths:p.afterXp,events:current.events.slice(0,p.afterEvents),
    shopEconomy:{...current.shopEconomy,balance:p.afterGold}};
  return {...summarizeLedger(prior,dawn),visited:p.visitorCount,
    outstandingCreditGold:p.outstandingCreditGold};
}
