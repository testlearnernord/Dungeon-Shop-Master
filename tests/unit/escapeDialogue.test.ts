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
    assert.ok(Math.abs(recording.length/10-end-260)<110,room);
  }
  assert.deepEqual(Object.keys(thresholdLines).filter(k=>!keys.has(k)).sort(),
    ["vigil.enter","vigil.promise","winter.ask","winter.could","winter.first","winter.no","winter.trail"]);
});

test("actions, unrelated captions and the other customer never choose a take",()=>{
  const use=visitLines(thresholdCues.market!,[true,false]);
  assert.equal(use("Take her hand   ·   E"),undefined);
  assert.equal(use(thresholdLines["lot.bid"]),undefined);
  assert.equal(use(thresholdLines["market.pie"])!.start,thresholdCues.market!["market.pie"]![3]!/1000);
  assert.equal(use(thresholdLines["market.drops"])!.start,thresholdCues.market!["market.drops"]![0]/1000);
  assert.equal(thresholdCues.home,undefined);
});

test("a Ghoul retains the surprise of the cheap sword after entering the hunt",()=>{
  const use=visitLines(thresholdCues.ghoul!,[]);
  assert.equal(use(thresholdLines["ghoul.awake"])?.key,"ghoul.awake");
  assert.equal(use(thresholdLines["ghoul.buyer"])?.key,"ghoul.buyer");
  assert.equal(use(thresholdLines["ghoul.sword"])?.key,"ghoul.sword");
  assert.ok(!Object.values(thresholdLines).some(t=>/bloody/i.test(t)));
});
