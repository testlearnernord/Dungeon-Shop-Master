import {uiIcon,type InterfaceIcon} from "./uiIcons.ts";

/** One hit area per action. Icon-only controls retain their keyboard and
 * screen-reader names, even when the visible caption collapses. */
export function battleAction(button:HTMLButtonElement,icon:InterfaceIcon,
  label:string,description=label,compact=false):void{
  const key=icon+"|"+label+"|"+description+"|"+compact;
  if(button.dataset.actionArt===key&&button.firstElementChild)return;
  button.dataset.actionArt=key;
  button.title=description;
  button.setAttribute("aria-label",description);
  const copy=document.createElement("span");
  copy.className=compact?"sr-only":"battle-label";
  copy.textContent=label;
  button.replaceChildren(uiIcon(icon),copy);
}

export function paintBattleTitle(title:HTMLElement,source:"live"|"recorded"|"training"|"preview",
  floor?:number):void{
  const key=source+"-"+floor;
  if(title.dataset.scene===key)return;
  title.dataset.scene=key;
  title.dataset.source=source;
  if(!title.querySelector("svg"))title.prepend(uiIcon("swords"));
  title.querySelector("strong")!.textContent={
    live:"The Living Dungeon",recorded:"Expedition Replay",training:"Combat Lab",preview:"Expedition Archive",
  }[source];
  const subtitle={live:"LIVE",recorded:"Recorded",training:"Training",preview:"Map preview"}[source];
  title.querySelector("small")!.textContent=subtitle+(floor?"  /  Floor "+String(floor).padStart(2,"0"):"");
}

export function battleClock(seconds:number):string{
  return Math.floor(seconds/60)+":"+String(Math.floor(seconds%60)).padStart(2,"0");
}
