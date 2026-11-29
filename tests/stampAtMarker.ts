import type {Page} from "@playwright/test";

/** Operate the real cashier button only when the rendered needle is inside
 * the actual success zone. Slow software-rendered frames may skip the
 * center; the whole highlighted zone is valid. Confirm stage advancement
 * instead of assuming a click was accepted (the real debounce may reject it). */
export async function stampAtMarker(page:Page):Promise<boolean>{
  return page.evaluate(()=>new Promise<boolean>(resolve=>{
    const deadline=performance.now()+15000;
    const root=document.querySelector<HTMLDialogElement>("#cashier-overlay");
    const stage=root?.querySelector(".cashier-stage-name");
    const initial=stage?.textContent;
    const settlement=root?.querySelector<HTMLElement>(".cashier-settlement");
    const frame=()=>{
      if(!root?.open||!stage||!settlement||performance.now()>deadline)return resolve(false);
      if(!settlement.hidden||stage.textContent!==initial)return resolve(true);
      const needle=root.querySelector<HTMLElement>(".cashier-needle");
      const target=root.querySelector<HTMLElement>(".cashier-target");
      const button=root.querySelector<HTMLButtonElement>(".cashier-stamp");
      if(!needle||!target||!button)return resolve(false);
      const position=parseFloat(needle.style.left),left=parseFloat(target.style.left);
      const right=left+parseFloat(target.style.width);
      // Avoid rounding exactly on either painted boundary.
      if(position>left+.05&&position<right-.05){
        button.click();
        if(!settlement.hidden||stage.textContent!==initial)return resolve(true);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }));
}
