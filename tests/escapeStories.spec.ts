import {test,expect} from "@playwright/test";

for(const [title,rooms,expected] of [
  ["the binding, valley, rescue, ferry, wake and market",
   ["choices","leash","daylight","trapdoor","ferry","wake","market"],
   ["choices","leash","daylight","fall","blackout","entrance","arrival","drag","shop","crossing","bank","vigil","refused","tomorrow","lightning","ashes","cold","claw"]],
  ["the other side, pension, both contracts, stair, reunion, mimic and well",
   ["table","retirement","replacement","replacement","stairs","lastCustomer","mimic","well"],
   ["trap","master","knock","customers","refuse","signature","claw",
     "recognition","embrace","teeth","swallowed","spit","strike","impact","title","cart","awake","grin"]],
  ["the Ghoul can clear the first two parties on real motor contact",
   ["ghoul"],["pair","trio","slain"]],
  ["the homecoming and portrait after a companion timeout",["home"],["hand","door","portrait"]],
  ["the six new escapes, both auction endings and the quiet portrait",
   ["home","boot","penny","penny","ghoul","glass","credits"],
   ["hand","door","portrait","winter","supper","bid","shift","slain","glass","paper","lift","curtain","encore"]],
] as const)test(title+" play to completion",async({page},info)=>{
  test.setTimeout(300000);
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/empty.html",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto("./empty.html");
  await page.exposeFunction("saveFrame",async(name:string,src:string)=>{
    if(!process.env.DSM_THRESHOLD_STILLS)return;
    const {writeFile}=await import("node:fs/promises");
    await writeFile(info.outputPath(name+".jpg"),Buffer.from(src.split(",")[1],"base64"));
  });
  const phases=await page.evaluate(async kinds=>(await import("/Dungeon-Shop-Master/tests/escapeFixture.ts"))
    .playRooms(kinds,window.saveFrame,kinds.length===1&&kinds[0]==="ghoul",kinds.length===1&&kinds[0]==="home"),[...rooms]);
  expect(phases).toEqual(expected);
  expect(errors).toEqual([]);
});
