import {journeys,type Journey} from "./game/escapeJourney.ts";
import {uiIcon,type InterfaceIcon} from "./uiIcons.ts";

const routes:Record<Journey,[string,InterfaceIcon]>={
  boot:["The First Time","users"],penny:["The Last Penny · Lot 16","coin"],
  ghoul:["A Change of Perspective","skull"],glass:["The Power of Tettel","spark"],
  credits:["Congratulations!","play"],home:["The Long Way Home","heart"],
  choices:["Three Doors","grid"],leash:["The Endless Tunnel","lock"],
  daylight:["The Mountain Valley","spark"],trapdoor:["Trapdoor · Floor 01","arrow-down"],
  ferry:["The Ferryman","coin"],wake:["Galvik’s Funeral","skull"],
  market:["The Village Sweet Shop","food"],table:["Galvik’s Table","map"],
  retirement:["Retirement by the Lake","fish"],replacement:["Tettel’s Contract","receipt"],
  stairs:["The Spiral Staircase","arrow-up"],lastCustomer:["The Last Customer","moon"],
  mimic:["The Mimic","treasure"],well:["Wishing Well · Troll & Cart","swords"],
};
export type DoorChoice=Journey|"next";
export const routeName=(kind:Journey)=>routes[kind][0];

/** Dev Mode only. Keep route order and numbering tied to the campaign cycle. */
export function createEscapePicker(select:(choice:DoorChoice|null)=>void){
  const dialog=document.createElement("dialog");
  dialog.id="escape-picker";
  dialog.setAttribute("aria-labelledby","escape-picker-title");
  dialog.innerHTML=`<header><div><small>Dev Mode</small><h2 id="escape-picker-title">Choose an escape</h2></div>
    <button type="button">Cancel · Esc</button></header>
    <div class="escape-routes"></div>
    <footer><span>Previews leave the cycle unchanged.</span><button type="button" class="merchant-primary"></button></footer>`;
  const grid=dialog.querySelector<HTMLElement>(".escape-routes")!;
  const next=dialog.querySelector<HTMLButtonElement>("footer button")!;
  let last=0;
  function close(choice:DoorChoice|null){
    dialog.close();
    select(choice);
  }
  dialog.oncancel=event=>{event.preventDefault();close(null);};
  dialog.querySelector("button")!.onclick=()=>close(null);
  next.onclick=()=>close("next");
  const buttons=journeys.map((kind,index)=>{
    const button=document.createElement("button");
    button.type="button";button.dataset.route=kind;
    const number=document.createElement("span");
    number.textContent=String(index+1).padStart(2,"0");
    button.append(number,uiIcon(routes[kind][1]),routeName(kind));
    button.onclick=()=>{last=index;close(kind);};
    grid.append(button);
    return button;
  });
  document.body.append(dialog);
  return {
    open(kind:Journey){
      next.textContent="Next in order · "+routeName(kind);
      dialog.showModal();
      buttons[last].focus();
    },
    get active(){return dialog.open;},
    cancel(){if(dialog.open)close(null);},
    key(event:KeyboardEvent){
      // Keep global shop shortcuts away from the dialog. Native Tab, Enter and Esc still work.
      event.stopImmediatePropagation();
      const i=buttons.findIndex(b=>b===document.activeElement);
      const columns=getComputedStyle(grid).gridTemplateColumns.split(" ").length;
      const moves:Record<string,number>={ArrowDown:i+columns,ArrowUp:i-columns,
        ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:buttons.length-1};
      if(i>=0&&event.code in moves){
        event.preventDefault();
        buttons[moves[event.code]]?.focus();
      }
    },
  };
}
