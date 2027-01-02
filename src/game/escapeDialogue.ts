import type {GameSfx} from "../gameSfx.ts";
import type {Journey} from "./escapeJourney.ts";
import {thresholdCues,type CueSheet} from "./escapeVoiceCues.ts";

type Take="lane"|"bread"|"slow"|"hand"|"tomorrow";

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

/** Source of truth for both subtitles and recording keys. */
export const thresholdLines={
  "choices.enter":"Three ways out. Generous of it.",
  "choices.reveal":"I heard that.",
  "choices.home":"Home. That’s not what I meant.",
  "choices.freedom":"Freedom. Lovely. Where do I put the price tag?",
  "choices.mercy":"Mercy. Oh, you can fuck right off.",
  "choices.resign":"Two hundred years. You’d think that was enough notice.",
  "leash.wind":"I can hear the wind.",
  "leash.heel":"Centuries on a leash. Still haven’t learnt to heel.",
  "daylight.green":"I’d forgotten what green looked like.",
  "daylight.warm":"Oh. It’s warm.",
  "daylight.dust":"I got to feel the sun. Briefly. Then I was the dust in it.",
  "trapdoor.enter":"Fresh timber. Somebody’s been busy.",
  "trapdoor.floor":"Floor One. I know that stain.",
  "trapdoor.arrival":"Oh, thank the gods. Tettel.",
  "trapdoor.drag":"Tettel? I’m still breathing.",
  "trapdoor.shop":"Tettel. If you put a price tag on me…",
  "trapdoor.return":"He put me with the returns. Fair enough.",
  "trapdoor.till":"Couldn’t open the cellar. He left me at the till.",
  "ferry.board":"Passage to the other side. One way.",
  "ferry.paid":"For once, the fare’s already paid.",
  "ferry.bank":"Oh, you can’t be serious.",
  "ferry.return":"The other side. Of my own front door.",
  "wake.shift":"Your shift.",
  "wake.enter":"Lilies. Someone’s gone to considerable expense.",
  "wake.return":"Lovely service. I’d have stayed for the burial.",
  "market.butter":"Fresh butter. I’d forgotten the smell.",
  "market.back":"If it’s cold, bring it back.",
  "market.reply":"Tomorrow. I’d like that.",
  "market.again":"I did say bring it back.",
  "market.return":"I was going to open on Sundays.",
  "market.drops":"“Two honey drops, please. One’s for Mum.”",
  "market.extra":"“One for you. You always give me an extra.”",
  "market.tomorrow":"“See you tomorrow, Galvik!”",
  "market.pie":"“One meat pie. Hot this time, yeah?”",
  "market.cold":"“It’s cold.”",
  "table.floor":"I know these flagstones. I put them there.",
  "table.wall":"That’s my Wallshaper. Who’s touching my table?",
  "table.chest":"All right. I’ll take the chest.",
  "table.down":"Tettel. Put. That. Down.",
  "table.return":"I’m taking his table privileges away.",
  "retirement.chair":"A chair by the lake. For me?",
  "retirement.old":"I used to laugh at the old men who’d sit here all day and never catch a thing.",
  "retirement.clever":"Clever bastards.",
  "retirement.float":"There’s one under the float.",
  "retirement.supper":"Supper. And I didn’t have to sell a thing.",
  "retirement.still":"If I keep very still, I’m dead.",
  "retirement.tell":"I’m retired. Didn’t Tettel tell you?",
  "retirement.thoughtful":"How very fucking thoughtful of him.",
  "retirement.return":"I was retired for a whole afternoon.",
  "retirement.word":"“He did. Said it’d be cruel to make you walk all the way back.”",
  "retirement.loaves":"“Twenty-one loaves of waybread, please.”",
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
  "deed.safe":"He’s had quite enough of this place.",
  "deed.ink":"I read it, love. I signed it anyway.",
  "stairs.air":"A draught. From above.",
  "stairs.stop":"I stopped. It didn’t.",
  "stairs.boots":"That’s one more pair of boots than I’ve got.",
  "stairs.sue":"If there’s a fourth flight, I’m finding a god to sue.",
  "stairs.door":"Behind the door…",
  "stairs.you":"Aye. You?",
  "stairs.run":"Run!",
  "stairs.return":"Well. At least I got some exercise.",
  "stairs.alone":"“Are you alone?”",
  "vigil.enter":"Tettel? It’s me.",
  "vigil.promise":"I said I’d be back before that candle burned out.",
  "vigil.answer":"“I know, boss. I blew it out.”",
  "vigil.trail":"A trail through the dust.",
  "mimic.count":"Ninety-eight… ninety-nine…",
  "mimic.hundred":"One hundred. Now, those stairs…",
  "mimic.one":"Hundred and one.",
  "mimic.gold":"Oh, you glorious, vulgar thing.",
  "mimic.inside":"Oh, good. It’s got indigestion.",
  "well.wish":"I wish to get to the bottom of this.",
  "well.floor":"Floor Ten. Should’ve been more specific.",
  "well.swords":"I sell swords. I came down here with a wish.",
  "well.return":"Wrong game.",
  "winter.trail":"Somebody’s walked this way.",
  "winter.ask":"How did you break the curse?",
  "winter.no":"“Oh. When they offered me the shop, I said no.”",
  "winter.could":"You could do that?",
  "winter.first":"“The first time, aye.”",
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
  "ghoul.awake":"What’s that smell?",
  "ghoul.hands":"Oh. That’s me.",
  "ghoul.buyer":"Wait. I sold you that sword!",
  "ghoul.retreat":"They’re running. From me.",
  "ghoul.next":"Next, please.",
  "ghoul.pair":"Two of you? I ought to charge admission.",
  "ghoul.trio":"Look at that. A full party. Where were you on opening day?",
  "ghoul.sword":"That’s the cheap one.",
  "ghoul.spear":"Should’ve sold him a shorter spear.",
  "ghoul.won":"Six customers. Nobody paid. Best day I’ve had in years.",
  "ghoul.draw":"They’re waiting for me to close. So am I.",
  "ghoul.me":"It’s me! Your shopkeeper!",
  "glass.left":"Tettel: Left, boss.",
  "glass.ask":"You could’ve just asked!",
  "glass.did":"Tettel: I did.",
  "glass.down":"Put. The fucking glass. Down!",
  "glass.table":"Tettel? Step away from the table.",
  "glass.care":"Careful with the—",
  "credits.free":"I’m free?",
  "credits.director":"Tettel.",
  "credits.after":"“Shh, boss. There’s a bit after the credits.”",
  "credits.bread":"“One waybread, please.”",
} as const;

type Key=keyof typeof thresholdLines;
const keyByText=new Map<string,Key>((Object.keys(thresholdLines) as Key[]).map(k=>[thresholdLines[k],k]));

const captionKey=(caption:string)=>keyByText.get(caption.split("   ·   ",1)[0]);

/** Decode the line selected by the same decision that produced the caption.
 * A prompt appended by the input device is never part of a recording.
 * Moving in and out of range must not restart a sentence. */
export function visitLines(sheet:CueSheet,visitors:readonly boolean[]){
  const used=new Set<Key>();
  return (caption:string)=>{
    const key=captionKey(caption);
    if(!key||used.has(key))return;
    const clip=sheet[key];
    if(!clip)return;
    used.add(key);
    const [start,length,index,alt,altLength]=clip;
    return index!==undefined&&visitors[index]&&alt!==undefined&&altLength!==undefined?
      {key,start:alt/1000,duration:altLength/1000}:{key,start:start/1000,duration:length/1000};
  };
}

/** The five long home exchanges have their own audio clock. Short responses
 * follow the player's decisions and never delay input or the shop clock. */
export function thresholdSpeech(sfx:GameSfx,kind:Journey,visitors:readonly boolean[]){
  const sheet=thresholdCues[kind];
  if(!sheet)return;
  const choose=visitLines(sheet,visitors);
  const control=new AbortController();
  const {signal}=control;
  let bus:ReturnType<GameSfx["visionVoiceBus"]>,buffer:AudioBuffer|undefined;
  let source:AudioBufferSourceNode|undefined,envelope:GainNode|undefined;
  let pending:ReturnType<typeof choose>,started=0,deadline=0;
  function load(){
    if(bus||sfx.visionVolume("voice")<=0)return;
    bus=sfx.visionVoiceBus();
    if(!bus)return;
    const {ctx}=bus;
    void fetch(import.meta.env.BASE_URL+"audio/voice/threshold-"+kind+".mp3",{signal})
      .then(res=>{if(!res.ok)throw Error(String(res.status));return res.arrayBuffer();})
      .then(bytes=>ctx.decodeAudioData(bytes))
      .then(decoded=>{if(!signal.aborted)buffer=decoded;})
      .catch(()=>{/* Captions remain authoritative even offline. */});
  }
  load();
  function stop(fade=false){
    if(!source||!envelope)return;
    const now=source.context.currentTime;
    if(fade){
      envelope.gain.setValueAtTime(1,now);
      envelope.gain.linearRampToValueAtTime(0,now+.018);
    }
    source.stop(now+(fade?.018:0));
    source=undefined;envelope=undefined;
  }
  function play(){
    if(!pending||!bus||!buffer||source||document.hidden||signal.aborted)return;
    const {ctx,gain}=bus;
    if(ctx.state!=="running"||performance.now()>deadline||pending.duration<=0)return;
    const node=ctx.createBufferSource();
    const volume=ctx.createGain();
    node.buffer=buffer;node.connect(volume);volume.connect(gain);
    source=node;envelope=volume;
    node.onended=()=>{
      node.disconnect();volume.disconnect();
      if(source===node){source=undefined;envelope=undefined;pending=undefined;}
    };
    started=ctx.currentTime;
    node.start(started,pending.start,pending.duration);
  }
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&source&&bus&&pending){
      const elapsed=Math.max(0,bus.ctx.currentTime-started);
      pending.start+=elapsed;pending.duration-=elapsed;
      stop();
    }else if(document.hidden){
      pending=undefined;
    }else if(pending){
      deadline=performance.now()+350;
      play();
    }
  },{signal});
  return {
    update(caption:string){
      if(document.hidden||signal.aborted)return;
      const cue=choose(caption);
      if(!sfx.visionVolume("voice")){stop();pending=undefined;return;}
      load();
      if(cue){
        stop(true);pending=cue;deadline=performance.now()+450;
      }
      if(!source&&pending&&(performance.now()>deadline||captionKey(caption)!==pending.key))pending=undefined;
      play();
    },
    dispose(){
      control.abort();stop();bus?.gain.disconnect();
      buffer=undefined;pending=undefined;
    },
  };
}
