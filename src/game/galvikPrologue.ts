/** Shot times follow the accents of the existing Reimagined shop track.
 * All coordinates are metres in the unmodified New Game shop. No path
 * moves a player, opens a door or asks the simulation to advance. */
export const PROLOGUE_SECONDS=60.7;
export const lines=[
  [1.04,5.25,"Everyone who walks through that door is free to leave."],
  [5.92,7.94,"Except me."],
  [8.36,10.06,"Name’s Galvik."],
  [10.22,14.05,"I sell heroes what they need to make it home."],
  [14.43,16.57,"No gold? Sign here."],
  [16.79,19.12,"And do try to stay alive."],
  [20.12,24.01,"You’d have fed them for free, my love."],
  [24.53,26.86,"Tettel can mind the till."],
  [27.09,29.65,"Scares the tips right out of them."],
  [30.07,31.72,"They bring me ore."],
  [31.83,33.73,"I sell it back to them."],
  [33.82,35.04,"Sharpened."],
  [35.47,39.77,"On this table, I can watch them in the dungeon."],
  [40.31,42.66,"They choose their own path."],
  [42.83,44.99,"I just move the walls."],
  [45.42,47.13,"And when they fall,"],
  [47.24,51.05,"I send Tettel down to bring them home."],
  [51.92,53.79,"Footsteps."],
  [54.45,57.43,"Two loaves. Five herbs."],
  [57.7,59.68,"Let’s make a killing."],
] as const;

type Pose=readonly [x:number,y:number,z:number,lookX:number,lookY:number,lookZ:number,fov:number];
interface Shot {
  at:number;id:string;from:Pose;to:Pose;
  /** Horizontal bow of the dolly path, measured at its midpoint. */
  arc?:number;
  shade?:"violet"|"fire"|"ice";
  dip?:number;
}
export const shots:readonly Shot[]=[
  {at:0,id:"threshold",from:[-1.6,2.38,-1.7,-3.6,1.66,6.6,.79],to:[-3.98,1.18,4.27,-4,1.38,9.3,.73],arc:-.53,dip:.95},
  {at:5.68,id:"bound",from:[-.68,1.79,4.62,0,2,6.41,.63],to:[.42,2.15,2.86,0,2,6.41,.79],shade:"violet"},
  {at:8.16,id:"shop",from:[-4.1,2.46,5.23,-1.3,1.4,-5.7,.9],to:[-2.1,1.52,1.65,-3.26,1.4,-4.9,.78],arc:.44},
  {at:11.24,id:"register",from:[-2.58,1.44,-3.6,-4.18,1.12,-4.49,.74],to:[-3.36,1.17,-3.27,-4.35,1.13,-4.49,.65],arc:.15,shade:"fire"},
  {at:14.33,id:"credit",from:[-1.08,1.86,-8.67,-2.14,1.09,-9.26,.68],to:[-1.9,1.61,-8.56,-2.22,1.08,-9.34,.63],arc:.1,shade:"fire",dip:.33},
  {at:16.81,id:"portrait",from:[-1.45,1.37,-8.19,-.9,1.5,-11.99,.84],to:[-1.08,1.91,-9.8,-.84,1.79,-11.95,.72],arc:.22,dip:.38},
  {at:24.24,id:"tettel",from:[-1.02,-3.15,-21.59,.08,-3.3,-24,.72],to:[.25,-2.88,-22.8,.015,-3.04,-24,.67],arc:.24,shade:"fire",dip:.55},
  {at:29.81,id:"ore",from:[5.31,1.4,-3.52,6.1,.68,-5.8,.7],to:[6.23,.82,-4.01,6.12,.64,-5.8,.7]},
  {at:31.65,id:"forge",from:[-2.38,-2.68,-25.34,-4,-3.53,-28.54,.73],to:[-3.54,-2.72,-26.75,-4,-3.24,-28.38,.68],arc:.17,shade:"fire"},
  {at:35.35,id:"table",from:[-1.26,-2.19,-29.85,0,-3.48,-33,.75],to:[.07,-1.28,-32.31,0,-3.47,-33,.58],arc:.12,shade:"ice",dip:.21},
  {at:40.28,id:"catacombs",from:[.48,-2.92,-32.37,.03,-3.49,-33,.73],to:[-.31,-3.19,-32.58,.05,-3.49,-33.1,.64],arc:.12,shade:"ice"},
  {at:45.22,id:"fallen",from:[4.12,-2.95,-29.4,5.45,-3.53,-32.2,.72],to:[5.77,-3.18,-30.68,5.5,-3.5,-32.35,.67],arc:.21,dip:.39},
  {at:51.39,id:"footsteps",from:[-4.03,.22,6.58,-4,.56,10.82,.73],to:[-4.24,.78,3.8,-4,1.2,9,.81],dip:.44},
  {at:54.47,id:"home",from:[-2.7,2.49,-2.4,-.14,1.94,6.5,.9],to:[0,1.7,-4.6,0,1.7,0,.8],arc:.39,dip:.32},
];
// Drop stale one-shots on a slow frame. A pause never replays an impact.
const accents=[
  [31.72,"forge-hammer"],[33.08,"forge-hammer"],
  [51.41,"hero-step"],[51.84,"hero-step"],[53.85,"hero-step"],[54.29,"hero-step"],
] as const;
export function prologueAccent(previous:number,t:number){
  return accents.find(([at])=>previous<at&&t>=at&&t-at<.24)?.[1];
}

const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const ease=(t:number)=>t*t*(3-2*t);
export function prologueFrame(time:number,reduced=false){
  const t=clamp(time/PROLOGUE_SECONDS)*PROLOGUE_SECONDS;
  let index=0;
  while(index+1<shots.length&&t>=shots[index+1].at)index++;
  const shot=shots[index],next=shots[index+1];
  const elapsed=t-shot.at,left=(next?.at??PROLOGUE_SECONDS)-t;
  const phase=elapsed/(elapsed+left);
  const u=reduced ? .5 : shot.id==="home"?ease(phase):.45*phase+.55*ease(phase);
  const mix=(i:number)=>shot.from[i]+(shot.to[i]-shot.from[i])*u;
  const bow=(shot.arc??0)*4*u*(1-u);
  const line=lines.find(([start,end])=>t>=start&&t<end);
  const dip=(s:number,span=0)=>span?1-ease(clamp(s/span)):0;
  const darkness=Math.max(dip(elapsed,shot.dip),dip(left,next?.dip));
  return {id:shot.id,shade:shot.shade,x:mix(0)+bow,y:mix(1),z:mix(2),
    aimX:mix(3),aimY:mix(4),aimZ:mix(5),fov:mix(6),
    darkness,caption:line?.[2]??"",captionAlpha:line?clamp(Math.min(t-line[0],line[1]-t)*8):0,
    title:clamp(Math.min(t-54.5,59.65-t)*1.3),matte:clamp(PROLOGUE_SECONDS-t),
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
