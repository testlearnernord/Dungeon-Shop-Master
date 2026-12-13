import type {GameStore} from "./game/gameStore.ts";
import type {AdventurerState} from "./game/adventurers.ts";
import {liveHeroCard,type HeroCardView} from "./game/heroCardView.ts";
import {renderHeroCard} from "./heroCard.ts";

/** The single globally mounted inspector. Full cards can be pinned; mini
 * previews never steal input. This module creates NO world clock or scene. */
let currentHeroCards:WorldHeroCards|null=null;
export function inspectHeroCard(view:HeroCardView):boolean{
  if(!currentHeroCards)return false;
  // LIVE combat frames are more current than the last settled GameStore
  // roster. Inspect that actual frame instead of replacing its HP/phase with
  // a stale post-shop or pre-fight saved health value.
  if(view.source==="live"&&view.activity!=="combat"&&!view.combat)
    return currentHeroCards.open(view.id);
  currentHeroCards.openSnapshot(view);return true;
}
export function inspectHeroId(heroId:string):boolean{
  return currentHeroCards?.open(heroId)??false;
}
export function closeInspectedHero(heroId:string):void{
  currentHeroCards?.closeIfHero(heroId);
}
export function hoverHeroId(heroId:string,x:number,y:number):void{
  currentHeroCards?.showMini(heroId,x,y);
}
export function hideHeroHover():void{currentHeroCards?.hideMini();}


export class WorldHeroCards {
  private readonly host=document.createElement("aside");
  private readonly mini=document.createElement("aside");
  private miniHeroId:string|null=null;
  private miniRoster:readonly AdventurerState[]|null=null;
  private miniWidth=278;
  private miniHeight=195;
  private miniDungeon=false;
  private current:string|null=null;
  private snapshot:HeroCardView|null=null;
  private lastRoster:readonly AdventurerState[]|null=null;
  private previouslyFocused:HTMLElement|null=null;
  constructor(private readonly store:GameStore,
    private readonly onVisibilityChange?:(visible:boolean)=>void){
    currentHeroCards=this;
    this.host.id="world-hero-card";
    this.host.hidden=true;
    this.host.setAttribute("aria-label","Hero profile");
    this.mini.id="world-hero-card-mini";
    this.mini.hidden=true;
    this.mini.setAttribute("aria-hidden","true");
    document.body.append(this.host,this.mini);
    document.addEventListener("keydown",event=>{
      if(event.code==="Escape"&&!this.host.hidden){
        event.preventDefault();event.stopPropagation();this.close();
      }
    },true);
    store.subscribe(()=>{
      if(this.host.hidden||!this.current||this.snapshot)return;
      if(this.lastRoster===store.state.adventurers)return;
      this.lastRoster=store.state.adventurers;
      const view=liveHeroCard(store.state,this.current);
      if(view)this.paint(view);
      else this.close();
    });
  }
  get isExpandedOpen():boolean{return !this.host.hidden;}
  open(heroId:string):boolean {
    const view=liveHeroCard(this.store.state,heroId);
    if(!view)return false;
    this.snapshot=null;this.current=heroId;
    this.lastRoster=this.store.state.adventurers;
    this.paint(view);return true;
  }
  /** For historical combat: do not borrow future character stats or gear. */
  openSnapshot(view:HeroCardView):void{
    this.current=null;this.snapshot=view;this.paint(view);
  }
  private paint(view:HeroCardView):void {
    this.hideMini();
    const wasHidden=this.host.hidden;
    const existing=this.host.querySelector<HTMLElement>(
      ".hero-card--expanded");
    const oldScroll=existing?.dataset.heroId===view.id?
      existing.scrollTop:0;
    const closeHadFocus=document.activeElement?.id==="world-hero-card-close";
    if(wasHidden)this.previouslyFocused=
      document.activeElement instanceof HTMLElement?
        document.activeElement:null;
    const card=renderHeroCard(view,"expanded");
    const close=document.createElement("button");
    close.type="button";close.id="world-hero-card-close";
    close.textContent="×";close.title="Close hero card";
    close.setAttribute("aria-label","Close hero card");
    close.addEventListener("click",()=>this.close());
    this.host.replaceChildren(card,close);this.host.hidden=false;
    card.scrollTop=oldScroll;
    if(wasHidden){
      this.onVisibilityChange?.(true);
      close.focus({preventScroll:true});
    }else if(closeHadFocus)close.focus({preventScroll:true});
  }
  closeIfHero(heroId:string):void{
    if(this.current===heroId||this.snapshot?.id===heroId)this.close();
  }
  close():void{
    if(this.host.hidden)return;
    this.current=null;this.snapshot=null;this.host.hidden=true;
    this.host.replaceChildren();this.hideMini();
    this.onVisibilityChange?.(false);
    const previous=this.previouslyFocused;
    this.previouslyFocused=null;
    if(previous?.isConnected)previous.focus({preventScroll:true});
  }
  showMini(heroId:string,clientX:number,clientY:number):void{
    if(!this.host.hidden)return;
    // Pointermove is often 60-144 Hz. Reuse the same DOM subtree until
    // either the inspected identity or its authoritative roster checkpoint
    // changes. Movement only updates two cheap positioning properties.
    const dungeon=document.body.classList.contains("live-dungeon-unified-active");
    if(this.mini.hidden||this.miniHeroId!==heroId||this.miniDungeon!==dungeon||
       this.miniRoster!==this.store.state.adventurers){
      const hero=liveHeroCard(this.store.state,heroId);
      if(!hero)return;
      this.mini.replaceChildren(renderHeroCard(hero,"mini"));
      this.miniHeroId=heroId;
      this.miniRoster=this.store.state.adventurers;
      this.mini.hidden=false;this.miniDungeon=dungeon;
      // Measure only when the actual card content/layout changes, not on every move.
      const bounds=this.mini.getBoundingClientRect();this.miniWidth=bounds.width;this.miniHeight=bounds.height;
    }
    this.placeMini(clientX,clientY);
  }
  private placeMini(x:number,y:number):void{
    const width=this.miniWidth,height=this.miniHeight;
    this.mini.style.left=Math.max(6,Math.min(innerWidth-width-6,x+width+17>innerWidth?x-width-12:x+17))+"px";
    this.mini.style.top=Math.max(6,Math.min(innerHeight-height-6,y+height+16>innerHeight?y-height-12:y+16))+"px";
  }
  hideMini():void{
    if(this.mini.hidden)return;
    this.mini.hidden=true;this.mini.replaceChildren();
    this.miniHeroId=null;this.miniRoster=null;
  }
  /** Hover/focus is unified across roster, world feed and future shop hits. */
  bindHover(element:HTMLElement,heroId:string):void{
    element.addEventListener("pointerenter",e=>
      this.showMini(heroId,e.clientX,e.clientY));
    element.addEventListener("pointermove",e=>{
      if(this.mini.hidden)return;
      this.placeMini(e.clientX,e.clientY);
    });
    element.addEventListener("pointerleave",()=>this.hideMini());
    element.addEventListener("focus",()=>{
      const r=element.getBoundingClientRect();
      this.showMini(heroId,r.left,r.bottom);
    });
    element.addEventListener("blur",()=>this.hideMini());
  }
}
