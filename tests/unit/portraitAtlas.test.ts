import test from "node:test";
import assert from "node:assert/strict";
import {portraitSourceRect,portraitCssFrame,portraitAssetPath,PORTRAIT_COUNT,availablePortraitIndex} from "../../src/game/portraitAtlas.ts";
test("HTML and canvas crops share the calibrated atlas centers without neighboring portraits",()=>{
  for(let index=0;index<25;index++){
    const {sx,sy,sw,sh}=portraitSourceRect({naturalWidth:350,naturalHeight:350},index);
    const col=index%5,row=Math.floor(index/5);
    assert(Math.abs(sx+sw/2-[41,108,175,241,308][col])<1e-8);
    assert(Math.abs(sy+sh/2-[40,107,175,242,309][row])<1e-8);
    assert(Math.abs(sw-66)<1e-8&&Math.abs(sh-66)<1e-8);
    assert(sx>=0&&sy>=0&&sx+sw<=350&&sy+sh<=350);
    const css=portraitCssFrame(index);
    const [x,y]=css.backgroundPosition.split(" ").map(parseFloat);
    assert(Math.abs(x/100*(350-sw)-sx)<1e-8);
    assert(Math.abs(y/100*(350-sh)-sy)<1e-8);
    assert(Math.abs(parseFloat(css.backgroundSize)-350/66*100)<1e-8);
  }
});
test("original atlas crop scales without changing the existing cells",()=>{
  const base=portraitSourceRect({naturalWidth:350,naturalHeight:350},0);
  const scaled=portraitSourceRect({naturalWidth:700,naturalHeight:700},0);
  for(const key of ["sx","sy","sw","sh"] as const)assert(Math.abs(scaled[key]-base[key]*2)<1e-8);
  assert.deepEqual(portraitCssFrame(24),portraitCssFrame(-1));
  assert.equal(portraitAssetPath(24),"assets/hero-portraits.webp");
});

test("portrait expansion uses all 64 exact row-major cells in canvas and CSS",()=>{
  for(let index=25;index<PORTRAIT_COUNT;index++){
    const local=index-25;
    assert.equal(portraitAssetPath(index),"assets/hero-portraits-expansion.webp");
    const {sx,sy,sw,sh}=portraitSourceRect({naturalWidth:1024,naturalHeight:1024},index);
    assert.deepEqual([sx,sy,sw,sh],[(local%8)*128,Math.floor(local/8)*128,128,128]);
    const css=portraitCssFrame(index);
    const [x,y]=css.backgroundPosition.split(" ").map(parseFloat);
    assert(Math.abs(x/100*(1024-sw)-sx)<1e-8);
    assert(Math.abs(y/100*(1024-sh)-sy)<1e-8);
    assert.equal(css.backgroundSize,"800% 800%");
  }
});

test("portrait expansion uses legacy only after an actual image failure",()=>{
  const ready={complete:true,naturalWidth:350};
  const images=(complete:boolean,naturalWidth:number)=>({
    "assets/hero-portraits.webp":ready,
    "assets/hero-portraits-expansion.webp":{complete,naturalWidth},
  });
  assert.equal(availablePortraitIndex(images(false,0),25,0),25);
  assert.equal(availablePortraitIndex(images(true,1024),25,0),25);
  assert.equal(availablePortraitIndex(images(true,0),25,0),0);
});
