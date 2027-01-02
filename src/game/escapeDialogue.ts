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

/** Text-first cues. Keys stay stable when a take is added or a line is cut. */
export const thresholdLines={
  "glass.left":"Tettel: Left, boss.",
  "glass.ask":"You could’ve just asked!",
  "glass.did":"Tettel: I did.",
  "glass.down":"Put. The fucking glass. Down!",
  "mimic.count":"Ninety-eight… ninety-nine…",
  "mimic.hundred":"One hundred. Now, those stairs…",
  "mimic.one":"Hundred and one.",
  "ghoul.awake":"What’s that smell?",
  "ghoul.hands":"Oh. That’s me.",
  "ghoul.buyer":"Wait. I sold you that sword!",
  "ghoul.retreat":"They’re running. From me.",
  "ghoul.next":"Next, please.",
  "ghoul.pair":"Two of you? I ought to charge admission.",
  "ghoul.trio":"Look at that. A full party. Where were you on opening day?",
  "ghoul.sword":"Well. At least the bloody sword works.",
  "ghoul.spear":"Should’ve sold him a shorter spear.",
  "ghoul.won":"Six customers. Nobody paid. Best day I’ve had in years.",
  "ghoul.draw":"They’re waiting for me to close. So am I.",
  "wake.shift":"Your shift.",
  "ferry.board":"Passage to the other side. One way.",
  "ferry.paid":"For once, the fare’s already paid.",
  "ferry.bank":"Oh, you can’t be serious.",
  "ferry.return":"The other side. Of my own bloody door.",
  "choices.enter":"Three ways out. Generous of it.",
  "choices.reveal":"I heard that.",
  "choices.home":"Home. Of course. How fucking sentimental.",
  "choices.freedom":"Freedom. Lovely. Where do I put the price tag?",
  "choices.mercy":"Mercy. Oh, you can fuck right off.",
  "choices.resign":"Two hundred years. You’d think that was enough notice.",
} as const;
