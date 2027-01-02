import {expect,test} from "@playwright/test";

test.beforeEach(async({page})=>{
  await page.route("**/empty.html",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto("./empty.html");
});

test("every primary and alternate take decodes between silent boundaries",async({page})=>{
  const result=await page.evaluate(async()=>{
    const {thresholdCues}=await import("/Dungeon-Shop-Master/src/game/escapeVoiceCues.ts");
    const ctx=new OfflineAudioContext(1,1,44100);
    let count=0;
    const bad:string[]=[];
    for(const [kind,sheet] of Object.entries(thresholdCues)){
      const response=await fetch("./audio/voice/threshold-"+kind+".mp3");
      const data=await ctx.decodeAudioData(await response.arrayBuffer());
      const samples=data.getChannelData(0);
      function peak(a:number,b:number){
        let max=0;
        for(let i=Math.round(a*44.1);i<Math.round(b*44.1);i++)max=Math.max(max,Math.abs(samples[i]));
        return max;
      }
      function check(id:string,start:number,duration:number){
        count++;
        const end=start+duration;
        if(data.numberOfChannels!==1||end+100>data.duration*1000||peak(start,end)<.1||
           peak(start-100,start-10)>.003||peak(end+10,end+100)>.003)bad.push(id);
      }
      for(const [id,[start,length,,second,other]] of Object.entries(sheet)){
        check(id,start,length);
        if(second!==undefined)check(id,second,other);
      }
    }
    return {count,bad};
  });
  expect(result).toEqual({count:4,bad:[]});
});

test("a stale decode, mute or cancellation cannot start a late response",async({page})=>{
  const starts=await page.evaluate(async()=>{
    const {thresholdSpeech,thresholdLines}=await import("/Dungeon-Shop-Master/src/game/escapeDialogue.ts");
    const ctx=new AudioContext();
    await ctx.resume();
    const recorded:number[]=[];
    const create=ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource=()=>{
      const node=create();
      const start=node.start.bind(node);
      node.start=(at,offset,duration)=>{recorded.push(offset!);start(at,offset,duration);};
      return node;
    };
    let decoded!:()=>void;
    const ready=new Promise<void>(resolve=>{decoded=resolve;});
    const decode=ctx.decodeAudioData.bind(ctx);
    ctx.decodeAudioData=async(bytes:ArrayBuffer)=>{
      const buffer=await decode(bytes);decoded();return buffer;
    };
    let volume=1;
    const cast=()=>thresholdSpeech({visionVoiceBus:()=>({ctx,gain:ctx.createGain()}),
      visionVolume:()=>volume},"market",[true,false]);
    const speech=cast();
    speech.update(thresholdLines["market.cold"]);
    speech.update("");
    await ready;
    await new Promise(resolve=>requestAnimationFrame(resolve));
    speech.update("");
    speech.dispose();
    // Start another visit. Only the matching visitor can start a take.
    const next=cast();
    await new Promise<void>(resolve=>{decoded=resolve;});
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const pie=thresholdLines["market.cold"];
    next.update(pie+"   ·   E");
    next.update(pie);
    volume=0;next.update(thresholdLines["market.back"]);
    volume=1;next.update(thresholdLines["market.back"]);
    next.update(thresholdLines["market.drops"]);
    next.dispose();
    next.update(pie);
    await ctx.close();
    return recorded;
  });
  expect(starts).toEqual([33.616]);
});

test("the full cast speaks in the caption windows and both original Galvik excerpts survive",async({page})=>{
  const result=await page.evaluate(async()=>{
    const {lines,PROLOGUE_SECONDS}=await import("/Dungeon-Shop-Master/src/game/galvikPrologue.ts");
    const ctx=new OfflineAudioContext(1,1,48000);
    async function read(name:string){
      const response=await fetch("./audio/voice/"+name+".mp3");
      const data=await ctx.decodeAudioData(await response.arrayBuffer());
      return data.getChannelData(0);
    }
    const [original,edit]=await Promise.all([read("galvik-prologue"),read("galvik-prologue-alric")]);
    let leak=0,previous=0;
    const missing:string[]=[];
    function checkGap(end:number){
      for(let i=Math.ceil(previous*48000);i<Math.floor(end*48000);i++)
        leak=Math.max(leak,Math.abs(edit[i]));
    }
    for(const [a,b,words,speaker] of lines){
      // The reference leads the portrait caption by 180 ms. Allow MP3 filter tails.
      checkGap(a-(words.startsWith("Well, love.")?.21:.04));
      let energy=0;
      const start=Math.round(a*48000),end=Math.round(b*48000);
      for(let i=start;i<end;i++)energy+=edit[i]*edit[i];
      if(Math.sqrt(energy/(end-start))<.018)missing.push(speaker+" — "+words);
      previous=b+.04;
    }
    checkGap(PROLOGUE_SECONDS);
    // Normalised correlation tolerates the loss of a second MP3 encode.
    function match(from:number,at:number,duration:number){
      let dot=0,source=0,cut=0;
      for(let i=0;i<duration*48000;i++){
        const a=original[Math.round(from*48000)+i],b=edit[Math.round(at*48000)+i];
        dot+=a*b;source+=a*a;cut+=b*b;
      }
      return dot/Math.sqrt(source*cut);
    }
    return {duration:edit.length/48000,leak,missing,love:match(.66,33.82,1.9),warning:match(58.87,59.84,2.45)};
  });
  expect(result.duration).toBeCloseTo(106.6,2);
  expect(result.missing).toEqual([]);
  expect(result.leak).toBeLessThan(.001);
  expect(result.love).toBeGreaterThan(.97);
  expect(result.warning).toBeGreaterThan(.97);
});
