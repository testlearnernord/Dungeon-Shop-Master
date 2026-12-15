import type {TraitId} from "./traitCatalog.ts";

export interface VoiceIdentity {readonly id:string;readonly traits:readonly TraitId[]}

/** Stable on a repaint. No simulation draws and no dialogue state in saves. */
export function phrasing(hero:VoiceIdentity,occasion:string,serial:number,
  choices:readonly string[]):string{
  let h=0;
  for(const ch of hero.id+"|"+occasion)h=(Math.imul(31,h)+ch.charCodeAt(0))>>>0;
  return choices[(h+serial)%choices.length];
}
export function asksForHelp(hero:VoiceIdentity,serial:number,visibleGhoul:boolean):string{
  const has=(id:TraitId)=>hero.traits.includes(id);
  if(has("quiet"))return "Help. Please.";
  if(visibleGhoul){
    if(has("careful"))return "Ghoul ahead. I need a hand.";
    if(has("talkative"))return "Anyone free? I seem to have found a ghoul.";
    if(has("reckless"))return "I can take it. A little help wouldn’t hurt.";
    if(has("brave"))return "With me! We can take it!";
  }
  return phrasing(hero,"support",serial,["Anyone close? I could use a hand!","A little help over here!"]);
}
