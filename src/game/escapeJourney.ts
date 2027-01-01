/** Only the existing attempt count is persisted. Keep the original three
 * in order so an adventurer who has just seen the valley gets the hatch. */
export const journeys=["choices","leash","daylight","trapdoor","ferry","wake"] as const;
export type Journey=typeof journeys[number];
export function journeyAt(attempt:number){return journeys[attempt%journeys.length];}

export const clamp01=(n:number)=>Math.min(1,Math.max(0,n));
export function ease(t:number,from:number,to:number){
  const u=clamp01((t-from)/(to-from));
  return u*u*(3-2*u);
}

/** Seconds from the latch giving way. A landing 7.6 m below the shop
 * floor, a blink on the flags, then two brief glimpses of the journey. */
export const DROP=7.6;
export const IMPACT=.24+Math.sqrt(2*(DROP+1.35)/9.81);
export function rescueBeat(t:number){
  const falling=t<IMPACT;
  const shop=t>=7.7;
  const light=falling?1:
    ease(t,IMPACT+1,IMPACT+1.68)*(1-ease(t,3.54,3.95))+
    ease(t,4.14,4.56)*(1-ease(t,7.12,7.66))+
    ease(t,7.82,8.35)*(1-ease(t,10.48,11.23));
  const phase=falling?"fall":light<=0?"blackout":shop?"shop":t<4?"entrance":"drag";
  return {phase,shop,blackout:1-light,done:t>=11.6,
    drop:Math.min(DROP+1.35,4.905*Math.max(0,t-.24)**2),
    pitch:ease(t,.06,.55)*1.12-ease(t,.62,IMPACT)*2.22};
}
