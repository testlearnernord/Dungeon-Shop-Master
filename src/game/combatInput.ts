import type {CombatControl} from "./combatControl.ts";

/** Sample held controls at motor cadence. Preserve short taps between
 * frames and never replay a Space press over multiple catch-up ticks. */
export function combatInput(){
  const held=new Set<string>(),pressed=new Set<string>();
  const down=(key:string)=>held.has(key);
  return {
    set(key:string,on:boolean){
      if(on){
        if(!held.has(key))pressed.add(key);
        held.add(key);
      }else held.delete(key);
    },
    flush(){pressed.clear();if(down("Mouse2"))pressed.add("Mouse2");},
    clear(){held.clear();pressed.clear();},
    sample(actorId:string,heading:number):CombatControl{
      const axis=(a:string,b:string)=>Number(down(a)||down(b));
      const input={actorId,heading,
        forward:axis("KeyW","ArrowUp")-axis("KeyS","ArrowDown"),
        right:axis("KeyD","ArrowRight")-axis("KeyA","ArrowLeft"),
        attack:down("Mouse0")||pressed.has("Mouse0"),parry:pressed.has("Mouse2"),
        hold:down("Mouse2"),dodge:pressed.has("Space")};
      pressed.clear();
      return input;
    },
  };
}
