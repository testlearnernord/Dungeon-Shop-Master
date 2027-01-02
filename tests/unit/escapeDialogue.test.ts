import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {thresholdLines,visitLines} from "../../src/game/escapeDialogue.ts";
import {thresholdCues,type CueSheet} from "../../src/game/escapeVoiceCues.ts";

test("each recorded response resolves from its own caption, once per visit",()=>{
  const keys=new Set<string>();
  for(const [room,sheet] of Object.entries(thresholdCues)){
    const take=visitLines(sheet,[]);
    const recording=readFileSync(new URL("../../public/audio/voice/threshold-"+room+".mp3",import.meta.url));
    assert.equal(recording.subarray(0,3).toString(),"ID3");
    const spans:number[][]=[];
    for(const id of Object.keys(sheet) as (keyof CueSheet)[]){
      assert.ok(!keys.has(id));
      keys.add(id);
      const caption=thresholdLines[id],clip=sheet[id]!;
      const first=take(caption+"   ·   E   Cast");
      assert.deepEqual(first,{key:id,start:clip[0]/1000,duration:clip[1]/1000});
      assert.equal(take(""),undefined);
      assert.equal(take(caption),undefined);
      spans.push([clip[0],clip[1]]);
      if(clip[2]!==undefined){
        const female=visitLines(sheet,[clip[2]===0,clip[2]===1]);
        assert.deepEqual(female(caption),{key:id,start:clip[3]!/1000,duration:clip[4]!/1000});
        spans.push([clip[3]!,clip[4]!]);
      }
    }
    let end=0;
    for(const [start,length] of spans.sort((a,b)=>a[0]-b[0])){
      assert.ok(start>=end+140&&length>300,room);
      end=start+length;
    }
    // Mono 80 kbit/s CBR. Catch truncated or mismatched reels.
    assert.ok(recording.length/10>=end+100,room);
  }
  assert.deepEqual([...keys].sort(),["lot.back","market.cold","vigil.answer"]);
});

test("silent dialogue does not consume or impersonate the returning customer's line",()=>{
  const use=visitLines(thresholdCues.market!,[true,false]);
  assert.equal(use("Take her hand   ·   E"),undefined);
  assert.equal(use(thresholdLines["lot.bid"]),undefined);
  assert.equal(use(thresholdLines["market.pie"]),undefined);
  assert.equal(use(thresholdLines["market.drops"]),undefined);
  assert.equal(use(thresholdLines["market.cold"])!.start,33.616);
  assert.equal(thresholdCues.home,undefined);
});

test("Galvik stays on captions for all visits, including the body in the coffin",()=>{
  assert.equal(thresholdCues.wake,undefined);
  assert.equal(thresholdCues.ghoul,undefined);
  assert.equal(thresholdLines["ghoul.forged"],"I sold you that sword!");
  assert.equal(thresholdLines["choices.freedom"],"Tettel, see if Alric’s still in the book.");
  assert.ok(!Object.values(thresholdLines).some(t=>/bloody/i.test(t)));
});
