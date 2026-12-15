import {isForgeOutput} from "./cellarForge.ts";
import { ITEMS, type ItemId } from "./economy.ts";
import {isAtCounterStaffDock} from "./shopLayout.ts";
import type {GameState} from "./gameState.ts";
import {currentShopVisitEvents,type VisitorRole} from "./npcVisitors.ts";
import type { TraitId } from "./traitCatalog.ts";
import {phrasing} from "./heroVoice.ts";

export type CustomerBarkKind =
  "restock" | "credit-request" | "pickup" | "order-pickup" | "paid" |
  "credit-granted" | "unserved" | "refused" | "no-need" |
  "used-gear" | "buyback" | "partial-sale" | "repayment" | "settled" | "checkout-wait" |
  "queue-question" | "queue-answer" | "queue-moved" | "just-enough" | "spent-all";

export function unattendedCheckout(state:Pick<GameState,"shopLayout"|"employees">,
  position:{x:number;z:number}):boolean{
  return !isAtCounterStaffDock(state.shopLayout,position)&&
    !state.employees.some(e=>e.job?.task==="cashier"&&e.status==="ready");
}

/** Invoked only for the transition into the existing paid visitor set. */
export function paymentLine(state:GameState,id:string):CustomerBarkKind{
  const receipt=currentShopVisitEvents(state.events,state.day,id);
  if(receipt.some(e=>e.type==="debt-repayment"&&(e.repaidGold??0)>0))
    return state.shopDebts.some(d=>d.heroId===id&&d.outstandingGold>0)?"repayment":"settled";
  return state.adventurers.some(h=>h.id===id&&h.gold===0)?"spent-all":"paid";
}

export interface CustomerBarkContext {
  readonly heroId: string;
  readonly role: VisitorRole;
  readonly kind: CustomerBarkKind;
  readonly itemId?: ItemId | null;
  readonly gold?: number;
  readonly visit?:number;
  readonly traits?:readonly TraitId[];
  readonly repeatCredit?:boolean;
}

export function customerThought(kind:CustomerBarkKind):boolean{
  return kind==="queue-moved"||kind==="just-enough"||kind==="partial-sale"||kind==="no-need";
}

export function customerBark(context:CustomerBarkContext):string {
  const {kind,role,traits=[],itemId}=context;
  const item=ITEMS.find(i=>i.id===itemId)?.name??"supplies";
  const price=ITEMS.find(i=>i.id===itemId)?.salePrice;
  const choose=(...choices:string[])=>phrasing({id:context.heroId,traits},kind,context.visit??0,choices);
  const quiet=traits.includes("quiet");
  switch(kind){
    case "order-pickup":return quiet?"My order. Thanks.":choose(
      "There’s my "+item+". Now to pay.","You set this aside for me? Thanks, Galvik.");
    case "restock":return itemId&&isForgeOutput(itemId)?choose(
      "Could you make me a "+item+"?","Galvik, can you put a "+item+" aside for me?"):choose("Any "+item+" left back there?","I can pay. Just need "+item+".");
    case "credit-request":return itemId==="bread"?choose("Could you put a loaf on my tab?","I’m short. Just the bread?"):
      choose("Could you put "+item+" on my tab?","I’m a little short. Any chance of credit?");
    case "pickup":return quiet?item+". Good.":choose(
      role==="healer"?"Good. "+item+" might keep someone standing.":role==="tank"?
        "I can use that "+item+" on the front line.":"This "+item+" had better be worth carrying.",
      "Got the "+item+". Better pay before the merchant bites.");
    case "paid":return quiet?"Thank you.":choose("There’s your gold. Try not to count it twice.","Pleasure doing business.");
    case "credit-granted":return context.repeatCredit?choose("That’s another line under my name.","I know what I already owe you."):
      choose("Thanks for trusting me.","Put it under my name.");
    case "unserved":return choose("No "+item+"? I’ll take my chances.","Still no "+item+". I’m done waiting.");
    case "refused":return choose("No credit. Understood.","Keep your ledger. I’m leaving.");
    case "no-need":return choose("Packed and ready. Good.","For once, I get to keep my money.");
    case "used-gear":return itemId==="staff"||itemId==="forged-staff"?
      choose("Interested in a secondhand staff?","What’ll you give me for the staff?"):"Want to buy my "+item+"?";
    case "buyback":return itemId==="iron-ore"?choose("Buying iron today?","I’ve got ore. Got any coin?"):
      itemId==="coal"?choose("What’s coal worth today?","Got some coal to sell.") :
      choose("I’ve got something to sell.","What’ll you give me for this?");
    case "partial-sale":return choose("Still a fair bit to carry.","Well, the bag’s a little lighter.");
    case "repayment":return choose("A little off the old debt, too.","There’s some for the tab.");
    case "settled":return choose("Go on. Cross my name out.","There. We’re square.");
    case "checkout-wait":return quiet?"Hello?":choose("Hello? Anyone taking money today?","Is there a bell I’m supposed to ring?");
    case "queue-question":return "Have you been waiting long?";
    case "queue-answer":return quiet?"Long enough.":choose("I was young when I got here.","I’ve lost count.");
    case "queue-moved":return choose("Progress. A whole step.","One place closer.");
    case "just-enough":return price+" gold. Just enough.";
    case "spent-all":return choose("There goes every coin I had.","Well, that’s my purse empty.");
  }
}

export function customerBarkPriority(kind:CustomerBarkKind):number {
  if(kind==="settled"||kind==="repayment"||kind==="queue-answer")return 5;
  if(["paid","spent-all","credit-granted","checkout-wait","queue-question","buyback"].includes(kind))return 4;
  if(["partial-sale","just-enough","unserved","refused"].includes(kind))return 3;
  if(kind==="order-pickup"||kind==="credit-request"||kind==="restock"||kind==="used-gear")return 3;
  return kind==="pickup"?2:1;
}
