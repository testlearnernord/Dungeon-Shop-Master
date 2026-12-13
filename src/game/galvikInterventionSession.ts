import type {WorldClockPacer} from "./worldClockPacer.ts";

/** Transient presentation session. Never persisted; owns only its own pause reason. */
export class GalvikInterventionSession {
  private active=false;
  constructor(private readonly clock:WorldClockPacer){}
  get isActive():boolean{return this.active;}
  enter(available:boolean):boolean{
    if(!available)return false;
    if(!this.active){
      this.active=true;
      this.clock.setPaused("galvik-intervention",true);
    }
    return true;
  }
  exit():void{
    if(!this.active)return;
    this.active=false;
    this.clock.setPaused("galvik-intervention",false);
  }
  sync(available:boolean):void{if(!available)this.exit();}
}
