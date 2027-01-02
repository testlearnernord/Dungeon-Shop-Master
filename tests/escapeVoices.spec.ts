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
  expect(result).toEqual({count:124,bad:[]});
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
    const speech=thresholdSpeech({visionVoiceBus:()=>({ctx,gain:ctx.createGain()}),
      visionVolume:()=>volume},"market",[true,false]);
    speech.update(thresholdLines["market.butter"]);
    speech.update("");
    await ready;
    await new Promise(resolve=>requestAnimationFrame(resolve));
    speech.update("");
    const pie=thresholdLines["market.pie"];
    speech.update(pie+"   ·   E");
    speech.update(pie);
    volume=0;speech.update(thresholdLines["market.back"]);
    volume=1;speech.update(thresholdLines["market.back"]);
    speech.update(thresholdLines["market.drops"]);
    speech.dispose();
    speech.update(thresholdLines["market.extra"]);
    await ctx.close();
    return recorded;
  });
  expect(starts).toEqual([30.82,19.694]);
});
