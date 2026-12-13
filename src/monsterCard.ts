import type {MonsterCardView} from "./game/monsterCardView.ts";
import {dossierSprite} from "./profileDeck.ts";
import {goldIcon} from "./uiIcons.ts";
function el<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,text?:string){const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;}
export function renderMonsterPortrait(card:MonsterCardView):HTMLElement{
 const portrait=el("span","monster-portrait");portrait.dataset.species=card.species;portrait.dataset.level=String(card.level);
 const art=el("img","");art.src=import.meta.env.BASE_URL+"assets/ui/"+(card.species==="troll"?"troll-dossier":"ghoul-dossier")+".svg";art.alt=card.species==="troll"?"Cave Troll":"Ghoul";art.draggable=false;
 portrait.append(art,el("span","monster-level-rune",String(card.level)));return portrait;
}
function meter(label:string,value:number,max:number,cls:string,detail:string){
 const box=el("div","monster-meter"),row=el("div","monster-meter-label");
 row.append(dossierSprite(cls==="monster-hp"?"heart":"spark",label),el("span","",label),el("strong","",detail));
 const track=el("div","monster-meter-track "+cls);track.setAttribute("role","progressbar");track.setAttribute("aria-label",label);track.setAttribute("aria-valuemin","0");track.setAttribute("aria-valuemax",String(max));track.setAttribute("aria-valuenow",String(Math.max(0,Math.min(max,value))));
 const fill=el("span","");fill.style.width=(100*Math.max(0,Math.min(1,value/Math.max(1,max))))+"%";track.append(fill);box.append(row,track);return box;
}
export function renderMonsterCard(card:MonsterCardView,variant:"expanded"|"mini"="expanded"):HTMLElement{
 const root=el("article","hero-card hero-card--"+variant+" monster-card");root.dataset.monsterKey=card.key;root.dataset.level=String(card.level);
 const identity=el("div","monster-card-identity"),info=el("div","monster-card-identity-info");
 info.append(el("small","monster-eyebrow",card.species==="ghoul"?"UNDEAD · HOSTILE":"BOSS · HOSTILE"),el("strong","monster-card-name",card.name),el("span","monster-card-status","Level "+card.level+" · "+card.activity));
 identity.append(renderMonsterPortrait(card),info);root.append(identity,
   meter("Vitality",card.health,card.maxHealth,"monster-hp",Math.ceil(card.health)+" / "+card.maxHealth),
   meter("Experience",card.progress,100,"monster-xp",card.xp+" XP"+(card.progress===100?" · MAX":"")));
 const metrics=el("div","monster-metrics");
 for(const [label,value] of [["Damage",card.damage],["Armor",card.armor],["Hero kills",card.kills]] as const){
   const cell=el("div","monster-metric");cell.title=label+": "+value;cell.append(dossierSprite(label==="Damage"?"swords":label==="Armor"?"shield":"skull",label),el("small","",label),el("strong","",String(value)));metrics.append(cell);
 }root.append(metrics);
 if(variant==="expanded"){
   const ability=el("section","monster-card-section");ability.classList.add("monster-ability-section");ability.append(el("h4","","Combat ability"),el("p","monster-ability"));ability.lastElementChild!.append(dossierSprite("claw","Ability"),document.createTextNode(card.ability));
   const loot=el("section","monster-card-section");loot.classList.add("monster-loot-section");loot.append(el("h4","","Reward on defeat"),el("p","monster-reward"),el("small","",card.bonusItems+" bonus item"+(card.bonusItems===1?"":"s")+" · base loot rules still apply"));loot.querySelector("p")!.append(goldIcon(),document.createTextNode(card.rewardGold+" · "+card.gear));
   root.append(ability,loot,el("small","monster-origin","Floor "+String(card.floor).padStart(2,"0")+" · Tile "+card.x+", "+card.z+" · Generation "+(card.cycle+1)));
 }return root;
}
