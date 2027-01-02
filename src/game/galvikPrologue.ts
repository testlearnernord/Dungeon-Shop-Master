/** Presentation time only. Day 1 is held until the camera is back at spawn.
 * There is one timeline for the voice edit, the cast and the captions. */
export const PROLOGUE_SECONDS=106.6;
export const lines=[
  [0.55,3.05,"Tettel, mind the shop, will you?","Galvik"],
  [3.36,4.35,"How long?","Tettel"],
  [4.65,7.62,"I’ll be back before that burns down.","Galvik"],
  [9.05,10.36,"After you.","Alric"],
  [14.7,16.05,"You all right?","Alric"],
  [16.31,18.42,"I’m all right. Come in.","Galvik"],
  [21.72,23.36,"Easy. He works here.","Galvik"],
  [23.55,24.59,"Oh. Sorry.","Alric"],
  [24.8,26.06,"Four gold, please.","Tettel"],
  [26.42,29.03,"Could I pay you on the way back up?","Alric"],
  [29.54,30.55,"Name?","Galvik"],
  [30.75,32.87,"Alric. With a C.","Alric"],
  [34,39.27,"Well, love. I thought if somebody held it open for me…","Galvik"],
  [40.32,43.44,"I miss walking home with you.","Galvik"],
  [44.46,49.05,"I still reckon there’s something down there that’ll break this curse.","Galvik"],
  [49.55,52.74,"Did you ask him about the seal?","Tettel"],
  [53.12,55.68,"I’ll ask when he gets back.","Galvik"],
  [57.71,59.32,"Alric, behind you!","Galvik"],
  [59.85,62.24,"Mind the bloody spikes!","Galvik"],
  [66.14,67.26,"Tettel?","Galvik"],
  [67.61,71.94,"Will you go and get him? First floor, by the spikes.","Galvik"],
  [79.22,80.99,"Left. Go left.","Galvik"],
  [81.42,83.8,"He can’t hear you, boss.","Tettel"],
  [84.17,85.04,"I know.","Galvik"],
  [92.57,95.01,"What was his name, boss?","Tettel"],
  [95.65,96.82,"Alric.","Galvik"],
  [97.57,98.95,"With a C.","Galvik"],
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
  // Nine story beats. Inserts follow the rolling glass, the name in ink
  // and the same name being cut into wood.
  {at:0,id:"promise",from:[-.34,.68,.79,0,.24,0,.82],to:[-.26,.57,.62,0,.26,0,.84],shade:"fire",fade:1.04},
  {at:8,id:"threshold",from:[-4.1,1.68,7.15,-3.86,1.57,11.7,.89],to:[-4.14,1.63,9.98,-4.06,1.34,11.9,1.11],arc:.12,fade:.66},
  {at:19,id:"glass",from:[-3.68,.22,-2.14,-4.21,.17,-3.38,.83],to:[-3.64,.35,-3.03,-4.09,.22,-4.05,.8],fade:.38},
  {at:21.35,id:"shop",from:[-4.25,1.64,-2.18,-4.25,1.35,-4.57,1.01],to:[-4.42,1.44,-2.69,-4.04,1.34,-4.65,.96],arc:.23,fade:.38},
  {at:29.25,id:"credit",from:[-5.06,1.84,-4.68,-4.3,.96,-4.65,.78],to:[-4.74,1.58,-4.74,-4.3,.96,-4.74,.65],shade:"fire",fade:.35},
  {at:33,id:"contract",from:[-1.76,2.1,-8.49,-2.28,1.16,-9.15,.74],to:[-1.94,1.95,-8.54,-2.28,1.16,-9.15,.73],shade:"fire",fade:.45},
  {at:36.55,id:"portrait",from:[-1.45,1.37,-8.19,-.9,1.5,-11.99,.84],to:[-1.08,1.91,-9.8,-.84,1.79,-11.95,.72],arc:.22,fade:.71},
  {at:44,id:"stairs",from:[-1.08,1.91,-9.8,-.84,1.79,-11.95,.72],to:[-.86,1.52,-12.1,-.85,.1,-15,.83],fade:.28},
  {at:47.78,id:"forge",from:[-2.38,-2.68,-25.34,-4,-3.53,-28.54,.8],to:[-1.91,-2.53,-27.07,-3.64,-3.31,-28.54,.87],shade:"fire",fade:.66},
  {at:50.32,id:"table",from:[-1.45,-2.61,-28.21,0,-3.48,-33,.99],to:[.12,-2.12,-32.1,0,-3.47,-33,.72],arc:-.06,shade:"ice",fade:.75},
  {at:56,id:"trap",from:[-1,3.75,-6.8,-1.7,.78,0,.8],to:[2.3,2.82,-5.7,2.3,.77,0,.78],fade:.62,shade:"ice"},
  {at:66,id:"call",from:[0,-2.33,-30.63,-.85,-3.1,-20,.9],to:[-.84,-2.73,-23.53,-.85,-2.61,-18,.9],fade:.69},
  {at:72,id:"tettel",from:[-7.15,1.31,4.52,-4,.69,5.45,.86],to:[-7.29,.89,-3.23,-4,.68,-1.85,.81],shade:"fire",fade:1.04},
  {at:78,id:"wall",from:[-1.1,4.35,-7.2,1.5,.75,0,.86],to:[-.2,3.32,-6.7,-.9,.92,0,.87],shade:"violet",fade:.87},
  {at:91,id:"grave",from:[3.61,-2.88,-29.77,5.53,-3.16,-31.44,.82],to:[4.8,-3.05,-30.22,5.54,-3.31,-31.21,.8],shade:"fire",fade:1.1},
  {at:96.86,id:"marker",from:[5.6,-2.93,-30.1,5.5,-3.54,-30.67,.71],to:[5.53,-3.12,-30.26,5.5,-3.54,-30.67,.78],shade:"fire",fade:.44},
  {at:102.15,id:"home",from:[-2.7,2.49,-2.4,-.14,1.94,6.5,.9],to:[0,1.7,-4.6,0,1.7,0,.8],arc:.39,fade:1.1},
];
const accents=[
  [8.14,"portal-lock"],[10.68,"hero-step"],[11.57,"binding-taut"],[12.98,"curse-recoil"],
  [13.82,"timber-strain"],[19.15,"copper-roll"],[22.01,"hero-attack"],[30.63,"forge-leather"],
  [44.34,"timber-strain"],[58.78,"shield-parry"],[62.22,"hero-death"],[72.37,"curse-drag"],
  [85.51,"wall-raise"],[97.11,"forge-leather"],[98.84,"forge-leather"],
  [102.86,"hero-step"],[103.9,"hero-step"],[104.95,"hero-step"],
] as const;
export function prologueAccent(previous:number,t:number){
  return accents.find(([at])=>previous<at&&t>=at&&t-at<.38)?.[1];
}

const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const ease=(t:number)=>t*t*(3-2*t);

// Keep the score down between replies. Only release it for a longer action beat.
const exchanges:{start:number;end:number}[]=[];
for(const [start,end] of lines){
  const last=exchanges.at(-1);
  if(last&&start-last.end<1.6)last.end=end;
  else exchanges.push({start,end});
}
export function prologueMusicGain(t:number,playing:boolean){
  if(!playing)return 1;
  for(const {start,end} of exchanges){
    if(t<start-.55)break;
    if(t>end+.9)continue;
    // The original "Well, love" starts just before the caption.
    const distance=Math.max((start-.2-t)/.35,(t-end-.1)/.8);
    return .52+.48*ease(clamp(distance));
  }
  return 1;
}

export function prologueFrame(time:number,reduced=false){
  const t=Math.max(0,Math.min(time,PROLOGUE_SECONDS));
  let index=0;
  while(index+1<shots.length&&t>=shots[index+1].at)index++;
  const shot=shots[index],next=shots[index+1];
  const elapsed=t-shot.at,left=(next?.at??PROLOGUE_SECONDS)-t;
  const phase=elapsed/(elapsed+left);
  // Let the portrait clear its swing before the lens enters the stairwell.
  const u=shot.id==="stairs"?(reduced?0:ease(clamp((elapsed-1.68)/2.1))):
    reduced ? .5 : shot.id==="threshold"?
    ease(clamp(elapsed/3.6))-.75*ease(clamp((elapsed-4.85)/.98)):ease(phase);
  const mix=(i:number)=>shot.from[i]+(shot.to[i]-shot.from[i])*u;
  const bow=(shot.arc??0)*4*u*(1-u);
  const line=lines.find(([start,end])=>t>=start&&t<end);
  // Close on the moving outgoing camera, then open from the same colour.
  const enter=1-ease(clamp(elapsed/(index?shot.fade/2:shot.fade)));
  const exit=next?1-ease(clamp(left/(next.fade/2))):0;
  const fade=Math.max(enter,exit);
  return {id:shot.id,phase,shade:shot.shade,x:mix(0)+bow,y:mix(1),z:mix(2),
    aimX:mix(3),aimY:mix(4),aimZ:mix(5),fov:reduced&&shot.id==="tettel"?1.24:mix(6),
    fade,speaker:line?.[3]??"",speechTime:line?t-line[0]:0,caption:line?.[2]??"",captionAlpha:line?clamp(Math.min(t-line[0],line[1]-t)*8):0,
    title:ease(clamp(Math.min((t-99.65)/1.2,(106.15-t)/1.9))),matte:ease(clamp((PROLOGUE_SECONDS-t)/2)),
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
