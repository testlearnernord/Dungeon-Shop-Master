import {TETTEL_BIND_FACE_FORWARD_LOCAL} from "../src/game/tettelArmPose.ts";
import {displayKeepsakes} from "../src/game/escapeKeepsakes.ts";
import {Ray} from "@babylonjs/core/Culling/ray";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {Engine} from "@babylonjs/core/Engines/engine";
import {Scene} from "@babylonjs/core/scene";
import {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {createGameState} from "../src/game/gameState.ts";
import {createMerchantActions} from "../src/game/merchantActions.ts";
import {createEscapeRoom} from "../src/game/escapeRooms.ts";
import type {Journey} from "../src/game/escapeJourney.ts";
import type {GameSfx} from "../src/gameSfx.ts";
import {GameStore} from "../src/game/gameStore.ts";
import {setupWallPortraitVisuals} from "../src/game/wallPortraitVisuals.ts";
import {Shop} from "../src/game/shop.ts";
import {setupCellarTableVisuals} from "../src/game/cellarTableVisuals.ts";
import {buildWorld} from "../src/game/world.ts";
import {createTettelVisual} from "../src/game/tettelVisual.ts";

// Measure the rendered skin against actual mesh bounds, independently of
// the runtime support sampler. The back foot can be two treads uphill.
function checkRescueContact(scene:Scene,dragging:boolean){
  const porter=scene.getTransformNodeByName("employee-curse-rescue")!;
  const stairs=scene.meshes.filter(m=>m.metadata?.kind==="exit"&&m.name.includes("-step-"));
  if(!stairs.length)throw Error("missing the live exit steps");
  const boxes=stairs.map(step=>{
    step.computeWorldMatrix(true);return step.getBoundingInfo().boundingBox;
  });
  const skins=[porter.getChildMeshes().find(m=>m.skeleton)!];
  if(dragging)skins.push(scene.getMeshByName("galvik-dragged-skin")!);
  for(const mesh of skins){
    const world=mesh.computeWorldMatrix(true),p=Vector3.Zero();
    mesh.skeleton!.prepare(true);
    const xyz=mesh.getPositionData(true,true)!;
    let clearance=Infinity;
    for(let i=0;i<xyz.length;i+=3){
      Vector3.TransformCoordinatesFromFloatsToRef(xyz[i],xyz[i+1],xyz[i+2],world,p);
      let floor=.05;
      for(const {minimumWorld:a,maximumWorld:b} of boxes)
        if(p.x>=a.x&&p.x<=b.x&&p.z>=a.z&&p.z<=b.z)floor=Math.max(floor,b.y);
      clearance=Math.min(clearance,p.y-floor);
    }
    if(clearance<-.003||mesh===skins[0]&&clearance>.012)
      throw Error(mesh.name+" missed the stairs by "+clearance+" m");
  }
}

// Test the deforming finger pad, independently of the arm solver. A
// correct wrist or fingertip bone can still leave the skin in mid-air.
function checkFinger(scene:Scene,side:"Right"|"Left",target:Vector3){
  const actor=scene.getTransformNodeByName("employee-table")!;
  const skin=actor.getChildMeshes().find(m=>m.skeleton)!;
  const joints=new Set(skin.skeleton!.bones.filter(b=>b.name.includes(side+"HandIndex")).map(b=>b.getIndex()));
  const world=skin.computeWorldMatrix(true);
  skin.skeleton!.prepare(true);
  const xyz=skin.getPositionData(true,true)!;
  const indices=skin.getVerticesData("matricesIndices")!,weights=skin.getVerticesData("matricesWeights")!;
  const point=Vector3.Zero(),low=new Vector3(0,Infinity,0);
  for(let i=0;i<xyz.length/3;i++){
    for(let k=i*4;k<i*4+4;k++)if(weights[k]>.2&&joints.has(indices[k])){
      Vector3.TransformCoordinatesFromFloatsToRef(xyz[3*i],xyz[3*i+1],xyz[3*i+2],world,point);
      if(point.y<low.y)low.copyFrom(point);
      break;
    }
  }
  const miss=Vector3.Distance(low,target)/actor.scaling.y;
  if(!(miss<.0018))throw Error(side+" index missed contact by "+miss+" m");
}

export async function playRooms(kinds:Journey[],snap:(name:string,src:string)=>Promise<void>,holdAttack=false,expireCast=false){
  const canvas=document.createElement("canvas");
  canvas.width=800;canvas.height=486;document.body.append(canvas);
  const engine=new Engine(canvas,true,{preserveDrawingBuffer:true});
  const shop=new Scene(engine);buildWorld(shop);
  const employee=createTettelVisual(shop,"fixture");
  const player=new UniversalCamera("shop",new Vector3(0,1.7,0),shop);
  player.minZ=.04;
  const fresh=createGameState(7351);
  const store=new GameStore({...fresh,cellarTable:{...fresh.cellarTable,x:-2,z:-27,rotation:1}});
  const tabletop=kinds.some(k=>k==="table"||k==="glass");
  if(tabletop)store.enableLiveDungeon();
  if(kinds.includes("mimic"))new Shop(shop,store);
  const state=store.state,before=JSON.stringify(state);
  const visuals=tabletop?setupCellarTableVisuals(shop,store):undefined;
  setupWallPortraitVisuals(shop,store);
  const sounds:string[]=[];
  const sfx={placedAmbience:()=>({update(){},stop(){}}),visionVolume:()=>0,play:(name:string)=>sounds.push(name),marketAmbience:()=>({update(){},stop(){}}),
    prepareCombatSamples(){},cartRide:()=>({update(){},stop(){}}),shaftWind:()=>({follow(){},stop(){}}),soundEnabled:false,soundVolume:0} as unknown as GameSfx;
  const phases:string[]=[];
  try{
    const display=displayKeepsakes(shop);
    display(3,()=>employee);
    const sweet=shop.getTransformNodeByName("last-honey-drop");
    const pin=shop.getTransformNodeByName("tettels-forget-me-not");
    if(!sweet?.parent||sweet.parent!==shop.getMeshByName("counter-top")||pin?.parent!==employee.root)
      throw Error("keepsake is detached");
    display(0,()=>employee);
    if(sweet.isEnabled()||pin.isEnabled())throw Error("keepsakes leaked between campaigns");
    for(const kind of kinds){
      sounds.length=0;
      const count=engine.scenes.length;
      player.rotation.setAll(0);
      const {scene,lens,story,walk,afterWalk,cords,render}=createEscapeRoom({shop,player,state,sfx,employee:()=>employee,
        table:()=>({visuals:visuals!,floor:kind==="glass"?3:1})},kind);
      const p=lens.position,eye=lens.rotation;
      async function draw(name:string){
        render();
        await scene.whenReadyAsync();
        if(story?.render)await shop.whenReadyAsync();
        render();
        await snap(kind+"-"+name,canvas.toDataURL("image/jpeg",.9));
      }
      async function enclosed(){
        const background=story?.render?shop:scene;
        const rotation=eye.clone(),clear=background.clearColor.clone();
        background.clearColor.set(1,0,1,1);
        for(const [yaw,pitch] of [[0,0],[Math.PI,0],[0,-1.23],[-1.57,0],[1.57,0],[0,1.23]]){
          eye.set(pitch,yaw,0);
          render();
          const pixels=await engine.readPixels(0,0,canvas.width,canvas.height);
          let missing=0;
          for(let i=0;i<pixels.length;i+=4)
            if(pixels[i]>248&&pixels[i+1]<7&&pixels[i+2]>248)missing++;
          if(missing>canvas.width*canvas.height*.001)throw Error(kind+" exposed the clear colour at "+yaw+","+pitch);
        }
        eye.copyFrom(rotation);background.clearColor.copyFrom(clear);
      }
      if(!story){
        if(!afterWalk&&kind!=="choices")throw Error("missing corridor clock");
        const tether=kind==="leash";
        let ash=0;
        const hands=createMerchantActions(scene,lens,()=>false,()=>0,()=>true,()=>({ash}),cords);
        await hands.ready;
        p.z=tether?21:6;
        for(let i=0;i<20;i++)walk(.05);
        await draw("approach");
        if(tether){
          const knots=scene.meshes.filter(m=>m.name==="curse-knot"&&m.isEnabled());
          if(knots.length!==2||knots.some(k=>!k.parent?.name.startsWith("galvik-grounded-body-cuff-")))
            throw Error("unbound");
          eye.y=Math.PI;afterWalk!(.05,0);await draw("seal");eye.y=0;
        }
        if(kind==="daylight"){p.z=11.2;walk(.05);await draw("valley");await enclosed();
          const terrain=scene.getMeshByName("freedom")!;
          for(const x of [-2,0,2])for(const z of [-1,2,5,7]){
            const ray=new Ray(new Vector3(x,4,z),Vector3.Down(),4);
            if(ray.intersectsMesh(terrain).hit)throw Error("the meadow cuts through the corridor");
          }
          eye.y=Math.PI;await draw("portal");eye.set(.18,0,0);
          const skin=scene.getMeshByName("galvik-grounded-body-skin")!;
          ash=.24;await draw("fingertips");
          if(!skin.isEnabled()||!scene.getMeshByName("galvik-embers"))
            throw Error("the bind skin is missing from the burn");
          ash=.98;scene.render();
          if(skin.isEnabled())throw Error("merchant survived daylight");
          eye.x=0;ash=0;
        }
        if(kind==="choices"){
          // A single large step can hop over an invisible stop at the seam.
          while(p.z<9.35){
            const last=p.z;
            p.z+=.02;
            walk(.01);
            if(p.z<=last)throw Error("blocked before crossing");
          }
          p.z+=.02;
        }else p.z=tether?26:13.9;
        if(walk(.05)!==(kind==="choices"?1:0))throw Error("missing return");
        afterWalk?.(.05,.94);scene.render();
        if(tether&&scene.getMeshByName("curse-thread")?.isEnabled())throw Error("binding did not release");
        if(sounds.join(",")!==(tether?"binding-taut":"portal-lock"))throw Error("repeated latch");
        phases.push(kind);hands.dispose();scene.dispose();
        if(engine.scenes.length!==count||shop.activeCamera!==player||JSON.stringify(state)!==before)
          throw Error(kind+" leaked a scene, camera or world change");
        continue;
      }
      const step=(seconds:number)=>{
        let result=-1;
        for(let i=0;i<Math.round(seconds*20)&&result<0;i++)result=story!.walk(.05);
        return result;
      };
      if(expireCast)story.castReady?.(true);
      const cast=kind==="ghoul"?["hunters",1] as const:kind==="replacement"?["notary",1] as const:
        kind==="penny"?["auction",6] as const:kind==="retirement"?["visitor",6] as const:kind==="market"?["neighbour",2] as const:null;
      const hq=!!cast&&import.meta.env.VITE_HQ_SHOP_PREVIEW==="1";
      // The fixture seeks through fishing much faster than a player. Let the
      // background queue load before seeking to the knock.
      const assembled=()=>!hq||!cast||Array.from({length:cast[1]},(_,i)=>
        scene.getTransformNodeByName(cast[0]+"-"+i+"-hq:anchor")?.isEnabled()).every(Boolean);
      // Development can be preparing all six unbaked portraits on one worker.
      const deadline=performance.now()+(kind==="retirement"||kind==="ghoul"||kind==="penny"?90000:40000);
      while((!assembled()||story.castReady?.()===false)&&performance.now()<deadline)
        await new Promise(r=>setTimeout(r,40));
      if(!assembled()||story.castReady?.()===false)throw Error(kind+" never assembled the cast");
      const viewer=kind==="lastCustomer"||kind==="home"||kind==="well"||kind==="retirement"||kind==="penny"?
        createMerchantActions(scene,lens,()=>false,()=>0,()=>!!story.merchantView,()=>story.merchantView??{}):null;
      await viewer?.ready;
      story.walk(0);
      await draw("start");
      if(kind==="table"||kind==="glass"){
        const chamber=shop.getTransformNodeByName("cellar-table-diorama-root")!;
        const actor=scene.getTransformNodeByName("employee-table")!;
        if(!chamber.isEnabled()||chamber.metadata.floor!==(kind==="glass"?3:1)||
          actor.metadata.tripoStatus!=="ready"||actor.scaling.y<60||scene.getTransformNodeByName("tettels-glove"))
          throw Error("missing the selected LIVE table or worker");
        step(2);
        await draw("land");
        eye.x=-.83;await draw("look");eye.x=0;
      }
      step(.1);
      if(kind==="table"||kind==="glass"||kind==="boot"||kind==="retirement"||kind==="ghoul")await enclosed();
      if(kind==="wake"){
        const guest=scene.getTransformNodeByName("employee-mourner")!;
        const head=guest.getChildTransformNodes().find(n=>n.name==="mixamorig:Head")!;
        const looks:Vector3[]=[];
        for(const z of [3,5.8]){
          p.z=z;eye.y=z<4?1:2.1;
          for(let n=0;n<6;n++)step(.1);
          await draw("mourner"+z);
          if(!guest.isEnabled()||!head)throw Error("missing mourner");
          looks.push(Vector3.TransformNormal(TETTEL_BIND_FACE_FORWARD_LOCAL,head.computeWorldMatrix(true)).normalize());
        }
        if(Vector3.Distance(looks[0],looks[1])<.2)throw Error("Tettel did not turn");
        eye.y=0;
      }
      let end=-1;
      if(kind==="trapdoor"||kind==="wake"||kind==="ferry"){
        p.z=kind==="trapdoor"?5:kind==="ferry"?6.5:8;
        end=step(.1);
      }
      if(kind==="table"){
        p.z=3.65;step(.55);await draw("tap");
        checkFinger(scene,"Right",new Vector3(-3.84,0,9.33));
        step(.65);
        if(p.z>3.1)throw Error("walked through first wall");
        await draw("wall");
        p.x=2.74;p.z=6.9;step(1.1);p.x=-2.64;p.z=10;step(.1);
        p.x=.37;p.z=12.4;end=step(.1);
      }
      if(kind==="market"){
        await enclosed();step(2.6);await draw("pie");
        if(story.caption!().indexOf("cold in the middle")<0)throw Error("wrong first order");
        if(!story.interact!())throw Error("missing pie customer");
        step(1);
        if(!story.caption!().includes("cold in the middle")||story.interact!())throw Error("cut off the first order");
        step(3);
        if(!story.caption!().includes("bring it back"))throw Error("lost Galvik’s question");
        step(2);
        if(!story.caption!().includes("mill"))throw Error("missing the buyer’s explanation");
        step(2.4);
        if(!story.caption!().includes("change it"))throw Error("lost the refund promise");
        step(2.6);await draw("order");
        if(!story.interact!())throw Error("missing honey drop customer");
        step(1);
        if(!story.caption!().includes("honey drops")||story.interact!())throw Error("cut off the second order");
        step(1.8);
        if(!story.caption!().includes("left one"))throw Error("lost the second sweet");
        step(2);await draw("gift");
        if(!story.caption!().includes("yesterday"))throw Error("missing the gift’s context");
        step(2.1);
        if(!story.caption!().includes("Did I?"))throw Error("forgot the reply");
        if(!scene.getTransformNodeByName("gift")?.isEnabled())throw Error("missing the extra sweet");
        end=step(1.1);
        if(sounds.filter(c=>c==="register-cash").length!==2)throw Error("wrong market sale count");
      }
      if(kind==="retirement"){
        if(story.interact!())throw Error("sat down from the door");
        p.z=2;step(.1);if(p.z>1.45)throw Error("walked through the wing chair");
        for(const x of [-1.12,1.12]){
          p.x=x;p.z=2.44;step(.1);
          if(!story.caption!().includes("Sit down"))throw Error("missing the side approach");
        }
        p.z=3.63;step(.1);p.x=0;step(.1);
        if(!story.caption!().includes("Sit down"))throw Error("missing the front approach");
        eye.y=Math.PI;eye.x=.42;await draw("chair");
        p.x=1.12;step(.1);p.z=1.22;step(.1);p.x=0;eye.setAll(0);step(.1);
        if(!story.interact!())throw Error("missing rear approach");
        function checkChair(){
          if(p.z>1.47&&p.z<3.36&&Math.abs(p.x)<.91&&p.y>1.66)
            throw Error("through the backrest");
        }
        for(let i=0;i<56;i++){step(.05);checkChair();}
        if(!story.interact!())throw Error("could not cast");
        step(2.4);
        eye.x=.25;await draw("fish");
        const grip=scene.getTransformNodeByName("galvik-grounded-body-grip-1")!;
        const rod=story.merchantView?.fishing;
        if(!grip.isEnabled()||!rod||Vector3.Distance(grip.computeWorldMatrix(true).getTranslation(),rod)>.045)
          throw Error("the lakeside rod is floating");
        const acrossLake=new Ray(p.clone(),new Vector3(0,0,1),19);
        if(scene.pickWithRay(acrossLake,m=>m.name==="freedom")?.hit)
          throw Error("the hillside crosses the view from the fishing chair");
        story.interact!();
        eye.set(.37,-.61,0);
        end=step(8);
        if(eye.x!==.37||eye.y!==-.61)throw Error("stowing the rod snapped the chair view");
        if(!sounds.includes("fishing-catch"))throw Error("no catch");
      }
      if(kind==="replacement"){
        await enclosed();
        const sign=phases.includes("refuse");
        p.z=3.21;eye.x=-.3;eye.y=sign?.25:-.25;
        step(.1);if(story.interact!())throw Error("signed above the paper");
        eye.x=.38;eye.y=0;step(.1);if(story.interact!())throw Error("signed in the gutter");
        eye.y=sign?.25:-.25;step(.1);
        p.z=1;step(.1);if(story.interact!())throw Error("remote choice");
        p.z=3.08;step(.1);
        if(!story.caption!().includes("asked Tettel"))throw Error("missing the question");
        step(2);
        if(!story.caption!().includes("say yes"))throw Error("missing Joss’s offer");
        step(2.5);
        await draw(sign?"sign":"contract");
        if(!story.caption!().includes(sign?"Sign":"Refuse")||!story.interact!()||story.interact!())
          throw Error("not a single deliberate choice");
        end=step(.1);
        if(end!==Number(sign))throw Error("wrong decision");
      }
      if(kind==="stairs"){
        // Closed sky alone cannot catch a tree growing through a tread.
        const basin=scene.getMeshByName("freedom")!;
        const vertices=basin.getVerticesData("position")!;
        const world=basin.computeWorldMatrix(true);
        for(let i=0;i<vertices.length;i+=3){
          if(vertices[i+1]<0||vertices[i+1]>22.5)continue;
          const v=Vector3.TransformCoordinates(Vector3.FromArray(vertices,i),world);
          if(Math.hypot(v.x-3.35,v.z)<4.83)throw Error("terrain inside the tower");
        }
        const arc=(a:number)=>{
          p.x=3.35-3.35*Math.cos(a);p.z=3.35*Math.sin(a);
          eye.y=a;const result=step(.05);
          if(eye.y!==a||player.rotation.y!==0)throw Error("the tower turned the controller");
          return result;
        };
        for(let i=0;i<60;i++){p.z+=.18;step(.05);}
        if(p.y>3.32||eye.y!==0)throw Error("holding W climbed the tower");
        const top=5.9*Math.PI;
        for(let i=20;i<=308;i++){
          const a=Math.min(top,i*.061);
          arc(a);
          if(i===130){
            const count=sounds.length;step(1);
            if(sounds.slice(count).join()!=="hero-step,hero-step")throw Error("no follower on the stairs");
          }
          if(i===168||i===270)await draw("level"+i);
        }
        if(p.y<19||!sounds.includes("tower-echo"))throw Error("stairs");
        eye.y=6*Math.PI+.13;await draw("gate");await enclosed();
        step(3.96);await draw("visitor");
        if(story.score!=="chase"||!sounds.includes("ghoul-aggro"))throw Error("lost the chase");
        const lower=scene.getTransformNodeByName("dungeon-ghoul-pursuer-1")!;
        if(!lower.isEnabled()||lower.position.y!==9)throw Error("missing the second runner");
        for(let i=0;i<200&&end<0;i++){
          const a=top-i*.066;
          p.x=3.35-3.35*Math.cos(a);p.z=3.35*Math.sin(a);
          eye.y=a+Math.PI;eye.x=.34;
          end=step(.05);
          if(i===75)await draw("descent");
        }
        if(p.y>14||p.y<9||!sounds.includes("ghoul-attack"))throw Error("the lower runner missed");
      }
      if(kind==="lastCustomer"){
        if(story.castReady?.()!==true||story.interact?.())throw Error("unavailable or remote Tettel");
        await enclosed();
        p.set(-1.4,1.7,-7);step(.1);
        if(p.z< -6.24)throw Error("walked through the bedroom pier");
        p.set(0,1.7,-9.6);step(.1);await draw("portrait");
        p.set(-1.4,1.7,-7);step(.1);
        if(p.z> -7.62)throw Error("backed through the bedroom pier");
        p.set(-.85,1.7,-16.1);step(.1);await draw("stairs");await enclosed();
        if(Math.abs(p.y+.5)>.02)throw Error("missed the ramp");
        p.z=-10;step(.2);
        p.z=-21;step(.2);eye.y=2.46;await draw("cellar");
        p.set(5.5,0,-29);eye.set(.41,0,0);
        if(step(2)>=0||story.interact?.())throw Error("the vigil should wait for Galvik");
        eye.y=Math.PI;step(.2);await draw("waiting");await enclosed();
        if(!story.interact?.()||story.interact?.())throw Error("recognition must happen once");
        end=step(.1);
      }
      if(kind==="mimic"){
        p.z=2.97;step(1.76);await draw("bait");
        p.z=5.56;step(.1);eye.x=.52;await draw("gold");eye.x=0;
        p.z=8.5;end=step(.1);await enclosed();
      }
      if(kind==="well"){
        player.rotation.x=1.21;
        if(story.interact!("keyboard"))throw Error("jumped too far from the rim");
        p.z=2.3;step(4);
        if(p.z!==2.24||story.interact!("pointer")||!story.caption?.().includes("Jump")||
          !story.interact!("keyboard")||story.interact!("keyboard"))throw Error("the well requires one E at the rim");
        step(1.7);await draw("fall");
        if(eye.x>Math.PI/2)throw Error("well dive turned the horizon upside down");
        player.rotation.x=0;
        step(2.31);await draw("foundry");
        if(story.score!=="chase"||story.gain!==1)throw Error("missing the landing cue");
        p.x=4.26;p.z=-3.4;step(1.58);
        if(p.x!==4.26||p.z!==-3.4)throw Error("movement in the arena was blocked");
        end=step(30);
        if(!sounds.includes("troll-swing"))throw Error("no pursuit");
      }
      if(kind==="boot"){
        p.z=11.6;eye.y=Math.PI;step(.1);if(story.interact!())throw Error("knocked facing the forest");
        eye.y=0;step(.1);await draw("hearth");
        if(!story.interact!()||story.interact!())throw Error("expected a single knock");
        end=step(.1);
      }
      if(kind==="penny"){
        if(story.interact!())throw Error("rang from the door");
        p.z=8;eye.y=Math.PI;step(.15);
        if(p.z>3.55||story.interact!())throw Error("rang behind the player");
        eye.y=0;eye.x=.34;step(.1);await draw("bell");
        if(!story.interact!()||story.interact!())throw Error("double ring");
        eye.x=0;step(5.9);await draw("point");
        if(hq){
          const nodes=scene.getTransformNodeByName("auction-1-hq:anchor")!.getChildTransformNodes();
          const pointing=["Left","Right"].some(side=>{
            const at=(part:string)=>nodes.find(n=>n.name.endsWith("mixamorig:"+side+part))!.computeWorldMatrix(true).getTranslation();
            const finger=at("HandIndex1"),direction=at("HandIndex4").subtract(finger).normalize();
            return Math.abs(finger.y-p.y)<.22&&Vector3.Dot(direction,p.subtract(finger).normalize())>.96;
          });
          if(!pointing)throw Error("the witness never pointed at the lot");
        }
        step(2);
        if(story.interact!())throw Error("spent a hundred gold");
        await draw("gold");step(7.2);
        if(!story.caption!().includes("Bid")||sounds.filter(s=>s==="auction-bell").length!==6)
          throw Error("lost the final bid");
        await draw("penny");
        const pass=phases.includes("bid");
        if(pass){
          p.z=-3;eye.y=Math.PI;step(.1);
          if(story.interact!())throw Error("bid from the corridor");
          end=step(6);
        }else{
          if(!story.interact!()||story.interact!())throw Error("multiple bids");
          end=step(.1);
        }
        if(end!==Number(!pass))throw Error("wrong buyer");
      }
      if(kind==="ghoul"&&holdAttack){
        story.controls!.set("Mouse0",true);
        // Keep looking at the nearest living opponent. No HP, pose or
        // contact injection. The final group should punish a held attack.
        const party=Array.from({length:6},(_,i)=>scene.getTransformNodeByName("hunters-"+i)!);
        const gap=(root:typeof party[number])=>Math.hypot(root.position.x-p.x,root.position.z-p.z);
        for(let i=0;i<3000&&end<0;i++){
          const active=party.filter(h=>h.isEnabled()&&h.metadata?.phase!=="dead").sort((a,b)=>gap(a)-gap(b));
          if(active[0])eye.y=Math.atan2(active[0].position.x-p.x,active[0].position.z-p.z);
          end=step(.05);
          for(const [index,name] of [[1,"pair"],[3,"trio"]] as const){
            if(party[index].isEnabled()&&!phases.includes(name)){
              phases.push(name);await draw(name);
            }
          }
        }
        if(!sounds.includes("ghoul-claw-hit"))throw Error("no damage from player input");
      }else if(kind==="ghoul"){
        const input=story.controls!;
        const mesh=scene.getMeshByName("ghoul-first-person-skin")!;
        if(!mesh.isEnabled()||mesh.skeleton?.bones.length!==65||story.score!=="combat")
          throw Error("missing the rig or combat score");
        step(2.4);
        input.set("KeyA",true);step(.2);input.set("KeyA",false);
        if(p.x>-.55)throw Error("no steering");
        const finger=mesh.skeleton!.bones.find(b=>b.name.endsWith("RightHandIndex2"))!.getTransformNode()!;
        const resting=finger.rotationQuaternion!.clone();
        input.set("Mouse2",true);step(.35);await draw("guard");
        input.set("Mouse2",false);step(.4);
        input.set("KeyD",true);input.set("Space",true);step(.2);await draw("dodge");
        input.clear();step(.6);
        if(p.x<2)throw Error("no directional dodge");
        eye.y=Math.PI;
        input.set("Mouse0",true);input.set("Mouse0",false);
        step(.55);await draw("windup");step(.25);await draw("strike");
        if(finger.rotationQuaternion!.equalsWithEpsilon(resting,.002))throw Error("rigid claw");
        eye.y=0;step(1);
        if(!sounds.includes("ghoul-growl")||!sounds.includes("ghoul-claw-whiff"))throw Error("no real miss");
        if(step(12)>=0||sounds.includes("ghoul-death"))throw Error("scripted execution");
        await draw("pursuit");
        end=step(90);
        if(sounds.filter(c=>c==="ghoul-death").length!==1)throw Error("missing fatal contact");
      }
      if(kind==="glass"){
        step(3.85);await draw("flood");step(1.21);await draw("bolt");end=step(5);
        if(!sounds.includes("relic-lightning"))throw Error("no power");
      }
      if(kind==="credits"){
        p.z=5;step(.2);
        if(p.z>2||story.score)throw Error("walked through the gate");
        step(1.5);p.z=4;step(1);
        if(story.score!=="credits"||!story.caption!().includes("broken"))throw Error("no fanfare");
        await draw("kingdom");
        p.z=27;step(2);
        if(p.z>4.3||!story.caption!().includes("broken"))throw Error("escaped the balcony");
        step(2);
        if(!story.roll?.text.includes("Scenery"))throw Error("lost the credits");
        await draw("balcony");await enclosed();
        p.x=1.6;p.z=-5;eye.y=-2.7;end=step(12);
        if(p.z< -2||!sounds.includes("ovation"))throw Error("missed the cheers");
      }
      if(kind==="home"){
        const companion=scene.getTransformNodeByName("walking-companion")!;
        if(!scene.getTransformNodeByName(expireCast?"beloved-0-legacy":"beloved-0-hq:anchor")?.isEnabled())
          throw Error("missing companion");
        if(story.interact!())throw Error("premature hand");
        for(let i=0;i<743;i++){
          p.z+=.11;step(.05);
          if(i===278){
            await draw("walk");step(1);
            const z=companion.position.z;step(5);
            if(z!==companion.position.z)throw Error("she walked away");
            await draw("wait");
            for(let j=0;j<20;j++){p.z-=.09;step(.05);}
            if(companion.position.z>=z)throw Error("she did not follow Galvik back");
          }
        }
        step(5);
        eye.y=Math.PI;step(.2);
        if(story.interact!())throw Error("hand was behind Galvik");
        eye.y=0;step(.2);
        if(!story.interact!()||story.interact!()||story.score!=="home")throw Error("no hand");
        end=step(.1);
      }
      if(end<0)throw Error(kind+" never ended");
      let done=false,thumb:Vector3|undefined;
      for(let i=0;!done&&i<=(kind==="well"||kind==="trapdoor"?445:360);i++){
        const beat=story.finish(i/20,false);done=beat.done;
        if(kind==="lastCustomer"){
          if(i===122||i===261){
            await draw(i===122?"answer":"hug");
            const worker=scene.getTransformNodeByName("employee-old-tettel")!;
            if(!worker.scaling.equals(Vector3.One())||!scene.getTransformNodeByName("promise-candle"))
              throw Error("missing the candle or the original worker proportions");
            if(i===261){
              const points=story.merchantView?.embrace?.points;
              for(const [index,side] of [-1,1].entries()){
                const grip=scene.getTransformNodeByName("galvik-grounded-body-grip-"+side)!;
                if(!points||!grip.isEnabled()||Vector3.Distance(grip.computeWorldMatrix(true).getTranslation(),points[index])>.035)
                  throw Error("missed Tettel’s shoulder "+side);
              }
            }
          }
          if(i===130&&!beat.caption.includes("blew it out"))throw Error("missing the candle answer");
          if(i===260&&(beat.caption||!story.merchantView?.embrace))throw Error("missing the silent hug");
        }
        if(kind==="boot"&&i===228){
          await draw("bowl");
          const spoon=scene.getTransformNodeByName("soup-spoon")!;
          const grip=scene.getTransformNodeByName("free-galvik-grip--1")!;
          const held=Vector3.TransformCoordinates(new Vector3(0,.247,0),spoon.computeWorldMatrix(true));
          if(Vector3.Distance(held,grip.computeWorldMatrix(true).getTranslation())>.03)
            throw Error("spoon left his fingers");
        }
        if(kind==="replacement"){
          if(!end&&i===92&&!beat.caption.includes("Take his name off"))throw Error("lost the refusal");
          if(i===41)await draw("ink"+end);
          if(i===164&&end===1)await draw("press");
          if(i===182){
            if((end?!beat.caption.includes("renewal"):!!beat.caption)||sounds.filter(s=>s==="seal-stamp").length!==1)
              throw Error("deed and dialogue disagree");
            await draw(end?"renewed":"declined");
          }
        }
        if(kind==="penny"&&i===140){
          if(!beat.caption.includes(end?"Sold to Mr Galvik":"take you")||sounds.filter(s=>s==="seal-stamp").length!==1)
            throw Error("wrong verdict or gavel");
          await draw(end?"sold":"owner");
        }
        if(kind==="retirement"){
          if(p.z>1.47&&p.z<3.36&&Math.abs(p.x)<.91&&p.y>1.66)throw Error("stood through the back");
          if(i===136)await draw("bread");
          if(i===320&&!beat.caption.includes("One at a time"))throw Error("lost Tettel's delivery");
        }
        if(kind==="mimic"&&i===134){
          if(!beat.rendered||beat.caption!=="Hundred and one.")throw Error("lost the last coin");
          await snap("mimic-till",canvas.toDataURL("image/jpeg",.9));
        }
        if(kind==="wake"&&[85,122,158].includes(i)){
          await draw("rest"+i);
          const lids=scene.getMeshByName("windburn")!.morphTargetManager!;
          const wink=lids.getTargetByName("one-eye")!.influence;
          if(!scene.getMeshByName("galvik-at-rest-skin")?.isEnabled()||scene.getMeshByName("register-base")||
             sounds.includes("register-cash")||wink!==(i===122?1:0)||
             i===122&&(beat.caption!=="Your shift."||lids.getTargetByName("jaw")!.influence<.4))
            throw Error("mistimed last shift");
        }
        if(kind==="home"&&expireCast&&i===100){
          await draw("stand-in");
          if(!scene.getTransformNodeByName("beloved-0-legacy")?.isEnabled()||
            scene.getTransformNodeByName("beloved-0-hq:anchor")?.isEnabled()||
            !beat.caption.includes("long way")||!story.merchantView?.contact)throw Error("late companion swap");
        }
        if(kind==="home"&&!expireCast&&(i===57||i===100)){
          await draw(i===57?"grip":"thumb");
          const target=story.merchantView!.contact!.point;
          for(const name of ["galvik-grounded-body-grip--1","companion-grip"]){
            const grip=scene.getTransformNodeByName(name)!;
            if(!grip.isEnabled()||Vector3.Distance(grip.computeWorldMatrix(true).getTranslation(),target)>.024)
              throw Error("the hands did not meet");
          }
          const tip=scene.getTransformNodeByName("beloved-0-hq:mixamorig:RightHandThumb4")!;
          const posed=tip.computeWorldMatrix(true).getTranslation();
          const knuckle=scene.getTransformNodeByName("beloved-0-hq:mixamorig:RightHandMiddle3")!;
          const before=knuckle.computeWorldMatrix(true).getTranslation();
          render();render();
          if(Vector3.Distance(before,knuckle.computeWorldMatrix(true).getTranslation())>.001)
            throw Error("finger curl accumulated on a paused pose");
          if(i===57)thumb=posed;
          else if(!thumb||!beat.caption.includes("long way")||Vector3.Distance(posed,thumb)<.021)
            throw Error("the thumb should move while the palms stay together");
        }
        if(kind==="table"&&i===33){
          if(eye.x<.6)throw Error("the trap is below the frame");
          await draw("spikes");
        }
        if(kind==="stairs"&&i===13)await draw("caught");
        if(kind==="stairs"&&i===16&&story.score!=="silence")throw Error("the tower score outlasted the claw");
        if(kind==="market"){
          if(i===63&&story.score!=="silence")throw Error("music did not stop");
          if(i===70){
            const buyers=scene.transformNodes.filter(n=>/^neighbour-[01]$/.test(n.name));
            if(buyers.length!==2||buyers.some(b=>b.position.z<6))throw Error("stuck at the counter");
          }
          if(i===81)await draw("flash");
          if(i===125){
            if(scene.getTransformNodeByName("striped-awning")!.isEnabled()||
              !scene.getTransformNodeByName("burned-stall")!.isEnabled()||
              scene.transformNodes.some(n=>/^neighbour-[01]$/.test(n.name)&&n.isEnabled())||
              scene.transformNodes.filter(n=>n.name.startsWith("dungeon-ghoul-pursuer-")&&n.isEnabled()).length!==2)
              throw Error("wrong cast or stall after lightning");
            await draw("burning");
          }
          if(i===154){
            if(!beat.caption.includes("cold")||!scene.getTransformNodeByName("cold-pie")!.isEnabled())
              throw Error("lost the refund");
            await draw("refund");
          }
          if(i===220)await draw("lunge");
        }
        if(kind==="glass"&&i===66){
          const jar=scene.getTransformNodeByName("tumbler")!,paper=scene.getTransformNodeByName("scrap")!;
          checkFinger(scene,"Right",jar.position.add(new Vector3(0,5.015,0)));
          checkFinger(scene,"Left",paper.position.add(new Vector3(2.72,.022,2.61)));
        }
        if(kind==="glass"&&i===70){
          await draw("receipt");
          const pixels=await engine.readPixels(0,0,canvas.width,canvas.height);
          let ink=0;
          for(let j=0;j<pixels.length;j+=4)
            if(pixels[j]>100&&pixels[j]>pixels[j+1]*2&&pixels[j+1]<90)ink++;
          if(ink<1200||sounds.filter(s=>s==="cottage-knock").length!==1)
            throw Error("missing return stamp");
        }
        if(kind==="credits"&&i===18){
          if(scene.meshes.filter(m=>m.name==="house-curtain"&&m.isEnabled()).length!==2)
            throw Error("the stage change is exposed");
          await draw("curtains");
        }
        if(kind==="credits"&&i===65){
          if(scene.getTransformNodeByName("painted-fan")!.rotation.x>-.8)throw Error("the prop never fell");
          await draw("fan");
        }
        if(kind==="credits"&&i>=94&&i<=140){
          const director=scene.getTransformNodeByName("employee-director")!;
          const wrist=director.getChildTransformNodes().find(n=>n.name==="mixamorig:LeftHand")!;
          const wheel=scene.getTransformNodeByName("crank")!;
          const handle=Vector3.TransformCoordinates(new Vector3(0,.54,.23),wheel.computeWorldMatrix(true));
          const knuckle=director.getChildTransformNodes().find(n=>n.name==="mixamorig:LeftHandMiddle1")!;
          const palm=Vector3.Lerp(wrist.computeWorldMatrix(true).getTranslation(),knuckle.computeWorldMatrix(true).getTranslation(),.74);
          const gap=Vector3.Distance(palm,handle);
          if(!(gap<.035))throw Error("director missed the winch by "+gap+" m at "+i);
        }
        if(kind==="credits"&&i===117){
          const city=scene.getTransformNodeByName("painted-city")!;
          if(city.position.y<=0||city.position.y>=8.94)throw Error("instant backdrop");
          await draw("winch");
        }
        if(kind==="credits"&&i===186){
          if(!beat.caption.includes("one more bit")||scene.getTransformNodeByName("painted-city")!.position.y<8||
            scene.getTransformNodeByName("employee-director")?.metadata.tripoStatus!=="ready")throw Error("no director");
          await draw("stage");
          await enclosed();
          const spot=scene.lights.find(l=>l.parent?.name==="backstage");
          if(!spot||Math.abs(spot.getAbsolutePosition().z-p.z)>3)throw Error("missed the stage");
        }
        if((kind==="trapdoor"&&i===45)||(kind==="wake"&&i===49)||(kind==="mimic"&&i===20))
          await draw("reveal");
        if(kind==="well"){
          const pursuing=beat.phase==="strike"||beat.phase==="impact";
          if((story.score==="chase")!==pursuing||story.gain!==(beat.phase==="impact"?0:1))
            throw Error("the score continued across the blow");
        }
        if(kind==="trapdoor"&&[62,205,210,287,312,316,326,333].includes(i)){
          await draw("rescue"+i);
          if(i!==62)checkRescueContact(scene,beat.phase==="drag");
        }
        if(kind==="well"&&i===144){
          await draw("wrists");
          const actor=scene.getTransformNodeByName("galvik-grounded-body");
          const wraps=scene.transformNodes.filter(node=>node.name.startsWith("cart-cuff-"));
          if(actor?.parent?.name!=="cart-seat"||!scene.getMeshByName("cart-tie")?.isEnabled()||
            wraps.length!==2||wraps.some(w=>!w.isEnabled()||!w.parent?.name.includes("cuff")))
            throw Error("the ropes left Galvik's seated rig");
        }
        if(kind==="well"&&i===176){
          await draw("seat");
          const actor=scene.getMeshByName("galvik-grounded-body-skin")!;
          const joint=(part:string)=>actor.skeleton!.bones.find(b=>b.name==="mixamorig:Left"+part)!
            .getTransformNode()!.computeWorldMatrix(true).getTranslation();
          const hip=joint("UpLeg"),knee=joint("Leg");
          if(!actor.isEnabled()||Math.abs(hip.y-knee.y)>.13||knee.y-joint("Foot").y<.24)
            throw Error("the first-person passenger is standing through the cart");
        }
        if(kind==="trapdoor"&&beat.phase==="drag"&&!scene.getMeshByName("galvik-dragged-skin")?.isEnabled())
          throw Error("dragging invisible boots");
        if(kind==="well"&&i===405){
          const grin=scene.getMeshByName("tettel-grin");
          if(!grin?.isEnabled()||scene.getTransformNodeByName("northman")?.isEnabled()||
            !scene.getTransformNodeByName("captive")?.isEnabled()||
            (grin.morphTargetManager?.getTarget(0).influence??0)<.9)
            throw Error("Tettel did not replace the first prisoner");
        }
        if(kind==="well"&&i===328&&!scene.getTransformNodeByName("northman")?.isEnabled())
          throw Error("missing lead during speech");
        if(!phases.includes(beat.phase)){
          phases.push(beat.phase);
          if(!beat.rendered)await draw(beat.phase);
        }
        if(kind==="home"&&i===260){
          if(!beat.rendered||!beat.caption.includes("like that")||story.score!=="silence")
            throw Error("the reply must land in the quiet bedroom");
          await snap("home-portrait",canvas.toDataURL("image/jpeg",.9));
        }
        if((kind==="home"?[51,90,178,193]:kind==="glass"?[19,66,142]:kind==="ghoul"?[14,24,27,36]:kind==="penny"?[25,46]:kind==="well"?[6,10,176,292,328,376,405]:[73,109,144]).includes(i)&&!done&&!beat.rendered)await draw("beat"+i);
      }
      if(kind==="mimic"&&sounds.join(",")!=="portal-lock,mimic-bite,mimic-swallow,mimic-swallow,mimic-spit,register-cash")
        throw Error("mistimed bite "+sounds.join(","));
      if(kind==="trapdoor"&&sounds.filter(c=>c==="stone-impact").length!==1)
        throw Error("the hatch must produce exactly one stone impact");
      if(kind==="retirement"&&sounds.filter(c=>c==="hero-step").length!==4)throw Error("visitors did not walk in");
      if((kind==="stairs"||kind==="market")&&sounds.filter(c=>c==="ghoul-claw-hit").length!==1)
        throw Error("missing claw contact");
      if(kind==="boot"&&sounds.filter(c=>c==="supper-spoon").length!==2)throw Error("supper lost sync");
      if(kind==="replacement"&&sounds.includes("passing-bell")!==(end===1))
        throw Error("deed bell fired on wrong choice");
      if(!done)throw Error(kind+" stuck");
      viewer?.dispose();story.dispose?.();scene.dispose();
      if(engine.scenes.length!==count||shop.activeCamera!==player||JSON.stringify(state)!==before||
        shop.getCameraByName("in-the-well")||shop.getTransformNodeByName("way-back")||
        shop.getTransformNodeByName("cellar-table-diorama-live-art-scale")?.isEnabled()===false)
        throw Error(kind+" leaked a scene, camera or world change");
    }
    return phases;
  }finally{engine.dispose();}
}

// Expire one scene while the real manifest request is held. A second
// scene loads normally once the response is released.
export async function testCastDeadline(){
  const {escapeCast,neighbours}=await import("../src/game/escapeCast.ts");
  const canvas=document.createElement("canvas");
  const engine=new Engine(canvas,true);
  try{
    const people=neighbours(createGameState(7351),2);
    const stalled=new Scene(engine),next=new Scene(engine);
    const cast=escapeCast(stalled,"first",people);
    const initial=cast.ready(),expired=cast.ready(true);
    const visible=()=>cast.roots.filter((_,i)=>cast.pose(i,"hero.idle",.25)?.root.isEnabled()).length;
    const first=visible();
    const group=escapeCast(next,"second",people);
    for(let i=0;i<1000&&!group.ready();i++)await new Promise(r=>setTimeout(r,40));
    const normal=group.roots.filter((_,i)=>next.getTransformNodeByName("second-"+i+"-hq:anchor")?.isEnabled()).length;
    if(stalled.transformNodes.some(n=>n.name.endsWith("-hq:anchor")))throw Error("late cast appeared");
    return {initial,expired,first,late:visible(),normal};
  }finally{engine.dispose();}
}

/** One displaced till and one customer. Count actual draws on the same actor,
 * including the worker's wave, without advancing an extra simulation frame. */
export async function inspectLivingShop(snap:(name:string,src:string)=>Promise<void>){
  const {Shop}=await import("../src/game/shop.ts");
  const {counterDockPoint}=await import("../src/game/shopLayout.ts");
  const {escapeCast,neighbours}=await import("../src/game/escapeCast.ts");
  const canvas=document.createElement("canvas");
  canvas.width=innerWidth;canvas.height=innerHeight;document.body.append(canvas);
  const engine=new Engine(canvas,true,{preserveDrawingBuffer:true});
  try{
    const shop=new Scene(engine);buildWorld(shop);
    const player=new UniversalCamera("shop",new Vector3(0,1.7,0),shop);
    player.minZ=.04;player.fov=1.1;
    const initial=createGameState(7351);
    const shopLayout={...initial.shopLayout,counter:{x:1.75,z:1,rotation:0 as const}};
    const state={...initial,shopLayout},before=JSON.stringify(state);
    new Shop(shop,new GameStore(state));
    const staff=counterDockPoint(shopLayout,"staff"),buyer=counterDockPoint(shopLayout,"customer");
    const worker=createTettelVisual(shop,"cashier");
    const cast=escapeCast(shop,"witness",neighbours(state,1));
    const start=performance.now();
    while(!cast.ready(performance.now()-start>12000))await new Promise(requestAnimationFrame);
    cast.roots[0].position.set(buyer.x,0,buyer.z);
    cast.pose(0,"hero.idle",.25);
    await worker.ready;
    worker.root.setEnabled(true);
    worker.root.position.set(staff.x,0,staff.z);
    worker.root.rotation.y=Math.PI;
    worker.animate("idle",0);
    shop.render();
    await shop.whenReadyAsync();
    const waves=new Set<string>();
    for(const mesh of worker.root.getChildMeshes())if(mesh instanceof Mesh)mesh.onBeforeRenderObservable.add(()=>{
      waves.add(shop.activeCamera!.name);
    });
    const seen=new Set<string>();
    for(const mesh of cast.roots[0].getChildMeshes())if(mesh instanceof Mesh)mesh.onBeforeRenderObservable.add(()=>{
      seen.add(shop.activeCamera!.name);
    });
    let extra=0;
    shop.onBeforeRenderObservable.add(()=>extra++);
    const cameras=shop.cameras.length;
    const sfx={placedAmbience:()=>({update(){},stop(){}}),play(){}} as unknown as GameSfx;
    const {scene,lens,walk,passage}=createEscapeRoom({shop,player,state,sfx,employee:()=>worker},"choices");
    function pose(x:number,z:number,dt:number){
      lens.position.set(x,1.7,z);
      worker.animate("idle",.42);
      return walk(dt);
    }
    const measure=async(name:string)=>{
      const times:number[]=[];
      for(let i=0;i<7;i++){
        seen.clear();waves.clear();
        const t=performance.now();
        pose(0,0,.03);scene.render();
        // Force GPU completion. These are comparative costs, not a frame-rate target.
        await engine.readPixels(0,0,1,1);
        if(i>1)times.push(performance.now()-t);
      }
      await snap(name,canvas.toDataURL("image/jpeg",.92));
      return Math.round(times.sort((a,b)=>a-b)[2]);
    };
    scene.render();await scene.whenReadyAsync();
    const closed=await measure("closed");
    pose(0,6.6,1.2);
    const one=await measure("one");
    pose(-2.2,6,1.2);pose(2.2,6,2.4);
    const three=await measure("three");
    const views=[...seen];
    const waved=[...waves],wrist=worker.dragGrip().y;
    // A corpse occupies the drag grip without setting a merchandise ID.
    // Observe the actual aperture draw, since the turn is undone afterwards.
    worker.root.rotation.y=2.57;
    for(let i=0;i<4;i++){
      await new Promise(requestAnimationFrame);
      engine.beginFrame();
      worker.animate("move",.42+i*.05,1,null,Infinity,0,0,null,true);
      engine.endFrame();
    }
    const carryAngles:number[]=[];
    for(const mesh of worker.root.getChildMeshes())if(mesh instanceof Mesh)mesh.onBeforeRenderObservable.add(()=>{
      if(shop.activeCamera?.name==="MERCY-eye")carryAngles.push(worker.root.rotation.y);
    });
    walk(.01);
    const carried=worker.root.metadata.carryBlend>.02&&carryAngles.length>0&&carryAngles.every(a=>a===2.57);
    worker.root.rotation.y=Math.PI;
    const id=pose(.32,9.43,.05),arrival=passage!.crossing;
    scene.dispose();
    return {views,waved,wrist,carried,extra,closed,one,three,id,arrival,
      restored:shop.activeCamera===player&&shop.cameras.length===cameras&&
        worker.root.rotation.y===Math.PI&&JSON.stringify(state)===before};
  }finally{engine.dispose();canvas.remove();}
}
