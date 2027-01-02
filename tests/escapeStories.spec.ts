import {test,expect} from "@playwright/test";

test("the other side, pension, both contracts, stair, reunion, mimic and well play to completion",async({page},info)=>{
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
  const phases=await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/escapeFixture.ts")).playRooms(
    ["table","retirement","replacement","replacement","stairs","lastCustomer","mimic","well"],window.saveFrame));
  expect(phases).toEqual(["trap","master","knock","customers","refuse","signature","gate","hatch",
    "recognition","embrace","teeth","swallowed","spit","strike","impact","title","cart","awake","grin"]);
  expect(errors).toEqual([]);
});
