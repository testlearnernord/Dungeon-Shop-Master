import {gradedLabel} from "./game/gearQuality.ts";
import {uiIcon,itemIcon,goldIcon,type InterfaceIcon} from "./uiIcons.ts";
import {dossierSprite} from "./profileDeck.ts";
import {relicChip} from "./relicLedger.ts";
import {availablePortraitIndex,loadPortraitAtlases,portraitAtlasImage,portraitAssetPath,portraitCssFrame,type PortraitAtlases} from "./game/portraitAtlas.ts";
import {heroPortraitIndex,legacyHeroPortraitIndex} from "./game/heroIdentity.ts";
import {ITEMS} from "./game/economy.ts";
import {GEAR_BY_ITEM,displayEquipment} from "./game/gearCatalog.ts";
import {heroXpProgress,type HeroCardView} from "./game/heroCardView.ts";
import {TRAIT_CATALOG,traitAssetPath,traitDescription,type TraitId} from "./game/traitCatalog.ts";

export type HeroCardVariant="mini"|"expanded"|"combat";
const make=<K extends keyof HTMLElementTagNameMap>(
  tag:K,cls:string,text?:string):HTMLElementTagNameMap[K]=>{
  const node=document.createElement(tag);node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
};
const pict=(icon:InterfaceIcon,text:string)=>{
  const s=make("span","hero-card-glyph");
  s.title=text;s.setAttribute("aria-label",text);s.append(uiIcon(icon));
  return s;
};
const metric=(icon:InterfaceIcon,title:string,value:string)=>{
  const cell=make("span","hero-card-metric");
  cell.title=title+": "+value;cell.append(["swords","shield","skull","heart","spark","arrow-right","coin","bag","food"].includes(icon)?dossierSprite(icon,title):pict(icon,title),
    make("span","hero-card-metric-value",value));
  return cell;
};
const item=(id:string,count:string,title:string)=>{
  const cell=make("span","hero-card-item");
  cell.title=title;cell.setAttribute("aria-label",title);
  cell.append(itemIcon(id,"hero-card-item-art"),
    make("span","hero-card-item-count",count));
  return cell;
};
const label=(text:string)=>make("small","hero-card-overline",text);

let portraitImages:PortraitAtlases|undefined;
export function renderHeroPortrait(hero:Pick<HeroCardView,"id"|"name">):HTMLElement {
  const node=make("span","hero-card-portrait roster-portrait");
  const images=portraitImages??=loadPortraitAtlases(import.meta.env.BASE_URL);
  const preferred=heroPortraitIndex(hero.id,hero.name);
  const fallback=legacyHeroPortraitIndex(hero.id,hero.name);
  node.setAttribute("aria-hidden","true");
  const paint=()=>{
    const index=availablePortraitIndex(images,preferred,fallback);
    node.dataset.portraitId=String(index);
    node.style.backgroundImage="url('"+import.meta.env.BASE_URL+
      portraitAssetPath(index)+"')";
    Object.assign(node.style,portraitCssFrame(index));
  };
  const image=portraitAtlasImage(images,preferred);
  if(!image.complete)image.addEventListener("error",paint,{once:true});
  paint();
  return node;
}
/** Shared asset path, category and truthful description across every surface.
 * Unknown historical traits are distinct from a genuinely traitless hero. */
export function renderHeroTraitStrip(traits:readonly TraitId[],compact=false):HTMLElement{
  const row=make("div","hero-trait-strip"+(compact?" hero-trait-strip--compact":""));
  row.setAttribute("aria-label",traits.length?"Personality traits":"No personality traits");
  for(const id of traits){
    const definition=TRAIT_CATALOG[id],title=traitDescription(id);
    const chip=make("span","hero-trait");
    chip.dataset.traitId=id;chip.dataset.category=definition.category;
    chip.dataset.effect=definition.effect;
    chip.title=title;chip.setAttribute("aria-label",title);
    chip.setAttribute("role","img");
    const sprite=make("img","hero-trait-sprite");
    sprite.src=import.meta.env.BASE_URL+traitAssetPath(id);
    sprite.alt="";sprite.width=compact?22:34;sprite.height=compact?22:34;
    sprite.draggable=false;
    chip.append(sprite);
    if(!compact){
      chip.tabIndex=0;
      chip.append(make("span","hero-trait-name",definition.name));
      const tooltip=make("span","hero-trait-tooltip",title);
      tooltip.setAttribute("aria-hidden","true");chip.append(tooltip);
    }
    row.append(chip);
  }
  if(!traits.length&&!compact)row.append(make("small","hero-card-unknown","No personality traits"));
  return row;
}
function identity(hero:HeroCardView):HTMLElement{
  const row=make("header","hero-card-identity");
  const info=make("span","hero-card-person");
  const name=make("strong","hero-card-name",
    hero.name+(hero.level!==null?" · Lv "+hero.level:""));
  name.append(make("span","hero-card-role-text"," · "+hero.role.toUpperCase()));
  const state=make("small","hero-card-status",hero.source==="recorded"?
    "RECORDED · "+hero.status.toUpperCase():
    hero.source==="training"?"TRAINING · "+hero.status.toUpperCase():
      hero.status.toUpperCase()+
      (hero.floor!==null?" · Floor "+hero.floor:""));
  info.append(name,state);
  const sigil=pict(hero.role==="tank"?"shield":
    hero.role==="healer"?"heart":"swords",hero.role);
  sigil.classList.add("hero-card-role");sigil.setAttribute("aria-label",hero.role);
  row.append(renderHeroPortrait(hero),info,sigil);
  return row;
}
function vitals(hero:HeroCardView):HTMLElement{
  const host=make("section","hero-card-vitals");
  const max=hero.maxHealth??0,health=hero.health??0;
  if(hero.maxHealth!==null&&hero.health!==null){
    const row=make("div","hero-card-vital-heading");
    row.append(pict("heart","Health"),make("span","", "HP"),
      make("strong","hero-card-vital-value",
        Math.max(0,Math.round(health))+" / "+max));
    const meter=make("span","hero-card-vital-track");
    meter.setAttribute("role","meter");meter.setAttribute("aria-label","Health");
    meter.setAttribute("aria-valuemin","0");
    meter.setAttribute("aria-valuemax",String(max));
    meter.setAttribute("aria-valuenow",String(Math.max(0,Math.round(health))));
    const fill=make("span","hero-card-vital-fill");
    const rate=max?Math.max(0,Math.min(100,health/max*100)):0;
    fill.style.width=rate+"%";meter.dataset.risk=rate<=30?"critical":
      rate<=60?"wounded":"healthy";
    meter.append(fill);host.append(row,meter);
  }
  const row=make("div","hero-card-economy");
  if(hero.xp!==null){
    const xp=metric("spark","Experience",String(hero.xp)+" XP");
    xp.classList.add("hero-card-xp");
    const progress=heroXpProgress(hero.xp);
    xp.title+=" · "+progress+" / 100 towards next level";
    row.append(xp);
  }
  if(hero.gold!==null){
    const gold=make("span","hero-card-metric");
    gold.title="Gold: "+hero.gold;
    gold.append(goldIcon("hero-card-gold-icon"),
      make("span","hero-card-metric-value",String(hero.gold)));
    row.append(gold);
  }
  if(hero.inventory)row.append(metric("heart",
    "Healing herbs",String(hero.inventory.healing)));
  host.append(row);
  if(hero.xp!==null){
    const progress=heroXpProgress(hero.xp)??0;
    const xpTrack=make("span","hero-card-xp-track");
    xpTrack.title=progress+" / 100 XP to next level";
    xpTrack.setAttribute("role","progressbar");
    xpTrack.setAttribute("aria-label","XP progress to next level");
    xpTrack.setAttribute("aria-valuemin","0");
    xpTrack.setAttribute("aria-valuemax","100");
    xpTrack.setAttribute("aria-valuenow",String(progress));
    const fill=make("span","hero-card-xp-fill");
    fill.style.width=progress+"%";xpTrack.append(fill);host.append(xpTrack);
  }
  return host;
}
function equipment(hero:HeroCardView,compact=false):HTMLElement{
  const zone=make("section","hero-card-equipment");
  if(!compact)zone.append(label("EQUIPMENT"));
  for(const [key,icon,empty] of [
    ["weapon",Object.entries(GEAR_BY_ITEM).find(([,g])=>g.slot==="weapon"&&g.role===hero.role&&g.tier===1)?.[0]??"iron-sword","Unarmed"],["armor","leather-vest","No armor"],
  ] as const){
    const value=hero.equipment[key];
    const grade=hero.equipment[key==="weapon"?"weaponQuality":"armorQuality"];
    const display=gradedLabel(displayEquipment(value)??empty,grade);
    const itemIcon=Object.entries(GEAR_BY_ITEM).find(([,gear])=>
      gear.name===value)?.[0]??icon;
    const slot=make("div","hero-card-slot");
    slot.dataset.empty=String(!value);
    slot.title=display;
    slot.setAttribute("aria-label",(key==="weapon"?"Weapon: ":"Armor: ")+display);
    slot.append(item(itemIcon,"",display));
    slot.append(make("small","hero-card-slot-label",display));
    zone.append(slot);
  }
  return zone;
}
function stats(hero:HeroCardView):HTMLElement{
  const zone=make("section","hero-card-stats");
  zone.append(label("ATTRIBUTES"));
  if(hero.stats){
    for(const [key,icon,title] of [
      ["strength","swords","STR"],["agility","arrow-right","AGI"],
      ["intellect","spark","INT"],
    ] as const)zone.append(metric(icon,title,String(hero.stats[key])));
  }else zone.append(make("small","hero-card-unknown",
    "Historical attributes not recorded"));
  return zone;
}
function situation(hero:HeroCardView):HTMLElement{
  const zone=make("section","hero-card-situation");
  zone.append(label("CURRENT ACTIVITY"));
  const chips=make("div","hero-card-chips");
  const entries:[InterfaceIcon,string][]=[];
  if(hero.activity)entries.push(["map",hero.activity]);
  if(hero.goal)entries.push(["spark",hero.goal]);
  if(hero.action)entries.push(["arrow-right",hero.action]);
  if(hero.party.length>1)entries.push(["users",
    "Party · "+hero.party.length]);
  if(hero.floor!==null)entries.push(["map","Floor "+hero.floor]);
  if(!entries.length)entries.push(["info",
    hero.source==="recorded"?"Historical snapshot":"No active plan"]);
  for(const [icon,title] of entries){
    const chip=make("span","hero-card-chip");
    chip.append(uiIcon(icon),make("span","",title));chip.title=title;
    chips.append(chip);
  }
  for(const observation of hero.observations??[]){
    const chip=make("span","hero-card-chip");
    chip.append(uiIcon(observation.icon),make("span","",observation.text));
    chip.title=observation.text;chips.append(chip);
  }
  zone.append(chips);return zone;
}
function inventory(hero:HeroCardView):HTMLElement{
  const zone=make("section","hero-card-inventory");
  zone.append(label("CARRIED GOODS"));
  if(!hero.inventory){
    zone.append(make("small","hero-card-unknown",
      "Items were not saved in this recording"));return zone;
  }
  const list=make("div","hero-card-item-list");
  const inv=hero.inventory;
  if(inv.bread)list.append(item("bread","×"+inv.bread,"Waybread ×"+inv.bread));
  if(inv.healing)list.append(item("healing-herb","×"+inv.healing,
    "Healing Herbs ×"+inv.healing));
  const finds=Object.entries(inv.finds??{}).filter(([,n])=>!!n&&n>0);
  for(const [id,number] of finds){
    const n=number??0;
    const label=ITEMS.find(x=>x.id===id)?.name??id;
    list.append(item(id,"×"+n,label+" ×"+n));
  }
  if(!list.childElementCount)list.append(make("small","hero-card-unknown",
    "No carried goods"));
  zone.append(list);return zone;
}
function combat(hero:HeroCardView):HTMLElement{
  const zone=make("div","hero-card-combat-info");
  const c=hero.combat;
  if(!c)return zone;
  zone.append(metric("swords","Damage",String(c.damage)),
    metric("shield","Armor",String(c.armor)));
  if(hero.role==="healer"||c.heals>0)
    zone.append(metric("heart","Prepared healing charges",String(c.heals)));
  if(c.stamina!==null)
    zone.append(metric("spark","Stamina",String(Math.round(c.stamina))));
  return zone;
}
function actions(hero:HeroCardView):HTMLElement{
  const zone=make("section","hero-card-events");
  zone.append(label("LATEST ECHOES"));
  if(!hero.recent.length)zone.append(make("small","hero-card-unknown",
    hero.source==="recorded"?"Historical events not present in tape":
      "No recent signals"));
  else for(const signal of hero.recent){
    const entry=make("p","hero-card-echo");
    entry.append(uiIcon("spark"),make("span","",signal));
    zone.append(entry);
  }
  return zone;
}
/** The SAME sprite, slots and semantic icon language in all three layouts.
 * Combat mode is NOT another floating HP plate: keep the existing 3D health
 * bars over fighters. Here status, phase, gear and tactical stats win space. */
export function renderHeroCard(
  hero:HeroCardView,variant:HeroCardVariant,
):HTMLElement {
  const root=make("article","hero-card hero-card--"+variant);
  root.dataset.heroId=hero.id;root.dataset.source=hero.source;
  root.dataset.role=hero.role;
  root.setAttribute("aria-label",hero.name+" hero card");
  root.append(identity(hero));
  if(variant==="combat"){
    const phase=make("div","hero-card-combat-phase");
    const text=hero.combat?.phase??hero.activity??"Awaiting pose";
    phase.dataset.phase=text;
    phase.append(pict(text==="parry"?"shield":
      text==="heal"||text==="cast"?"heart":
      text==="dead"?"skull":
      text==="roll"?"arrow-right":
      text==="hurt"?"warning":"swords",text),
      make("strong","hero-card-phase-value",text.toUpperCase()));
    root.append(phase,combat(hero),equipment(hero,true));
    if(hero.traits?.length)root.append(renderHeroTraitStrip(hero.traits,true));
    return root;
  }
  root.append(vitals(hero));
  if(variant==="mini"){
    root.append(equipment(hero,true));
    if(hero.traits?.length)root.append(renderHeroTraitStrip(hero.traits,true));
    return root;
  }
  root.append(equipment(hero),stats(hero),situation(hero),inventory(hero));
  if(hero.relics?.length){const relics=make("section","hero-card-inventory");relics.append(make("strong","hero-card-name","Unique relics"));for(const relic of hero.relics)relics.append(relicChip(relic));root.append(relics);}
  if(hero.traits!==null){
    const traits=make("section","hero-card-traits");
    traits.append(label("TRAITS"),renderHeroTraitStrip(hero.traits));
    root.append(traits);
  }
  root.append(actions(hero));
  return root;
}
