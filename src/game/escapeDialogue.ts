import type {GameSfx} from "../gameSfx.ts";

type Take="boot"|"penny"|"ghoul"|"glass"|"lane"|"bread"|"slow"|"hand"|"tomorrow";

/** Each exchange is one mixed recording. A new playthrough owns its own
 * players. A missing file never gates the walk, subtitles or the return. */
export function dialogue(sfx:GameSfx,names:Take[],outside=false){
  const clips=new Map(names.map(name=>[name,new Audio(import.meta.env.BASE_URL+"audio/voice/"+name+".mp3")]));
  const wind=outside?new Audio(import.meta.env.BASE_URL+"audio/sfx/barley.mp3"):null;
  if(wind)wind.loop=true;
  const players=[...clips.values(),...(wind?[wind]:[])];
  for(const a of players){a.preload="auto";a.volume=0;}
  let active:HTMLAudioElement|undefined,started=false;
  const play=(a:HTMLAudioElement)=>{if(!document.hidden)void a.play().catch(()=>{});};
  const visibility=()=>{
    if(document.hidden)players.forEach(a=>a.pause());
    else if(started){
      if(wind)play(wind);
      if(active&&!active.ended)play(active);
    }
  };
  document.addEventListener("visibilitychange",visibility);
  return {
    update(name?:Take,air=1){
      if(wind)wind.volume=sfx.visionVolume("environment")*air;
      if(!started){started=true;if(wind)play(wind);}
      const clip=name&&clips.get(name);
      if(clip&&clip!==active){
        active?.pause();active=clip;
        clip.volume=sfx.visionVolume("voice");play(clip);
      }
      if(active)active.volume=sfx.visionVolume("voice");
      return active&&active.volume>0&&active.readyState>=2&&!active.paused?active.currentTime:undefined;
    },
    dispose(){
      document.removeEventListener("visibilitychange",visibility);
      for(const a of players){a.pause();a.removeAttribute("src");a.load();}
    },
  };
}
