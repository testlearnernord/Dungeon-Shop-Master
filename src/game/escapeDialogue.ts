import type {GameSfx} from "../gameSfx.ts";

type Take="ghoul"|"glass"|"lane"|"bread"|"slow"|"hand"|"tomorrow";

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
  "vigil.enter":"Tettel? It’s me.",
  "vigil.promise":"I said I’d be back before that candle burned out.",
  "vigil.answer":"“I know, boss. I blew it out.”",
  "winter.trail":"Somebody’s walked this way.",
  "winter.ask":"How did you break the curse?",
  "winter.no":"“Oh. When they offered me the shop, I said no.”",
  "winter.could":"You could do that?",
  "winter.first":"“The first time, aye.”",
  "deed.enter":"“One signature, Mr Galvik. Then you’re free to go.”",
  "deed.read":"You’ve put Tettel’s name on it.",
  "deed.refuse":"No. He’s done his time.",
  "deed.offer":"“You could walk out of here today.”",
  "deed.answer":"And leave him here tomorrow? Give it back.",
  "deed.decline":"“Very well. I’ll see you tomorrow.”",
  "deed.name":"That’s my name.",
  "deed.soul":"“You can only sign away a soul you own.”",
  "deed.ask":"Then what did I just sign?",
  "deed.renew":"“A renewal.”",
  "lot.enter":"A copper penny. Must be my lucky day.",
  "lot.sale":"“Lot sixteen. One shopkeeper. Excellent with figures. Practically immortal.”",
  "lot.who":"Where’s the poor bastard?",
  "lot.me":"Oh.",
  "lot.price":"“A hundred gold? Fifty? Ten? One?”",
  "lot.last":"“Surely somebody’s got a penny?”",
  "lot.bid":"I’ll buy myself. Then I’m free.",
  "lot.sold":"“Sold! Congratulations, sir. You’re now self-employed.”",
  "lot.back":"“Sold! To the gentleman in the back.”",
  "lot.owner":"You bought me?",
  "lot.shift":"“Morning shift starts at six.”",
  "credits.free":"I’m free?",
  "credits.director":"Tettel.",
  "credits.after":"“Shh, boss. There’s a bit after the credits.”",
  "credits.bread":"“One waybread, please.”",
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
