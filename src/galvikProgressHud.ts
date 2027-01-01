import {newlyUnlocked,GALVIK_UNLOCK_NAMES,formatGalvikXp,galvikProgress,galvikLevel,type GalvikUnlock} from "./game/galvikProgression.ts";
import type {GameStore} from "./game/gameStore.ts";
import type {GameSfx} from "./gameSfx.ts";
import {galvikSprite} from "./galvikPowerSprites.ts";
import {itemIcon,uiIcon} from "./uiIcons.ts";

const display={
  wall:{icon:()=>galvikSprite("wall"),detail:"Floor 01 · Break / raise walls"},
  forge:{icon:()=>itemIcon("forged-sword-shield"),detail:"Tier II gear · Hand forging · Orders"},
  fishing:{icon:()=>uiIcon("fish"),detail:"Pond · Restore mana with catches"},
  water:{icon:()=>galvikSprite("ebb"),detail:"Floor 02 · Raise / drain water"},
  graveyard:{icon:()=>uiIcon("skull"),detail:"Send Tettel to recover the fallen"},
  light:{icon:()=>galvikSprite("lumen"),detail:"Floor 03 · Kindle / extinguish light"},
} satisfies Record<GalvikUnlock,{icon:()=>SVGSVGElement;detail:string}>;
const element=(tag:string,className:string,text?:string)=>{
  const el=document.createElement(tag);el.className=className;
  if(text!==undefined)el.textContent=text;return el;
};

/** Read-only projection in the existing compact shop HUD/disclosure. */
export function setupGalvikProgressHud(store:GameStore,sfx:Pick<GameSfx,"play">,canPresent:()=>boolean){
  const button=document.querySelector<HTMLButtonElement>("#galvik-progress-toggle")!;
  const level=button.querySelector<HTMLElement>(".galvik-progress-level")!;
  const fill=button.querySelector<HTMLElement>(".galvik-progress-fill")!;
  const value=button.querySelector<HTMLElement>(".galvik-progress-value")!;
  const details=document.querySelector<HTMLElement>("#galvik-progress-details")!;
  const total=details.querySelector("small")!;
  const list=details.querySelector("ol")!;
  const numeral=element("span","galvik-level-number");
  level.append(uiIcon("spark"),numeral);
  button.append(uiIcon("chevron"));
  const notice=element("div","galvik-unlock-notice");
  notice.hidden=true;notice.setAttribute("role","status");details.after(notice);
  let pending:GalvikUnlock[]=[];
  let previousLevel=0,lastDev=false,timeout:number|undefined;
  const render=()=>{
    const state=store.state,p=galvikProgress(state);
    numeral.textContent="Lv "+p.level;
    value.textContent=state.devMode?"DEV · All unlocked":p.target===null?"MAX · "+formatGalvikXp(state.galvikXpTenths)+" XP":
      formatGalvikXp(p.current)+" / "+formatGalvikXp(p.target)+" XP";
    fill.style.width=(p.target===null||state.devMode?100:Math.min(100,p.current/p.target*100))+"%";
    button.setAttribute("aria-label","Galvik level "+p.level+" · "+value.textContent+" · View progression");
    total.textContent=formatGalvikXp(state.galvikXpTenths)+" total XP";
    if(previousLevel===p.level&&lastDev===!!state.devMode)return;
    previousLevel=p.level;lastDev=!!state.devMode;
    if(!p.upcoming.length||state.devMode){
      list.replaceChildren(element("li","galvik-milestone-complete",state.devMode?"All powers and facilities available.":"All current milestones unlocked."));
      return;
    }
    list.replaceChildren(...p.upcoming.map((milestone,i)=>{
      const row=element("li","galvik-milestone");
      const badge=element("div","galvik-milestone-level","Lv "+milestone.level);
      const content=element("div","galvik-milestone-content");
      const threshold=element("small","galvik-milestone-threshold",milestone.xp+" total XP");
      row.dataset.next=String(i===0);
      row.append(badge,content);
      for(const feature of milestone.unlocks){
        const reward=element("div","galvik-milestone-reward");
        const copy=element("div","galvik-milestone-copy");
        copy.append(element("strong","",GALVIK_UNLOCK_NAMES[feature]),element("small","",display[feature].detail));
        reward.append(display[feature].icon(),copy);content.append(reward);
      }
      content.append(threshold);return row;
    }));
  };
  const clear=()=>{
    window.clearTimeout(timeout);delete button.dataset.levelUp;
    notice.hidden=true;level.removeAttribute("title");
  };
  const present=()=>{
    if(!pending.length||document.hidden||!canPresent()||document.querySelector("dialog[open]"))return;
    clear();
    const text="Level "+galvikLevel(store.state)+" · "+pending.map(id=>GALVIK_UNLOCK_NAMES[id]).join(" · ");
    pending=[];
    void button.offsetWidth;
    button.dataset.levelUp="true";
    level.title=text;notice.textContent=text;notice.hidden=false;
    sfx.play("galvik-level-up");
    timeout=window.setTimeout(clear,4500);
  };
  render();
  store.subscribeCommitted((before,after,source)=>{
    if(before.galvikXpTenths===after.galvikXpTenths&&before.devMode===after.devMode&&source!=="restore")return;
    render();
    if(source==="restore"||after.devMode){pending=[];clear();return;}
    pending.push(...newlyUnlocked(before.galvikXpTenths,after.galvikXpTenths));
    present();
  });
  return {present,acknowledgeNight:()=>{pending=[];}};
}
