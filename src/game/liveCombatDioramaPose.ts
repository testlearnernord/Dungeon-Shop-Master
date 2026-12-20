import type {LiveFloorFight} from "./liveFloorSpectator.ts";

/** One compact, immutable display roster. Arena positions, actions, RNG and
 * projectiles are deliberately not sampled. Slots stay stable after a death. */
export function dioramaRoster(fight:LiveFloorFight){
  const current=new Map(fight.frame.actors.map(actor=>[actor.id,actor.hp]));
  return (["heroes","monsters"] as const).flatMap(team=>{
    const cast=fight.actors.filter(a=>a.team===team).sort((a,b)=>
      Number(a.style==="ranged")-Number(b.style==="ranged")||
      Number(b.role==="tank")-Number(a.role==="tank")||a.id.localeCompare(b.id));
    const columns=Math.min(3,Math.max(1,cast.length));
    const rows=Math.ceil(cast.length/columns);
    return cast.map((actor,i)=>{
      const row=Math.floor(i/columns),column=i%columns;
      const count=Math.min(columns,cast.length-row*columns);
      const side=team==="heroes"?-1:1;
      const hp=current.get(actor.id)??actor.hp;
      return {actor,hp,x:(column-(count-1)/2)*.69,
        z:side*(.35+row*.66/Math.max(1,rows-1)),
        scale:Math.min(.43,.64/columns*1.6,.68/Math.max(1,rows)),
        heading:team==="heroes"?Math.PI:0};
    });
  });
}

export function dioramaMotion(seconds:number,index:number,dead:boolean){
  if(dead)return {lunge:0,swing:0,lean:Math.PI/2};
  const cycle=(seconds*.83+index*.381)%1;
  const strike=Math.max(0,Math.sin(cycle*Math.PI*2))**3;
  return {lunge:strike*.12,swing:strike,lean:0};
}
