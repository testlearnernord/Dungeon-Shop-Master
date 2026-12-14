/** Shared LIVE profile layout. One identity/vital block and discrete pages,
 * independent of actor type; never truncate content or mutate the model. */
export function dossierSprite(id:string,title:string):SVGSVGElement{
 const ns="http://www.w3.org/2000/svg";
 const svg=document.createElementNS(ns,"svg");svg.classList.add("dossier-sprite");svg.setAttribute("viewBox","0 0 48 48");svg.setAttribute("role","img");svg.setAttribute("aria-label",title);
 const use=document.createElementNS(ns,"use");const supported=["swords","shield","skull","heart","spark","claw","arrow-right","coin","bag","food"];
 use.setAttribute("href",import.meta.env.BASE_URL+"assets/ui/dossier-sprites.svg#"+(supported.includes(id)?id:"spark"));svg.append(use);return svg;
}
export function mountDossier(host:HTMLElement,card:HTMLElement,key:string){
 const old=host.querySelector<HTMLElement>(".dossier-deck");
 const same=old?.dataset.actorKey===key;
 const selected=same?old?.dataset.page??"overview":"overview";
 const focused=same&&document.activeElement instanceof HTMLElement?document.activeElement.dataset.dossierPage:undefined;
 card.classList.add("dossier-deck");card.dataset.actorKey=key;
 const fixed=[...card.children].filter(c=>c.matches(".hero-card-identity,.hero-card-vitals,.monster-card-identity,.monster-meter"));
 const all=[...card.children].filter(c=>!fixed.includes(c));
 const pages=[
  {id:"overview",name:"Overview",icon:"swords",items:all.filter(c=>c.matches(".hero-card-equipment,.hero-card-stats,.hero-card-traits,.monster-metrics,.monster-ability-section"))},
  {id:"inventory",name:"Loot",icon:"bag",items:all.filter(c=>c.matches(".hero-card-inventory,.monster-loot-section,.monster-origin"))},
  {id:"activity",name:"Activity",icon:"spark",items:all.filter(c=>c.matches(".hero-card-situation"))},
  {id:"echoes",name:"Echoes",icon:"skull",items:all.filter(c=>c.matches(".hero-card-events"))},
 ].filter(p=>p.items.length);
 const nav=document.createElement("nav");nav.className="dossier-tabs";nav.setAttribute("aria-label","Profile sections");
 const deck=document.createElement("div");deck.className="dossier-pages";
 const active=pages.some(p=>p.id===selected)?selected:pages[0]?.id??"overview";
 const buttons:HTMLButtonElement[]=[];
 for(const page of pages){
   const b=document.createElement("button");b.type="button";b.dataset.dossierPage=page.id;b.title=page.name;b.setAttribute("aria-label",page.name);const label=document.createElement("span");label.textContent=page.name;
   b.append(dossierSprite(page.icon,page.name),label);nav.append(b);buttons.push(b);
   const panel=document.createElement("section");panel.className="dossier-page";panel.dataset.page=page.id;panel.append(...page.items);deck.append(panel);
   b.addEventListener("click",()=>select(page.id));
 }
 function select(id:string){card.dataset.page=id;for(const b of buttons)b.setAttribute("aria-pressed",String(b.dataset.dossierPage===id));for(const pane of deck.children)(pane as HTMLElement).hidden=(pane as HTMLElement).dataset.page!==id;}
 const rest=all.filter(c=>!pages.some(p=>p.items.includes(c)));
 card.replaceChildren(...fixed,nav,deck,...rest);select(active);
 // Preserve focus and page through actual HP/XP updates, rather than resetting scroll to a moving target.
 host.replaceChildren(card);if(focused)buttons.find(b=>b.dataset.dossierPage===focused)?.focus({preventScroll:true});
}
