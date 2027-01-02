/** The existing attempt count selects the room. Keep the original visits
 * in order so an adventurer who has just seen the valley gets the hatch. */
export const journeys=["choices","leash","daylight","trapdoor","ferry","wake","market",
  "table","retirement","replacement","stairs","lastCustomer","mimic","well"] as const;
export type Journey=typeof journeys[number];
export function journeyAt(attempt:number){return journeys[attempt%journeys.length];}

// One eligible visit in four per keepsake, offset by the campaign seed.
// A reload cannot reroll the visit or consume any simulation randomness.
export const HONEY_DROP=1, FORGET_ME_NOT=2;
export function keepsakeForVisit(seed:number,attempt:number){
  const cycle=Math.floor(attempt/journeys.length);
  const phase=(seed+cycle) & 3;
  const room=journeyAt(attempt);
  return room==="market"&&phase===0?HONEY_DROP:
    room==="retirement"&&phase===2?FORGET_ME_NOT:0;
}

export const clamp01=(n:number)=>Math.min(1,Math.max(0,n));
export function ease(t:number,from:number,to:number){
  const u=clamp01((t-from)/(to-from));
  return u*u*(3-2*u);
}

/** The latch releases before gravity takes over. Every picture and cue
 * below the hatch uses the same impact time, including slow frames. */
export const DROP=42;
export const RELEASE=.26;
export const IMPACT=RELEASE+Math.sqrt(2*(DROP+1.4)/9.81);
export const ARRIVAL=IMPACT+5.9;
export const GRIP=ARRIVAL+3.45;
export const SHOP_BLINK=GRIP+4.4;
export const RESCUE_END=SHOP_BLINK+4.35;

export function rescueBeat(t:number){
  const falling=t<IMPACT,shop=t>=SHOP_BLINK;
  const glimpse=(a:number,b:number)=>ease(t,a,a+.48)*(1-ease(t,b-.44,b));
  const light=falling?1:
    glimpse(IMPACT+2.9,ARRIVAL-.22)+glimpse(ARRIVAL,GRIP-.08)+
    glimpse(GRIP+.11,SHOP_BLINK-.15)+glimpse(SHOP_BLINK+.1,RESCUE_END-.36);
  const phase=falling?"fall":light<=0?"blackout":shop?"shop":t>=GRIP?"drag":t>=ARRIVAL?"arrival":"entrance";
  return {phase,shop,blackout:1-light,done:t>=RESCUE_END,
    drop:Math.min(DROP+1.4,4.905*Math.max(0,t-RELEASE)**2),
    pitch:ease(t,.06,.65)*1.23-ease(t,IMPACT-.86,IMPACT)*2.22};
}
