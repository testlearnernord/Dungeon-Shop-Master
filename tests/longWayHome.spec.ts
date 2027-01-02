import {test,expect} from "@playwright/test";

test("walk home from the Dev Mode seal, take her hand and read the reply in the bedroom",async({page},info)=>{
  test.setTimeout(360000);
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  await page.locator("#menu-dev").click();
  await expect(page.locator("#save-status")).toContainText("Dev Mode",{timeout:50000});
  const ward=page.locator("#threshold"),body=page.locator("body");
  await page.evaluate(async()=>{
    // A fast frame can miss a line in a poll. Capture each chapter where
    // it actually appeared, independently from the audio playback probe.
    const ward=document.querySelector("#threshold")!;
    const caption=ward.querySelector("p")!;
    const keys={lane:"Who locked up?",bread:"Did you go back and check?",slow:"How much bread",
      hand:"Leave him the key tomorrow",tomorrow:"I’d like that."};
    new MutationObserver(()=>{
      for(const [name,words] of Object.entries(keys))if(caption.textContent?.includes(words))
        document.body.dataset[name]=ward.getAttribute("data-phase")??"walk";
    }).observe(caption,{childList:true,subtree:true,characterData:true});
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      const name=this.src.split("/").pop()?.split(".")[0];
      if(name&&["lane","bread","slow","hand","tomorrow","barley"].includes(name))
        this.addEventListener("playing",()=>{
          if(name!=="barley")document.body.dataset.obsoleteTake=name;
          else if(this.volume>0)document.body.dataset.barley=ward.getAttribute("data-phase")??"walk";
        },{once:true});
      return play.call(this);
    };
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer({x:-4,y:1.7,z:10.98});
  });
  await expect(page.locator(".ward-hint")).toContainText("Choose escape",{timeout:20000});
  await page.keyboard.press("e");
  await page.getByRole("button",{name:/The Long Way Home/}).click();
  await expect(ward).toHaveAttribute("data-journey","home",{timeout:45000});
  await expect(body).toHaveAttribute("data-lane","walk",{timeout:18000});
  await expect(body).toHaveAttribute("data-barley","walk");
  await expect(page.locator("#music-track")).toHaveText("The Long Way Home");
  await expect(page.locator("#hud .crosshair")).toBeVisible();
  if(process.env.DSM_THRESHOLD_STILLS)await page.screenshot({path:info.outputPath("field.jpg")});
  await page.keyboard.down("w");
  try{
    await expect(ward.locator("p")).toContainText("Take her hand",{timeout:225000});
  }finally{await page.keyboard.up("w");}
  await expect(body).toHaveAttribute("data-bread","walk");
  await expect(body).toHaveAttribute("data-slow","walk");
  await page.keyboard.press("e");
  await expect(ward).toHaveAttribute("data-phase","hand",{timeout:14000});
  await expect(body).toHaveAttribute("data-hand","hand");
  await expect(body).toHaveAttribute("data-tomorrow","portrait",{timeout:30000});
  await expect(ward).not.toHaveAttribute("data-journey","home",{timeout:14000});
  const back=await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer());
  expect(back.z).toBeLessThan(-10);
  expect(back.x).toBeCloseTo(-.85,1);
  await expect(page.locator(".ward-verdict")).toBeHidden();
  await expect(page.locator("#music-home-audio")).toHaveJSProperty("paused",true);
  await expect(body).not.toHaveAttribute("data-obsolete-take",/.+/);
  expect(errors).toEqual([]);
});
