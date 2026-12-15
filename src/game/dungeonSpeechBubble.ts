import type {Scene} from "@babylonjs/core/scene";
import type {Vector3} from "@babylonjs/core/Maths/math.vector";
import type {Utterance} from "./dungeonVoices.ts";
import {createNpcCustomerBubble,positionNpcBubble,type NpcCustomerBubble} from "./npcWishBubble.ts";

/** One noninteractive, lazily allocated overlay per active presentation. */
export class DungeonSpeechBubble{
  private bubble?:NpcCustomerBubble;
  visible(scene:Scene,position:Vector3,height:number){
    this.bubble??=createNpcCustomerBubble("dungeon-hero-voice");
    return positionNpcBubble(this.bubble.root,scene,position,height,true);
  }
  show(line:Utterance,name:string){
    const bubble=this.bubble!;
    bubble.root.dataset.kind=line.kind;
    bubble.root.classList.toggle("hero-thought",!!line.thought);
    if(bubble.speaker.textContent!==name)bubble.speaker.textContent=name;
    if(bubble.line.textContent!==line.text)bubble.line.textContent=line.text;
  }
  hide(){if(this.bubble)this.bubble.root.hidden=true;}
  dispose(){this.bubble?.root.remove();this.bubble=undefined;}
}
