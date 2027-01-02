import {expect,test} from "@playwright/test";

test("the market commits one cast even if the HQ manifest arrives after the deadline",async({page})=>{
  test.skip(process.env.DSM_HQ_RC!=="1","requires the HQ shop manifest");
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/empty.html",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto("./empty.html");
  let release!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  let waiting=false;
  await page.route("**/hq-gear-preview.json",async route=>{
    waiting=true;await gate;await route.continue();
  });
  const result=page.evaluate(async()=>{
    const {testCastDeadline}=await import("/Dungeon-Shop-Master/tests/escapeFixture.ts");
    return testCastDeadline();
  });
  try{await expect.poll(()=>waiting,{timeout:30000}).toBe(true);}
  finally{release();}
  expect(await result).toEqual({initial:false,expired:true,first:2,late:2,normal:2});
  expect(errors).toEqual([]);
});
