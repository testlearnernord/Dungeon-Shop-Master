import {expect, test} from "@playwright/test";

test("Tettel concept art remains browser-decodable @ci-smoke",async({page})=>{
  await page.goto("./");
  const result=await page.evaluate(async()=>{
    const image=new Image();
    image.src=new URL("docs/assets/tettel-concept.webp",location.href).href;
    await image.decode();
    return {width:image.naturalWidth,height:image.naturalHeight};
  });
  expect(result).toEqual({width:400,height:300});
});
