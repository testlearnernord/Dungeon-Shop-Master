import type {LiveFloorFight} from "./liveFloorSpectator.ts";

/** One compact, immutable display roster. Arena positions, actions, RNG and
 * projectiles are deliberately not sampled. Slots stay stable after a death. */
export function dioramaRoster(fight:LiveFloorFight){
  const current=new Map(fight.frame.actors.map(actor=>[actor.id,actor.hp]));
  return (["heroes","monsters"] as const).flatMap(team=>{
    const cast=fight.actors.filter(a=>a.team===team).sort((a,b)=>
      Number(a.style==="ranged")-Number(b.style==="ranged")||
      Number(b.role==="tank")-Number(a.role==="tank")||a.id.localeCompare(b.id));
    const rows:typeof cast[]=[];
    for(const style of ["melee","ranged"] as const){
      const line=cast.filter(actor=>actor.style===style);
      for(let i=0;i<line.length;i+=3)rows.push(line.slice(i,i+3));
    }
    const columns=Math.max(1,...rows.map(row=>row.length));
    // A tile spans 2.5 world units. Keep duels near exploration size and
    // reserve room for shoulder width and a second rank in larger groups.
    const scale=Math.min(columns===1?.90:columns===2?.78:.64,1.14/Math.max(1,rows.length));
    const front=rows.length===1?.54:.32;
    return rows.flatMap((row,r)=>row.map((actor,column)=>{
      const side=team==="heroes"?-1:1;
      const hp=current.get(actor.id)??actor.hp;
      return {actor,hp,x:(column-(row.length-1)/2)*.74,
        z:side*(front+r*.60/Math.max(1,rows.length-1)),
        scale,
        heading:team==="heroes"?0:Math.PI};
    }));
  });
}

export function dioramaPhase(seconds:number,index:number):number{
  return (Math.max(0,seconds)*.83+index*.381)%1;
}

export function dioramaMotion(seconds:number,index:number,dead:boolean){
  if(dead)return {lunge:0,swing:0,lean:Math.PI/2};
  const cycle=dioramaPhase(seconds,index);
  const strike=Math.max(0,Math.sin(cycle*Math.PI*2))**3;
  return {lunge:strike*.12,swing:strike,lean:0};
}
