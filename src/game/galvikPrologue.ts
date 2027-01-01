/** Shot times follow the accents of the existing Reimagined shop track.
 * All coordinates are metres in the unmodified New Game shop. No path
 * moves a player, opens a door or asks the simulation to advance. */
export const PROLOGUE_SECONDS=96.45;
export const lines=[
  [1.40,4.21,"I tried the door again this morning, love."],
  [4.32,8.98,"Got one foot out before the curse dragged me back behind the counter."],
  [9.47,13.21,"So, if you happen to see a left boot out there…"],
  [13.42,14.88,"it’s mine."],
  [16.03,18.86,"You know, I can still hear you saying,"],
  [18.96,22.09,"“Galvik, read the small print.”"],
  [22.57,26.61,"But they offered me a shop with a never-ending supply of customers,"],
  [26.64,28.44,"and all I could think was…"],
  [28.53,30.96,"how much shall I charge for bread?"],
  [32.06,36.16,"I’d give the whole bloody place for one more walk home with you."],
  [37.29,40.81,"Trouble is, if there’s a way to break this curse,"],
  [40.90,43.82,"it’s buried somewhere down in that dungeon."],
  [44.34,47.26,"And since I can’t go looking for it myself,"],
  [47.39,51.83,"I’ve got to keep these poor bastards alive long enough to find it."],
  [53.01,56.89,"So I sell them food, medicine, a decent blade."],
  [57.09,59.72,"If they’re short, I let them owe me."],
  [59.99,62.12,"Tettel reckons I’m going soft."],
  [62.25,65.50,"Well, he’s the one who has to fetch the bodies."],
  [65.56,68.79,"You’d think he’d appreciate the lighter workload."],
  [69.56,72.79,"From down here I can follow every step they take."],
  [72.91,75.16,"I can’t make a man turn left…"],
  [75.35,77.57,"but I can put a wall on his right."],
  [78.24,79.48,"Hang on."],
  [80.03,81.29,"Hear that?"],
  [81.82,83.85,"Our first customer."],
  [86.49,88.82,"Oh, don’t look at me like that, love."],
  [89.00,92.56,"One of us has to pay for a new pair of boots."],
] as const;

type Pose=readonly [x:number,y:number,z:number,lookX:number,lookY:number,lookZ:number,fov:number];
interface Shot {
  at:number;id:string;from:Pose;to:Pose;
  /** Horizontal bow of the dolly path, measured at its midpoint. */
  arc?:number;
  shade?:"violet"|"fire"|"ice";
  /** Seconds of overlap with the held end of the preceding shot. */
  dissolve:number;
}
export const shots:readonly Shot[]=[
  {at:0,id:"threshold",from:[-1.6,2.38,-1.7,-3.6,1.66,6.6,.79],to:[-3.98,1.15,4.44,-4,1.52,10.7,.67],arc:-.53,dissolve:1.55},
  {at:14.33,id:"credit",from:[-1.08,1.97,-8.32,-2.14,1.09,-9.26,.77],to:[-1.9,1.61,-8.56,-2.22,1.08,-9.34,.66],arc:.1,shade:"fire",dissolve:1.94},
  {at:21.78,id:"shop",from:[-4.1,2.46,5.23,-1.3,1.4,-5.7,.9],to:[-2.27,1.41,-1.41,-3.98,1.29,-4.66,.72],arc:.44,dissolve:1.66},
  {at:29.81,id:"portrait",from:[-1.45,1.37,-8.19,-.9,1.5,-11.99,.84],to:[-1.08,1.91,-9.8,-.84,1.79,-11.95,.72],arc:.22,dissolve:2.28},
  {at:38.44,id:"table",from:[-1.42,-2.37,-29.47,0,-3.48,-33,.78],to:[.07,-1.28,-32.31,0,-3.47,-33,.58],arc:.23,shade:"ice",dissolve:2.55},
  {at:51.39,id:"forge",from:[-2.38,-2.68,-25.34,-4,-3.53,-28.54,.73],to:[-3.54,-2.72,-26.75,-4,-3.24,-28.38,.68],arc:.17,shade:"fire",dissolve:1.95},
  {at:58.80,id:"tettel",from:[-1.02,-3.15,-21.59,.08,-3.3,-24,.72],to:[.25,-2.88,-22.69,.015,-3.04,-24,.71],arc:.24,shade:"fire",dissolve:1.78},
  {at:68.06,id:"catacombs",from:[.48,-2.72,-32.37,.03,-3.49,-33,.73],to:[-.31,-3.1,-32.56,.05,-3.49,-33.1,.68],arc:.12,shade:"ice",dissolve:1.92},
  {at:77.94,id:"footsteps",from:[-4.03,.38,6.58,-4,1.32,11.52,.77],to:[-4.24,1.5,2.28,-4,1.59,9,.81],dissolve:1.78},
  {at:85.35,id:"home",from:[-2.7,2.49,-2.4,-.14,1.94,6.5,.9],to:[0,1.7,-4.6,0,1.7,0,.8],arc:.39,dissolve:2.46},
];
// Drop stale one-shots on a slow frame. A pause never replays an impact.
const accents=[
  [55.11,"forge-hammer"],[56.83,"forge-hammer"],
  [77.95,"hero-step"],[79.33,"hero-step"],[81.18,"hero-step"],[81.70,"hero-step"],
] as const;
export function prologueAccent(previous:number,t:number){
  return accents.find(([at])=>previous<at&&t>=at&&t-at<.24)?.[1];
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
  const dissolve=1-ease(clamp(elapsed/shot.dissolve));
  return {id:shot.id,shade:shot.shade,x:mix(0)+bow,y:mix(1),z:mix(2),
    aimX:mix(3),aimY:mix(4),aimZ:mix(5),fov:mix(6),
    dissolve,remaining:left,caption:line?.[2]??"",captionAlpha:line?clamp(Math.min(t-line[0],line[1]-t)*8):0,
    title:ease(clamp(Math.min((t-89.3)/2,(95.9-t)/1.9))),matte:ease(clamp((PROLOGUE_SECONDS-t)/2)),
    fraction:t/PROLOGUE_SECONDS};
}

/** Prefer a running media playhead. If playback is unavailable, stalls or
 * jumps, finish on foreground time rather than making audio a gate. */
export class PrologueTime {
  seconds=0;
  private last:number|null=null;
  private stalled=0;
  private fallback=false;
  suspend(){this.last=null;}
  sample(now:number,media:number|null){
    const dt=this.last===null?0:Math.max(0,(now-this.last)/1000);
    this.last=now;
    if(!this.fallback&&media!==null&&Number.isFinite(media)&&media>=this.seconds&&media<this.seconds+dt+1){
      if(media>this.seconds){this.seconds=media;this.stalled=0;}
      else this.stalled+=dt;
      if(this.stalled<.65)return this.seconds;
      this.fallback=true;
    }
    this.seconds+=dt;
    return this.seconds;
  }
}

/** A clear buffer with a few bright torches is not a room. Count painted
 * area, not average brightness. The cave clear colour is RGB 14/11/10. */
export function hasRoomPicture(rgba:Uint8ClampedArray):boolean{
  let painted=0;
  for(let i=0;i<rgba.length;i+=4){
    if(rgba[i+3]&&rgba[i]+rgba[i+1]+rgba[i+2]>62)painted++;
  }
  return painted>rgba.length/4*.16;
}
