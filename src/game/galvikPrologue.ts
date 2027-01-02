/** Shot times follow the accents of the existing Reimagined shop track.
 * Coordinates use shop or crypt metres in the New Game scene. No path
 * moves a player, opens a door or asks the simulation to advance. */
export const PROLOGUE_SECONDS=106.6;
// The continuous narration still supplies the clock. Hold only the two
// superseded passages silent until the replacement take is recorded.
export function prologueVoiceGap(seconds:number){
  return seconds>=9.05&&seconds<15.23||seconds>=99.72;
}
export const lines=[
  [.98,2.18,"Well, love,"],
  [3.02,5.83,"I finally got a foot out the door this morning."],
  [6.5,8.8,"The curse hauled me back, of course."],
  [9.4,11.3,"I told Tettel I’d be back"],
  [12.4,14.25,"before the candle burned out."],
  [15.74,20.54,"You did say, “Galvik, read the small print.”"],
  [21.32,22.2,"Oh, I read it."],
  [22.85,24.07,"A shop of my own."],
  [24.6,27.56,"Customers for all eternity."],
  [28.55,30.9,"I thought they meant the customers."],
  [32.13,34.35,"I’d give the whole bloody place"],
  [34.9,38.2,"for one more walk home with you."],
  [38.95,42.71,"If there’s a way to break this curse, it’s down there."],
  [43.2,47.58,"And I can’t go, so I need these fools alive."],
  [48.2,52.25,"I sell them bread, a good blade, a bit of medicine."],
  [52.89,54.77,"On credit, if I must."],
  [55.6,56.48,"See that lad?"],
  [57.15,58.8,"Still owes me for the…"],
  [58.94,61.25,"Mind the bloody spikes!"],
  [62.33,62.93,"Ah."],
  [63.9,67.18,"Tettel, drag him round the back, will you?"],
  [67.91,69.43,"I’ve just done the floor."],
  [70.62,72.89,"Here’s the strange thing, love."],
  [73.72,77.57,"This table’s given me a power over the dungeon."],
  [78.14,81.97,"I can’t make a man turn left…"],
  [82.68,85.61,"but I can put a wall on his right."],
  [86.4,87.05,"There."],
  [88.09,89.65,"That one might make it."],
  [91.3,91.98,"Hear that?"],
  [93.31,94.82,"Our first customer."],
  [96.25,99.07,"Oh, don’t look at me like that."],
  [100.37,103.05,"Leave a light on for me, love."],
] as const;

type Pose=readonly [x:number,y:number,z:number,lookX:number,lookY:number,lookZ:number,fov:number];
interface Shot {
  at:number;id:string;from:Pose;to:Pose;
  /** Horizontal bow of the dolly path, measured at its midpoint. */
  arc?:number;
  shade?:"violet"|"fire"|"ice";
  /** Duration of the eased dip spanning this cut. */
  fade:number;
}
export const shots:readonly Shot[]=[
  {at:0,id:"threshold",from:[-1.6,2.38,-1.7,-3.6,1.66,6.6,.79],to:[-3.98,1.15,4.44,-4,1.52,10.7,.67],arc:-.53,fade:1.55},
  {at:8.52,id:"promise",from:[-.39,.58,.85,0,.27,0,.78],to:[-.13,.436,.716,0,.27,0,.72],arc:.05,shade:"fire",fade:1.55},
  {at:14.74,id:"credit",from:[-1.08,1.97,-8.32,-2.14,1.09,-9.26,.77],to:[-1.9,1.61,-8.56,-2.22,1.08,-9.34,.66],arc:.1,shade:"fire",fade:1.94},
  {at:21.78,id:"shop",from:[-4.1,2.46,5.23,-1.3,1.4,-5.7,.9],to:[-2.27,1.41,-1.41,-3.98,1.29,-4.66,.72],arc:.44,fade:1.66},
  {at:29.81,id:"portrait",from:[-1.45,1.37,-8.19,-.9,1.5,-11.99,.84],to:[-1.08,1.91,-9.8,-.84,1.79,-11.95,.72],arc:.22,fade:2.28},
  {at:38.44,id:"table",from:[-1.42,-2.37,-29.47,0,-3.48,-33,.78],to:[.07,-1.28,-32.31,0,-3.47,-33,.58],arc:.23,shade:"ice",fade:2.55},
  {at:47.8,id:"forge",from:[-2.38,-2.68,-25.34,-4,-3.53,-28.54,.73],to:[-3.54,-2.72,-26.75,-4,-3.24,-28.38,.68],arc:.17,shade:"fire",fade:1.95},
  // Trap and wall lenses are expressed in the crypt's own coordinates.
  {at:54.9,id:"trap",from:[-1,3.75,-6.8,-1.7,.78,0,.8],to:[2.3,2.82,-5.7,2.3,.77,0,.78],fade:1.75,shade:"ice"},
  {at:63.28,id:"tettel",from:[-7.15,1.31,4.52,-4,.69,5.45,.86],to:[-7.29,.89,-3.23,-4,.68,-1.85,.81],shade:"fire",fade:1.78},
  {at:70.12,id:"catacombs",from:[.12,-2.5,-32.16,.04,-3.49,-33,.76],to:[.31,-3.07,-32.68,.31,-3.50,-32.87,.69],arc:.08,shade:"violet",fade:1.92},
  {at:77.88,id:"wall",from:[-1.1,4.35,-7.2,1.5,.75,0,.86],to:[-.2,3.32,-6.7,-.9,.92,0,.87],shade:"violet",fade:1.8},
  {at:90.16,id:"footsteps",from:[-4.03,.38,6.58,-4,1.32,11.52,.77],to:[-4.24,1.5,2.28,-4,1.59,9,.81],fade:1.78},
  {at:96.66,id:"home",from:[-2.7,2.49,-2.4,-.14,1.94,6.5,.9],to:[0,1.7,-4.6,0,1.7,0,.8],arc:.39,fade:2.46},
];
// Drop stale one-shots on a slow frame. A pause never replays an impact.
const accents=[
  [49.8,"forge-hammer"],[52.32,"forge-hammer"],[57.4,"shield-parry"],
  [60.91,"hero-death"],[83.62,"wall-raise"],
  [90.5,"hero-step"],[92,"hero-step"],[93,"hero-step"],
] as const;
export function prologueAccent(previous:number,t:number){
  return accents.find(([at])=>previous<at&&t>=at&&t-at<.38)?.[1];
}

const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const ease=(t:number)=>t*t*(3-2*t);
export function prologueFrame(time:number,reduced=false){
  const t=Math.max(0,Math.min(time,PROLOGUE_SECONDS));
  let index=0;
  while(index+1<shots.length&&t>=shots[index+1].at)index++;
  const shot=shots[index],next=shots[index+1];
  const elapsed=t-shot.at,left=(next?.at??PROLOGUE_SECONDS)-t;
  const phase=elapsed/(elapsed+left);
  const u=reduced ? .5 : ease(phase);
  const mix=(i:number)=>shot.from[i]+(shot.to[i]-shot.from[i])*u;
  const bow=(shot.arc??0)*4*u*(1-u);
  const line=lines.find(([start,end])=>t>=start&&t<end);
  // Close on the moving outgoing camera, then open from the same colour.
  const enter=1-ease(clamp(elapsed/(index?shot.fade/2:shot.fade)));
  const exit=next?1-ease(clamp(left/(next.fade/2))):0;
  const fade=Math.max(enter,exit);
  return {id:shot.id,phase,shade:shot.shade,x:mix(0)+bow,y:mix(1),z:mix(2),
    aimX:mix(3),aimY:mix(4),aimZ:mix(5),fov:reduced&&shot.id==="tettel"?1.24:mix(6),
    fade,caption:line?.[2]??"",captionAlpha:line?clamp(Math.min(t-line[0],line[1]-t)*8):0,
    title:ease(clamp(Math.min((t-99.3)/2,(106.15-t)/1.9))),matte:ease(clamp((PROLOGUE_SECONDS-t)/2)),
    fraction:t/PROLOGUE_SECONDS};
}

/** The voice is the master clock, including while it buffers. When it
 * ends or the viewer turns it off, continue from the same instant. */
export class PrologueTime {
  seconds=0;
  private last:number|null=null;
  suspend(){this.last=null;}
  sample(now:number,voice:number|null){
    const dt=this.last===null?0:Math.max(0,(now-this.last)/1000);
    this.last=now;
    this.seconds=voice!==null&&Number.isFinite(voice)?Math.max(this.seconds,voice):this.seconds+dt;
    return this.seconds;
  }
}

/** The clear colour is RGB 14/11/10. A bright clock and a couple of
 * torches can pass a simple brightness test even with no room at all. */
export function hasRoomPicture(rgba:Uint8ClampedArray):boolean{
  const columns=[0,0,0,0];
  for(let i=0;i<rgba.length;i+=4){
    if(rgba[i+3]&&rgba[i]+rgba[i+1]+rgba[i+2]>62)columns[Math.floor((i/4%24)/6)]++;
  }
  return columns.filter(n=>n>=16).length>=3;
}
