import type {GameSfx} from "../gameSfx.ts";
import type {Journey} from "./escapeJourney.ts";
import {thresholdCues,type CueSheet} from "./escapeVoiceCues.ts";

/** The old mixed home takes contain a different Galvik and superseded
 * dialogue. The walk owns only the wind until the new exchanges are voiced. */
export function barleyWind(sfx:GameSfx){
  const wind=new Audio(import.meta.env.BASE_URL+"audio/sfx/barley.mp3");
  wind.loop=true;
  let started=false;
  const visibility=()=>{
    if(document.hidden)wind.pause();
    else if(started)void wind.play().catch(()=>{});
  };
  document.addEventListener("visibilitychange",visibility);
  return {
    update(air=1){
      wind.volume=sfx.visionVolume("environment")*air;
      if(!started){started=true;visibility();}
    },
    dispose(){
      document.removeEventListener("visibilitychange",visibility);
      wind.pause();wind.removeAttribute("src");wind.load();
    },
  };
}

/** Source of truth for both subtitles and recording keys. */
export const thresholdLines={
  "choices.home":"I meant our house.",
  "choices.freedom":"Tettel, see if Alric’s still in the book.",
  "choices.resign":"Two weeks? I’ll do two weeks.",
  "leash.heel":"No, hang on…",
  "daylight.warm":"Oh, that’s nice.",
  "daylight.dust":"Shit!",
  "trapdoor.arrival":"Oh, thank God. Give us a hand, Tettel.",
  "trapdoor.drag":"No, help me up.",
  "trapdoor.fell":"Tettel: I did. You fell over.",
  "trapdoor.shop":"Tettel, I’m still alive.",
  "trapdoor.till":"Here. Here’s fine.",
  "ferry.board":"What do I owe you?",
  "ferry.paid":"“Paid for. Step in the middle, there.”",
  "ferry.bank":"How much to take me back?",
  "wake.enter":"Who is it?",
  "wake.shift":"Your shift.",
  "market.pie":"“Can I have that one? Last one was cold in the middle.”",
  "market.why":"Why didn’t you bring it back?",
  "market.mill":"“I was halfway to the mill.”",
  "market.back":"Well, try it here. I’ll change it if it’s cold.",
  "market.drops":"“Two honey drops, please.”",
  "market.left":"You’ve left one.",
  "market.extra":"“That’s yours. You gave me one yesterday.”",
  "market.did":"Did I?",
  "market.tomorrow":"“See you tomorrow!”",
  "market.reply":"See you.",
  "market.cold":"“It’s cold.”",
  "market.again":"Here. Try this one.",
  "table.wall":"Oi! Down here!",
  "table.chest":"I can get round if you lift the first one.",
  "table.down":"Tettel!",
  "retirement.float":"Go on. Take it.",
  "retirement.supper":"You’ll do.",
  "retirement.loaves":"“Twenty-one loaves of waybread. On tick, please.”",
  "retirement.tell":"I’m retired. Go and see Tettel.",
  "retirement.word":"“We did. He said you took the book with you.”",
  "retirement.thoughtful":"Right. One at a time.",
  "deed.enter":"“Sign there, please, Mr Galvik.”",
  "deed.read":"Have you asked Tettel?",
  "deed.offer":"“I’m sure he’d say yes.”",
  "deed.refuse":"I know he would.",
  "deed.answer":"Take his name off.",
  "deed.name":"That said Tettel.",
  "deed.soul":"“I don’t have his signature.”",
  "deed.ask":"What have I signed?",
  "deed.renew":"“Your renewal.”",
  "stairs.stop":"Who’s there?",
  "stairs.alone":"“Are you on your own?”",
  "stairs.run":"Let me in. Someone’s coming.",
  "vigil.enter":"Tettel? It’s me.",
  "vigil.promise":"I said I’d be back before that burned down.",
  "vigil.answer":"“I know, boss. I blew it out.”",
  "mimic.count":"…ninety-eight, ninety-nine.",
  "mimic.hundred":"Hundred.",
  "mimic.one":"Hundred and one.",
  "well.wish":"I wish I could go down there myself.",
  "well.floor":"Oh, fuck.",
  "winter.ask":"How did you get out?",
  "winter.no":"“Out of the shop? I never took it.”",
  "winter.could":"You just said no?",
  "winter.first":"“First time they asked.”",
  "lot.sale":"“Lot sixteen. One shopkeeper. Step forward, please.”",
  "lot.who":"“You, Mr Galvik.”",
  "lot.price":"“A hundred gold. Fifty, then. Ten? One?”",
  "lot.last":"“I can take a bid from you, sir.”",
  "lot.bid":"All right. I’ll have him.",
  "lot.sold":"“Sold to Mr Galvik.”",
  "lot.back":"“Sold! To the gentleman in the back.”",
  "lot.owner":"Tettel, what are you doing?",
  "lot.shift":"Tettel: I didn’t know where they’d take you.",
  "ghoul.buyer":"Wait! You bought that off me!",
  "ghoul.me":"Easy. I’m just trying to get past you.",
  "ghoul.forged":"I sold you that sword!",
  "ghoul.retreat":"Tettel! Put a wall up!",
  "ghoul.draw":"I’m backing off, all right?",
  "glass.table":"Tettel, it’s me!",
  "glass.left":"Tettel: Go left, boss.",
  "glass.ask":"I can hear you. You don’t have to do that.",
  "glass.did":"Tettel: Oh. Sorry.",
  "glass.care":"Wait, my hand!",
  "credits.director":"Did you do all this?",
  "credits.after":"Tettel: Hang on, boss. There’s one more bit.",
  "credits.bread":"“Can I pay you on the way back up?”",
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

/** Short responses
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
