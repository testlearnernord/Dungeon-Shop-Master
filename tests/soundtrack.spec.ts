import { expect, test } from "@playwright/test";

test("music uses the correct deployed assets and tracks shop / boss scenes", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("./");
  await expect(page.locator("#day")).toHaveText("Day 1");
  await expect(page.locator("#music-track")).toHaveText("A Place to Return – Reimagined");
  await expect(page.locator("#music-status")).toContainText("first click");
  const sources = await page.locator("#music-panel audio").evaluateAll(nodes =>
    nodes.map(node => (node as HTMLAudioElement).src));
  // Home and credits own one element each. The well shares the combat element.
  expect(sources).toHaveLength(17);
  await expect(page.locator("#music-chase-audio")).toHaveCount(0);
  const filenames=sources.map(url=>new URL(url).pathname.split("/").pop());
  expect(new Set(filenames)).toEqual(new Set(["the-long-way-home.mp3","a-hero-at-last.mp3","a-road-through-snow.mp3","a-penny-for-tomorrow.mp3","the-things-that-remain.mp3","behind-the-fifth-door-quiet-hours.mp3",
    "beneath-the-threshold-v2.mp3","blood-on-credit.mp3","the-lean-season.mp3",
    "beneath-the-surface.mp3","no-safe-passage.mp3","desperate-measures.mp3",
    "a-place-to-return-reimagined.mp3","a-place-beneath-deep-below.mp3","a-place-to-die-reimagined-v10.mp3"]));
  for(const url of new Set(sources)){
    expect(url).toContain("/Dungeon-Shop-Master/audio/");
    expect((await page.request.head(url)).status()).toBe(200);
  }
  const gold = await page.locator("#merchant-gold").textContent();
  await page.locator("#open-arena").click();
  await expect(page.locator("#music-track")).toHaveText("A Place to Die – Reimagined V10");
  await page.locator("#close-arena").click();
  await expect(page.locator("#music-track")).toHaveText("A Place to Return – Reimagined");
  await expect(page.locator("#day")).toHaveText("Day 1");
  await expect(page.locator("#merchant-gold")).toHaveText(gold!);
  await page.locator("#open-dungeon").click();
  await expect(page.locator("#music-track")).toHaveText("A Place Beneath – Deep Below");
  await page.locator("#close-dungeon").click();
  await expect(page.locator("#music-track")).toHaveText("A Place to Return – Reimagined");
  expect(errors).toEqual([]);
});

test("mute and volume persist across reloads independently of campaign state", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("#music-toggle")).toHaveText("Mute");
  await page.locator("#music-toggle").click();
  await expect(page.locator("#music-toggle")).toHaveText("Unmute");
  await expect(page.locator("#music-status")).toHaveText("Music off");
  await page.locator("#music-volume").evaluate((slider: HTMLInputElement) => {
    slider.value = "17";
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.reload();
  await expect(page.locator("#day")).toHaveText("Day 1");
  await expect(page.locator("#music-toggle")).toHaveText("Unmute");
  await expect(page.locator("#music-volume")).toHaveValue("17");
  await page.locator("#music-toggle").click();
  await expect(page.locator("#music-toggle")).toHaveText("Mute");
});

test("music controls remain keyboard-accessible while watching Level 6", async ({ page }) => {
  await page.goto("./");
  await page.locator("#open-arena").click();

  await page.keyboard.press("m");
  await expect(page.locator("#music-toggle")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#music-toggle")).toHaveText("Unmute");

  await page.keyboard.press("Tab");
  await expect(page.locator("#music-volume")).toBeFocused();
  const volume = Number(await page.locator("#music-volume").inputValue());
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#music-volume")).toHaveValue(String(Math.min(100, volume + 1)));
});

test("boss music restarts when re-entering before its fade-out finishes", async ({ page }) => {
  await page.addInitScript(() => {
    const state = (element: HTMLMediaElement) => {
      const audio = element as HTMLMediaElement & { __paused?: boolean; __time?: number };
      return audio;
    };
    Object.defineProperty(HTMLMediaElement.prototype, "paused", {
      configurable: true,
      get() { return state(this).__paused ?? true; },
    });
    Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
      configurable: true,
      get() { return state(this).__time ?? 0; },
      set(value: number) { state(this).__time = value; },
    });
    HTMLMediaElement.prototype.play = function () {
      state(this).__paused = false;
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {
      state(this).__paused = true;
    };
  });
  await page.goto("./");
  await page.locator("#open-arena").click();
  await page.waitForTimeout(1200);
  await page.locator("#music-boss-audio").evaluate((audio: HTMLAudioElement) => {
    audio.currentTime = 42;
  });
  await page.locator("#close-arena").click();
  await page.locator("#open-arena").click();

  await expect.poll(() => page.locator("#music-boss-audio").evaluate((audio: HTMLAudioElement) =>
    audio.currentTime)).toBe(0);
});

test("failed incoming music stops the outgoing track", async ({ page }) => {
  await page.addInitScript(() => {
    const state = (element: HTMLMediaElement) => {
      const audio = element as HTMLMediaElement & { __paused?: boolean };
      return audio;
    };
    Object.defineProperty(HTMLMediaElement.prototype, "paused", {
      configurable: true,
      get() { return state(this).__paused ?? true; },
    });
    HTMLMediaElement.prototype.play = function () {
      if (this.id === "music-boss-audio") return Promise.reject(new Error("Playback unavailable"));
      state(this).__paused = false;
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {
      state(this).__paused = true;
    };
  });
  await page.goto("./");
  await page.locator("#open-arena").click();

  await expect(page.locator("#music-status")).toHaveText("Click to enable audio");
  await expect.poll(() => page.locator("#music-shop-audio").evaluate((audio: HTMLAudioElement) =>
    audio.paused)).toBe(true);
});

test("V arena temporarily balances Music / SFX without overwriting shop volumes @ci-smoke", async ({page}) => {
  await page.goto("./");
  const volume = async (selector: string, value: number) => {
    await page.locator(selector).evaluate((input: HTMLInputElement, value: number) => {
      input.value = String(value);
      input.dispatchEvent(new Event("input", {bubbles:true}));
    }, value);
  };
  await volume("#music-volume", 61);
  await volume("#sfx-volume", 23);
  await page.locator("#open-arena").click();
  await expect(page.locator("#music-volume")).toHaveValue("16");
  await expect(page.locator("#sfx-volume")).toHaveValue("40");
  await volume("#music-volume", 19);
  await volume("#sfx-volume", 48);
  await expect(page.locator("#music-volume")).toHaveValue("19");
  await expect(page.locator("#sfx-volume")).toHaveValue("48");
  await page.locator("#close-arena").click();
  await expect(page.locator("#music-volume")).toHaveValue("61");
  await expect(page.locator("#sfx-volume")).toHaveValue("23");
  await page.reload();
  await expect(page.locator("#music-volume")).toHaveValue("61");
  await expect(page.locator("#sfx-volume")).toHaveValue("23");
});

test("table approach and departure synchronize the new ambient pair in both directions @ci-smoke",async({page})=>{
  await page.addInitScript(()=>{
    // This is a deterministic media-clock test, not a decoder/network test.
    // Avoid native source loading/error events racing the mocked play promise.
    const NativeAudio=window.Audio;
    window.Audio=new Proxy(NativeAudio,{construct:()=>new NativeAudio()});
    type Media=HTMLMediaElement&{__paused?:boolean;__time?:number};
    Object.defineProperty(HTMLMediaElement.prototype,"paused",{configurable:true,get(){return (this as Media).__paused??true;}});
    Object.defineProperty(HTMLMediaElement.prototype,"currentTime",{configurable:true,get(){return (this as Media).__time??0;},set(value:number){(this as Media).__time=value;}});
    Object.defineProperty(HTMLMediaElement.prototype,"duration",{configurable:true,get(){return 180;}});
    HTMLMediaElement.prototype.play=function(){(this as Media).__paused=false;return Promise.resolve();};
    HTMLMediaElement.prototype.pause=function(){(this as Media).__paused=true;};
  });
  await page.goto("./?e2e-pause-world");
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
  // Prewarm scene diagnostics before unlocking media. Vite's one-time
  // dependency optimization can reload the page; no gesture or playback
  // assertion should straddle that navigation.
  for(let attempt=0;attempt<3;attempt++){
    try{
      await page.evaluate(async()=>{
        (await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtBlueprintFloor();
      });
      break;
    }catch(error){
      if(attempt===2)throw error;
      await page.waitForLoadState("domcontentloaded");
      await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
    }
  }
  await expect(page.locator("#music-track")).toHaveText("A Place to Return – Reimagined");
  // Exercise an explicit stop/start on the initialized controller rather
  // than relying on a global first-pointerdown racing async boot.
  const toggle=page.locator("#music-toggle");
  await expect(toggle).toHaveText("Mute");
  await toggle.click();
  await expect(toggle).toHaveText("Unmute");
  await toggle.click();
  const shop=page.locator("#music-shop-audio"),dungeon=page.locator("#music-dungeon-audio");
  await expect(page.locator("#music-status")).toHaveText("Playing");
  await expect.poll(()=>shop.evaluate((a:HTMLAudioElement)=>a.paused)).toBe(false);
  await expect.poll(()=>shop.evaluate((a:HTMLAudioElement)=>a.volume),{timeout:15000}).toBeCloseTo(.35,2);
  // Capture the real scene selection and media state on handoff failure.
  // The fake media clock stays unchanged; no production timing override.
  const snapshot=()=>page.evaluate(async()=>{
    const {inspectPlayer}=await import("/Dungeon-Shop-Master/tests/scene.ts");
    return {player:inspectPlayer(),
      scene:document.querySelector("#music-track")?.textContent,
      status:document.querySelector("#music-status")?.textContent,
      slider:(document.querySelector("#music-volume") as HTMLInputElement).value,
      tracks:[...document.querySelectorAll<HTMLAudioElement>("#music-panel audio")]
        .map(a=>({id:a.id,volume:a.volume,paused:a.paused,time:a.currentTime,
          muted:a.muted,error:a.error?.message??null}))};
  });
  const handoff=async(outgoing:typeof shop,incoming:typeof shop,expectedTime:number,title:string)=>{
    const history:unknown[]=[];
    try{
      await expect(page.locator("#music-track")).toHaveText(title);
      await expect.poll(()=>incoming.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(expectedTime);
      await expect.poll(()=>outgoing.evaluate((a:HTMLAudioElement)=>a.paused),{timeout:15000}).toBe(true);
      await expect.poll(async()=>{
        const state=await snapshot();
        history.push(state);
        return state.tracks.find(a=>a.id===(incoming===dungeon?"music-dungeon-audio":"music-shop-audio"))!.volume;
      }).toBeCloseTo(.35,2);
      expect(await outgoing.evaluate((a:HTMLAudioElement)=>a.volume)).toBe(0);
    }catch(error){
      console.error("Ambient handoff diagnostic "+JSON.stringify({title,expectedTime,history:history.slice(-6),final:await snapshot()}));
      throw error;
    }
  };
  await shop.evaluate((a:HTMLAudioElement)=>{a.currentTime=47.25;});
  await page.evaluate(async()=>{(await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtGalviksTable();});
  await handoff(shop,dungeon,47.25,"A Place Beneath – Deep Below");
  await dungeon.evaluate((a:HTMLAudioElement)=>{a.currentTime=68.5;});
  await page.evaluate(async()=>{(await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtBlueprintFloor();});
  await handoff(dungeon,shop,68.5,"A Place to Return – Reimagined");
  await page.locator("#music-variant").selectOption("2");
  await expect(page.locator("#music-track")).toHaveText("The Lean Season");
  await expect.poll(()=>page.locator("#music-shop-legacy-audio").evaluate((a:HTMLAudioElement)=>a.paused)).toBe(false);
  await page.reload();
  await expect(page.locator("#music-track")).toHaveText("The Lean Season");
});

test("exploration audio keeps its playhead through a fight and releases on leaving observation @ci-smoke",async({page})=>{
  await page.route("**/soundtrack-test-fixture",route=>route.fulfill({contentType:"text/html",body:"<!doctype html><html><body></body></html>"}));
  await page.goto("./soundtrack-test-fixture");
  await page.evaluate(async()=>{
    const {SceneSoundtrack}=await import("/Dungeon-Shop-Master/src/soundtrack.ts");
    const NativeAudio=window.Audio;
    window.Audio=new Proxy(NativeAudio,{construct:()=>new NativeAudio()});
    type Media=HTMLMediaElement&{__paused?:boolean;__time?:number};
    Object.defineProperty(HTMLMediaElement.prototype,"paused",{configurable:true,get(){return (this as Media).__paused??true;}});
    Object.defineProperty(HTMLMediaElement.prototype,"currentTime",{configurable:true,get(){return (this as Media).__time??0;},set(value:number){(this as Media).__time=value;}});
    Object.defineProperty(HTMLMediaElement.prototype,"duration",{configurable:true,get(){return 180;}});
    HTMLMediaElement.prototype.play=function(){(this as Media).__paused=false;return Promise.resolve();};
    HTMLMediaElement.prototype.pause=function(){(this as Media).__paused=true;};
    const panel=document.createElement("div");
    panel.id="music-panel";
    panel.innerHTML='<button id="music-toggle"></button><input id="music-volume"><span id="music-track"></span><span id="music-status"></span><div id="music-variant-row"><select id="music-variant"></select></div>';
    document.body.append(panel);
    localStorage.removeItem("dungeon-shop-master-music-v1");
    const controller=new SceneSoundtrack("dungeon");
    (window as any).__soundtrackTest=controller;
    // Toggle the isolated controller off/on without firing global unlock listeners.
    const toggle=panel.querySelector<HTMLButtonElement>("#music-toggle")!;
    toggle.click();toggle.click();
  });
  const dungeon=page.locator("#music-dungeon-audio"),combat=page.locator("#music-combat-audio");
  await expect.poll(()=>dungeon.evaluate((a:HTMLAudioElement)=>a.volume)).toBeCloseTo(.35,2);
  await dungeon.evaluate((a:HTMLAudioElement)=>{a.currentTime=41;});
  await page.evaluate(()=> (window as any).__soundtrackTest.setScene("combat",5.2,true));
  await expect.poll(()=>combat.evaluate((a:HTMLAudioElement)=>a.volume)).toBeCloseTo(.35,2);
  expect(await combat.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(20);
  expect(await dungeon.evaluate((a:HTMLAudioElement)=>({paused:a.paused,volume:a.volume}))).toEqual({paused:false,volume:0});
  const variant=page.locator("#music-variant");
  const previousCombat=page.locator("#music-combat-previous-audio");
  await variant.selectOption("1");
  await expect.poll(()=>previousCombat.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(5.2);
  await variant.selectOption("0");
  await expect.poll(()=>combat.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(20);
  // Boss variants have a different original cue. Check both directions.
  await page.evaluate(()=> (window as any).__soundtrackTest.setScene("boss",13.5,true));
  const boss=page.locator("#music-boss-audio"),previousBoss=page.locator("#music-boss-previous-audio");
  await expect.poll(()=>boss.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(20);
  await variant.selectOption("1");
  await expect.poll(()=>previousBoss.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(13.5);
  await variant.selectOption("0");
  await expect.poll(()=>boss.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(20);
  await dungeon.evaluate((a:HTMLAudioElement)=>{a.currentTime=53;});
  await page.evaluate(()=> (window as any).__soundtrackTest.setScene("dungeon"));
  await expect.poll(()=>dungeon.evaluate((a:HTMLAudioElement)=>a.volume)).toBeCloseTo(.35,2);
  expect(await dungeon.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(53);
  // Local playback and its manual skip must not inherit the LIVE override.
  await page.evaluate(()=> (window as any).__soundtrackTest.setScene("combat",0));
  await expect.poll(()=>combat.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(0);
  await page.evaluate(()=> (window as any).__soundtrackTest.skipCombatIntro(5.2));
  await expect.poll(()=>combat.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(5.2);
  await variant.selectOption("1");
  await expect.poll(()=>previousCombat.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(5.2);
  await variant.selectOption("0");
  await expect.poll(()=>combat.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(5.2);
  await page.evaluate(()=> (window as any).__soundtrackTest.setScene("shop"));
  await expect.poll(()=>dungeon.evaluate((a:HTMLAudioElement)=>a.paused)).toBe(true);
});
