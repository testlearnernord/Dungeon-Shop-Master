import {hasRoomPicture,shots,type prologueFrame} from "./game/galvikPrologue.ts";

/**
 * The GL buffer is not preserved between frames. Inspect it synchronously
 * after scene.render(), before the browser composites the separate HUD.
 * The outgoing canvas holds one end pose for the duration of a dissolve.
 */
export function createProloguePicture(root:HTMLElement,curtain:HTMLElement){
  const cover=document.createElement("canvas");
  cover.className="prologue-hold";
  cover.setAttribute("aria-hidden","true");
  const hold=cover.getContext("2d");
  const probe=document.createElement("canvas");
  probe.width=24;probe.height=14;
  let sample=probe.getContext("2d",{willReadFrequently:true});
  // Start loading the engine stills only after the menu choice. These
  // are the actual midpoint compositions, without any UI or captions.
  const plates=new Map(shots.map(({id})=>{
    const img=new Image();
    img.className="prologue-still";img.alt="";img.hidden=true;
    img.src=import.meta.env.BASE_URL+"assets/prologue/"+id+".webp";
    root.prepend(img);
    return [id,img];
  }));
  curtain.before(cover);
  let shot="",held="",nextCheck=0,visible=false;
  let plate:HTMLImageElement|undefined;
  function check(canvas:HTMLCanvasElement){
    if(!sample)return true;
    try{
      sample.drawImage(canvas,0,0,probe.width,probe.height);
      return hasRoomPicture(sample.getImageData(0,0,probe.width,probe.height).data);
    }catch{
      // Readback can be forbidden even if the scene itself is drawable.
      sample=null;
      return true;
    }
  }
  function remember(canvas:HTMLCanvasElement,image:HTMLCanvasElement|HTMLImageElement){
    if(!hold)return;
    cover.width=canvas.width;cover.height=canvas.height;
    hold.drawImage(image,0,0,cover.width,cover.height);
    held=shot;
  }
  return {
    present(canvas:HTMLCanvasElement,frame:ReturnType<typeof prologueFrame>,now:number){
      if(shot!==frame.id){
        // A very slow device may skip the last half-second altogether.
        if(held!==shot&&plate?.naturalWidth)remember(canvas,plate);
        if(plate){plate.hidden=true;plate.classList.remove("recovering");}
        shot=frame.id;plate=plates.get(shot);
        nextCheck=0;
      }
      const capture=frame.remaining<.46&&held!==shot;
      if(now>=nextCheck||capture){
        visible=check(canvas);
        nextCheck=now+(visible?650:180);
      }
      const still=!!plate&&plate.complete&&plate.naturalWidth>0&&!visible;
      if(still&&plate){
        plate.classList.remove("recovering");
        plate.hidden=false;
      }else if(visible&&plate&&!plate.hidden){
        plate.classList.add("recovering");
      }
      const picture=still?"still":visible?"live":"waiting";
      if(root.dataset.picture!==picture)root.dataset.picture=picture;
      // Do not fade the outgoing view into an empty GL buffer. If a
      // fallback is still downloading, keep the previous composition.
      const waiting=!visible&&!still;
      cover.style.opacity=String(held&&held!==shot?(waiting?1:frame.dissolve):0);
      curtain.style.opacity=String(!held?(waiting?1:frame.dissolve):0);
      if(capture&&!waiting)remember(canvas,still&&plate?plate:canvas);
      return visible;
    },
    dispose(){
      cover.remove();cover.width=cover.height=0;
      for(const img of plates.values())img.remove();
      plates.clear();
    },
  };
}
