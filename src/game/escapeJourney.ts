/** The existing attempt count selects the room. Keep the original visits
 * in order so an adventurer who has just seen the valley gets the hatch. */
export const journeys=["choices","leash","daylight","trapdoor","ferry","wake","market",
  "table","retirement","replacement","stairs","lastCustomer","mimic","well","boot","penny","ghoul","glass","credits","home"] as const;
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

/** Release, contact and depth come from the same clock for both shafts.
 * The well starts at the apex of a vault, the hatch ends at floor level. */
export function shaftMotion(release:number,travel:number){
  const impact=release+Math.sqrt(2*travel/9.81);
  return {release,travel,impact,sample(time:number){
    const elapsed=Math.max(0,time-release);
    const landed=time>=impact;
    const drop=landed?travel:9.81*elapsed*elapsed/2;
    return {drop,depth:drop/travel,landed};
  }};
}
export const DROP=42;
export const hatchFall=shaftMotion(.26,DROP+1.4);
export const IMPACT=hatchFall.impact;
export const WELL_HEIGHT=36,VAULT=1.18;
export const wellFall=shaftMotion(.49,WELL_HEIGHT+VAULT);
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
    ...hatchFall.sample(t)};
}

// Seconds on the road, starting at the first hoofbeats under the title.
// The recording has 1.15 s of lead-in and a pause after "Hey".
export const CART_VOICE=12.25, CART_END=20;
export function cartBeat(time:number,reduced=false){
  const voice=time-CART_VOICE;
  const phase=time<2.86?"title":voice<1.09?"cart":time<16.1?"awake":"grin";
  const blink=reduced?0:.78*ease(time,4.41,4.78)*(1-ease(time,4.82,5.63));
  const mouth=(centre:number,width:number)=>Math.max(0,1-Math.abs(voice-centre)/width);
  return {phase,done:time>=CART_END,flashColor:"#000",
    blackout:Math.min(1,1-ease(time,2.95,6.32)+blink+ease(time,18.96,19.82)),
    caption:phase==="title"?"Bethesda presents…":phase==="awake"?"Ralof: Hey, you’re finally awake.":"",
    jaw:Math.max(.52*mouth(1.28,.19),.29*mouth(2.33,.16),.64*mouth(2.57,.16),
      .37*mouth(2.78,.16),.26*mouth(2.93,.12),.65*mouth(3.13,.19)),
    change:ease(time,16.12,17.92),lean:ease(time,15.4,18.53)};
}

// In seconds from the start of each exchange. Allow quiet walking between
// conversations. Galvik only answers the invitation back at the portrait.
export const homeLines={
  lane:[[.15,1.98,true,"Who locked up?"],[2.25,5.63,false,"Tettel. Gave him the key and everything."]],
  bread:[[.25,2.52,true,"Did you go back and check?"],[3.18,4.2,false,"Once."],
    [5.1,8.52,false,"I didn’t go in. I just tried the door."],
    [9.08,10.96,true,"And was it locked?"],[11.52,13.43,false,"Course it was."]],
  slow:[[.29,2.52,true,"How much bread did you have?"],[2.87,3.98,false,"A bit."],
    [4.42,7.27,true,"My thumb went straight through that loaf."],
    [7.85,9.33,false,"I missed dinner."],[9.91,13.94,true,"Come home for it, then. It’s only down the road."]],
  hand:[[.63,1.55,true,"Here."],[2.65,7.25,true,"Leave him the key tomorrow. We’ll go the long way round."]],
  tomorrow:[[.46,2.48,false,"I’d like that."]],
} as const;
export type Exchange=keyof typeof homeLines;
export function homeSpeech(exchange:Exchange,t:number){
  const line=homeLines[exchange].find(([a,b])=>t>=a&&t<b);
  if(!line)return {caption:"",jaw:0};
  const [a,b,her,words]=line;
  const elapsed=t-a;
  const syllables=Math.max(.02,.23+.165*Math.sin(24*elapsed)+.18*Math.sin(elapsed*35));
  return {caption:(her?"":"Galvik: ")+words,speechTime:her?elapsed:undefined,jaw:her?syllables*ease(t,a,a+.13)*(1-ease(t,b-.22,b)):0};
}
