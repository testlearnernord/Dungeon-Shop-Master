import {hqHeadActionGain} from "./hqHeroHeadSteering.ts";
import {Engine} from "@babylonjs/core/Engines/engine";
import {Scene} from "@babylonjs/core/scene";
import {ArcRotateCamera} from "@babylonjs/core/Cameras/arcRotateCamera";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Color4} from "@babylonjs/core/Maths/math.color";
import {HemisphericLight} from "@babylonjs/core/Lights/hemisphericLight";
import {DirectionalLight} from "@babylonjs/core/Lights/directionalLight";
import {PBRMaterial} from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type {AdventurerRole} from "./adventurers.ts";
import {portraitGender} from "./heroIdentity.ts";
import {portraitAssetPath,portraitCssFrame} from "./portraitAtlas.ts";
import {BASE_GAME_HERO_PORTRAITS} from "./heroPortraitCatalog.ts";
import {hqAppearanceForPreview} from "./hqHeroAppearance.ts";
import {hqFaceReference,HQ_FACE_REFERENCES,type HqFaceFit} from "./hqHeroFaceBake.ts";
import {createHqFacePreview,type HqFacePreview} from "./hqHeroFacePreview.ts";
import {hqIdentityProfile,type HqNeutralFaceMap} from "./hqHeroIdentityProfile.ts";
import {isHqAnatomicalPilot,parseHqAnatomicalAsset,parseHqOralAsset,type HqGazePreset} from "./hqHeroAnatomicalHead.ts";
import {hqAnatomicalSourcePortrait,hqContrastAnatomicalAsset} from "./hqHeroAnatomicalIdentity.ts";
import {sampleHqActionFace,hqLabAttentionOffset,type HqSpeechRole} from "./hqHeroActionFace.ts";
import {HQ_EMOTIONS,HQ_BILATERAL_ACTIONS,type HqEmotion} from "./hqHeroFacialExpressions.ts";
import {createHqAnatomicalPreview,type HqAnatomicalPreview} from "./hqHeroAnatomicalPreview.ts";
import {HQ_HERO_ACTIONS,type HqHeroAction} from "./hqHeroActions.ts";
import {auditHqHeadGeometry,HQ_HEAD_NECK_Y} from "./hqHeroHeadAudit.ts";
import type {HqHeroActor,HqHeroBody} from "./hqHeroSceneAssets.ts";
import {HqHeroPresentationScene,type HqHeroPresentation} from "./hqHeroPresentation.ts";
import {loadHqHeroPreviewLibrary,HQ_HERO_PREVIEW_PATH} from "./hqHeroPreviewLibrary.ts";
import {HQ_WEARABLE_MANIFEST,parseHqWeaponManifest} from "./hqHeroWearableWeapons.ts";

/** Explicit URL-only developer inspection. No GameStore, campaign, gameplay
 * clock or save services are initialized; never edits source geometry/materials. */
export async function startHqHeroAppearanceLab(base:string):Promise<void>{
  const root=document.createElement("main");
  root.id="hq-appearance-lab";
  root.innerHTML=`
    <style>
    #hq-appearance-lab{position:fixed;inset:0;overflow:auto;background:#15191e;color:#e4e6e9;font:14px system-ui;display:grid;grid-template-columns: minmax(240px,300px) minmax(320px,1fr) minmax(250px,320px);gap:14px;padding:14px;box-sizing:border-box}
    #hq-appearance-lab *{box-sizing:border-box}
    #hq-appearance-lab h1{font-size:21px;margin:0 0 8px}#hq-appearance-lab h2{font-size:14px;margin:14px 0 5px}
    #hq-appearance-lab label{display:block;margin:9px 0}
    #hq-appearance-lab select,#hq-appearance-lab button{font:inherit;background:#262d36;color:#f5eee0;border:1px solid #59616a;padding:6px;border-radius:4px}
    #hq-appearance-lab select,#hq-appearance-lab input[type=range]{width:100%}
    #hq-appearance-lab .portrait{width:128px;height:128px;border:1px solid #887554;margin:12px auto}
    #hq-appearance-lab .portrait-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:3px}
    #hq-appearance-lab .portrait-grid button{aspect-ratio:1;padding:0;min-width:0;background-repeat:no-repeat}
    #hq-appearance-lab .portrait-grid button[aria-pressed=true]{outline:2px solid #e8c378}#hq-appearance-lab .portrait-grid button[data-face-candidate=true]{border-bottom:3px solid #76c6a4}#hq-appearance-lab .face-fit{display:grid;grid-template-columns:1fr 1fr;gap:4px}#hq-appearance-lab .face-fit input{width:100%;background:#262d36;color:#fff;border:1px solid #59616a;padding:3px}
    #hq-appearance-lab .view{min-height:440px;min-width:0;display:flex;flex-direction:column;gap:8px}
    #hq-appearance-lab #appearance-3d{display:block;position:static;width:100%;height:clamp(380px,65vh,920px);flex:none;touch-action:none;outline:none}#hq-appearance-lab #appearance-status{min-height:1.6em;color:#e8c378}
    #hq-appearance-lab .diag{width:100%;height:auto;background:#202630;image-rendering:pixelated}
    #hq-appearance-lab pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px;max-height:230px;overflow:auto}
    #hq-appearance-lab a{color:#e8c378}#hq-appearance-lab p{margin:8px 0;color:#b9c1cb}
    @media(max-width:850px){#hq-appearance-lab{grid-template-columns:1fr;position:fixed}#hq-appearance-lab .view{min-height:460px}}
    </style>
    <section><a href="${base}">Return to game</a><h1>Hero Appearance Lab</h1><p>Developer preview · source models · no campaign</p>
      <p>Base game · ${BASE_GAME_HERO_PORTRAITS.length} human portraits</p>
      <div class="portrait-grid" aria-label="Human portraits"></div><div class="portrait" id="appearance-reference"></div>
      <label>Rig<select id="appearance-body"><option value="female">Female</option><option value="male">Male</option></select></label>
      <label>Class<select id="appearance-role"><option value="tank">Tank</option><option value="DPS">DPS</option><option value="healer">Healer</option></select></label>
      <label>Weapon<select id="appearance-weapon"><option value="">None</option><option>Iron Sword</option><option>Forged Sword &amp; Shield</option><option>Spear</option><option>Forged Spear</option><option>Staff</option><option>Forged Staff</option></select></label>
      <label>Armor<select id="appearance-armor"><option value="">Base clothing</option><option>Leather Vest</option><option>Ghoul Leather Vest</option></select></label>
      <h2>Anatomical head · full human roster</h2>
      <p>H027 / H030 / H038 / H042 are the four accepted reference pilots. All 30 additional human portraits have been provisionally visually accepted by the owner (2026-12-11). Head-only hood, scarf and hat geometry is portrait appearance, not wearable equipment. Full roster technical and production performance gates remain open. Anatomical head, stitched neck, live expressions, fitted groom and shared skin detail. H042 recovery replaces the swollen nasal profile, adds longer golden waves, a pronounced blond moustache and a downcast automatic idle expression. Manual gaze and blink controls remain independent. H038 refinement retains the oral setback and defined chin, narrows cheeks and jaw, feathers the shaved temple, restores portrait-side coils and adds a more focused gaze. Both female pilots use localized welded collar normals. Portrait likeness remains subject to visual review.</p>
      <button id="anatomical-preview" disabled>Preview anatomical head</button>
      <button id="anatomical-original" disabled>Restore original</button>
      <pre id="anatomical-report" aria-live="polite">Select a supported portrait and rig.</pre>
      <h2>Authored reference</h2><pre id="appearance-metadata"></pre>
      <h2>Identity preview · ${HQ_FACE_REFERENCES.filter(r=>BASE_GAME_HERO_PORTRAITS.includes(r.portrait)).length} references</h2>
      <p>Green underline: identity candidate. Hair, skin and shape are provisional. No campaign changes.</p>
      <label><input id="identity-skin" type="checkbox" checked> Harmonize exposed skin</label>
      <label><input id="identity-modules" type="checkbox" checked> Hair, beard and head shape</label>
      <label>Optional neutral frontal face art<input id="identity-map" type="file" accept="image/png,image/webp,image/jpeg"></label>
      <p id="identity-map-status">No custom art. Using provisional procedural detail.</p>
      <div class="face-fit">
        <label>Horizontal offset<input id="face-x" type="number" min="-.35" max=".35" step=".025" value="0"></label>
        <label>Vertical offset<input id="face-y" type="number" min="-.25" max=".25" step=".025" value="0"></label>
        <label>Width<input id="face-width" type="number" min=".6" max="1.5" step=".05" value="1"></label>
        <label>Height<input id="face-height" type="number" min=".6" max="1.5" step=".05" value="1"></label>
        <label>Yaw correction (°)<input id="face-yaw" type="number" min="-60" max="60" step="5" value="0"></label>
      </div>
      <label>Source front<select id="face-front"><option value="1">+Z (audited toe direction)</option><option value="-1">-Z (review override)</option></select></label>
      <button id="face-bake" disabled>Bake identity</button> <button id="face-original" disabled>Restore original</button>
      <pre id="face-info" aria-live="polite">Select a candidate.</pre>
    </section>
    <section class="view"><div><button data-view="front">Front</button> <button data-view="side">Side</button> <button data-view="back">Back</button> <button data-view="oblique">Rear 3/4</button> <button data-view="top">Top</button> <button data-view="body">Full body</button> <button data-view="head">Head</button></div>
      <div role="status" id="appearance-status">Loading HQ library…</div><canvas id="appearance-3d"></canvas><p>Drag to orbit · scroll to zoom · click source mesh to inspect a point</p>
      <div id="anatomical-controls" hidden>
      <label><input id="anatomical-groom" type="checkbox" checked> Hair, eyebrows and portrait jewelry</label>
      <label><input id="anatomical-details" type="checkbox" checked> Eyelashes and beard</label>
      <label><input id="anatomical-auto-blink" type="checkbox" checked> Automatic blinking and gaze</label>
      <label>Gaze<select id="anatomical-gaze"><option value="auto">Automatic</option><option value="center">Center</option><option value="left">Left</option><option value="right">Right</option><option value="up">Up</option><option value="down">Down</option></select></label>
      <h2>Facial expressions · pilot review</h2>
      <label><input id="anatomical-action-face" type="checkbox"> Follow animation facial profile (overrides manual controls)</label>
      <label>Conversation role<select id="anatomical-speech-role"><option value="speaker">Speaker</option><option value="listener">Listener</option><option value="silent">Silent</option></select></label>
      <label>Simulated attention target<select id="anatomical-attention-side"><option value="0">Center</option><option value="-1">Left</option><option value="1">Right</option></select></label>
      <p>Action mode uses a fixed simulated world point, not a real NPC. Conversation mouth motion is procedural, not audio lip sync.</p>
      <label>Emotion<select id="anatomical-emotion"><option value="neutral">Neutral / individual resting face</option>${HQ_EMOTIONS.map(n=>'<option value="'+n+'">'+n[0].toUpperCase()+n.slice(1)+'</option>').join("")}</select></label>
      <label>Emotion intensity<input id="anatomical-emotion-intensity" type="range" min="0" max="1" step=".05" value="1"></label>
      <button id="anatomical-emotion-reset" type="button">Reset expression</button>
      <p>Presets deform the face, anchored eyebrows, lashes and beard. Blinks retain the mouth and non-lid expression.</p>
      <details id="anatomical-custom-actions"><summary>Independent face actions (front-view left / right)</summary>
      <p>Move any slider to enter neutral/manual mode. The four strongest requested actions are mixed with a geometric safety limit.</p>
      <div class="face-fit">${HQ_BILATERAL_ACTIONS.map((a,i)=>'<label>'+a.action.replace(/([A-Z])/g,' $1')+' · '+(a.side<0?'Left':'Right')+'<input id="anatomical-custom-'+i+'" aria-label="'+a.name+'" type="range" min="0" max="1" step=".05" value="0"></label>').join("")}</div>
      <output id="anatomical-custom-status">No custom actions</output>
      <pre id="anatomical-clearance">Facial clearance diagnostics</pre></details>
      <label>Blink<input id="anatomical-blink" type="range" min="0" max="1" step=".05" value="0"></label>
      <label>Smile<input id="anatomical-smile" type="range" min="0" max="1" step=".05" value="0"></label>
      <label>Mouth opening<input id="anatomical-open" type="range" min="0" max="1" step=".05" value="0"></label>
      </div>
      <label>Pose<select id="appearance-action"></select></label><label><input id="appearance-play" type="checkbox"> Play animation</label><label>Pose progress<input id="appearance-progress" type="range" min="0" max="1" step=".01" value=".25"></label>
    </section>
    <section><h2>Source head UV coverage</h2><canvas class="diag" id="appearance-uv"></canvas>
      <p>Green: head · blue: body · amber: mixed · red: overlap. Coarse diagnostic; not a face mask.</p>
      <pre id="appearance-audit"></pre><h2>Mesh point / UV landmark</h2><pre id="appearance-point">Click visible source mesh.</pre>
      <h2>Active albedo</h2><button id="appearance-texture">Inspect active texture</button><canvas class="diag" id="appearance-albedo" hidden></canvas>
      <p>Raw GPU readback. Experimental texture candidates do not reconstruct facial geometry or hidden portrait details.</p></section>`;
  document.body.replaceChildren(root);document.title="Hero Appearance Lab · Dungeon Shop Master";
  const get=<T extends HTMLElement>(id:string)=>root.querySelector<T>("#"+id)!;
  const canvas=get<HTMLCanvasElement>("appearance-3d"),status=get("appearance-status");
  const bodySelect=get<HTMLSelectElement>("appearance-body"),role=get<HTMLSelectElement>("appearance-role"),armor=get<HTMLSelectElement>("appearance-armor"),weapon=get<HTMLSelectElement>("appearance-weapon");
  const action=get<HTMLSelectElement>("appearance-action"),progress=get<HTMLInputElement>("appearance-progress");
  const texture=get<HTMLButtonElement>("appearance-texture"),albedo=get<HTMLCanvasElement>("appearance-albedo");
  const grid=root.querySelector<HTMLDivElement>(".portrait-grid")!;
  const bake=get<HTMLButtonElement>("face-bake"),restore=get<HTMLButtonElement>("face-original"),faceInfo=get("face-info");
  const skinCheck=get<HTMLInputElement>("identity-skin"),modulesCheck=get<HTMLInputElement>("identity-modules"),mapInput=get<HTMLInputElement>("identity-map"),mapStatus=get("identity-map-status");
  let neutralMap:HqNeutralFaceMap|undefined,mapSerial=0;
  const anatomyButton=get<HTMLButtonElement>("anatomical-preview"),anatomyOriginal=get<HTMLButtonElement>("anatomical-original"),
    anatomyReport=get("anatomical-report"),anatomyControls=get("anatomical-controls");
  const groomToggle=get<HTMLInputElement>("anatomical-groom"),detailsToggle=get<HTMLInputElement>("anatomical-details");
  const autoBlink=get<HTMLInputElement>("anatomical-auto-blink"),blink=get<HTMLInputElement>("anatomical-blink"),
    smile=get<HTMLInputElement>("anatomical-smile"),mouth=get<HTMLInputElement>("anatomical-open"),gaze=get<HTMLSelectElement>("anatomical-gaze");
  const emotion=get<HTMLSelectElement>("anatomical-emotion"),emotionIntensity=get<HTMLInputElement>("anatomical-emotion-intensity");
  const actionFace=get<HTMLInputElement>("anatomical-action-face"),speechRole=get<HTMLSelectElement>("anatomical-speech-role"),attentionSide=get<HTMLSelectElement>("anatomical-attention-side"),play=get<HTMLInputElement>("appearance-play");
  let clipSeconds=1,playTime=0,lastPoseTime=0;
  const customInputs=HQ_BILATERAL_ACTIONS.map((_,i)=>get<HTMLInputElement>("anatomical-custom-"+i));
  let customValues=customInputs.map(()=>0);
  const clearCustom=()=>{customInputs.forEach(el=>el.value="0");customValues=customInputs.map(()=>0);};
  let anatomy:HqAnatomicalPreview|null=null,anatomyStarted=0,lastExpressionSnapshot=0,expressionSnapshotDirty=false;
  let facePatch:HqFacePreview|null=null,faceSerial=0;
  const refreshAnatomy=()=>{
    const available=!!actor&&isHqAnatomicalPilot(portrait,actor.body);
    anatomyButton.disabled=!available||root.dataset.anatomicalState==="loading"||root.dataset.faceState==="baking";
    anatomyOriginal.disabled=!anatomy&&root.dataset.anatomicalState!=="loading";
    anatomyControls.hidden=!anatomy;
  };
  const expression=()=>{
    if(!anatomy)return false;
    const time=(performance.now()-anatomyStarted)/1000;
    if(actionFace.checked){
      const f=sampleHqActionFace(action.value as HqHeroAction,playTime,Number(progress.value),speechRole.value as HqSpeechRole);
      const target=f.attention==="scan"||!f.track?undefined:anatomy.labAttentionPoint(hqLabAttentionOffset(f.attention,Number(attentionSide.value)));
      return anatomy.setExpression(time,f.smile,f.mouth,autoBlink.checked&&f.track,f.blink,"auto",f.attention==="item",f.emotion,f.intensity,[],f.attention==="scan"?undefined:{track:f.track,worldTarget:target,headGain:hqHeadActionGain(action.value as HqHeroAction)});
    }
    return anatomy.setExpression(time,Number(smile.value),Number(mouth.value),autoBlink.checked,Number(blink.value),gaze.value as HqGazePreset,action.value==="shop.inspect",emotion.value as HqEmotion,Number(emotionIntensity.value),customValues);
  };
  const snapshotAnatomy=()=>{
    const s=anatomy?.snapshot()??null;
    root.dataset.anatomicalSnapshot=JSON.stringify(s);
    get("anatomical-custom-status").textContent=s?"Applied "+s.customMix.weights.filter(v=>v>0).length+" actions · safety "+Math.round(s.customMix.scale*100)+"% · omitted "+s.customMix.limited:"No custom actions";
    get("anatomical-clearance").textContent=s?JSON.stringify(s.clearance,null,2):"Facial clearance diagnostics";
  };
  const clearAnatomy=()=>{
    anatomy?.dispose();anatomy=null;root.dataset.anatomicalState="original";root.dataset.anatomicalSnapshot="null";
    if(anatomyKey){anatomyKey.setEnabled(false);appearanceLight.intensity=1.15;appearanceFill.intensity=.45;}
    anatomyReport.textContent="Anatomical pilot inactive.";refreshAnatomy();
  };
  const updateFaceButtons=()=>{
    const ref=hqFaceReference(portrait);
    bake.disabled=!ref||!actor||root.dataset.faceState==="baking";
    restore.disabled=!facePatch&&root.dataset.faceState!=="baking";refreshAnatomy();
  };
  const clearFace=()=>{
    faceSerial++;clearAnatomy();facePatch?.dispose();facePatch=null;root.dataset.faceState="original";
    const ref=hqFaceReference(portrait);
    faceInfo.textContent=ref?ref.label+" · original source albedo":"No face candidate for this reference yet.";
    albedo.hidden=true;albedo.width=1;albedo.height=1;
    updateFaceButtons();snapshotIdentity();
  };
  const fitValue=():HqFaceFit=>({
    shiftX:Number(get<HTMLInputElement>("face-x").value),shiftY:Number(get<HTMLInputElement>("face-y").value),
    width:Number(get<HTMLInputElement>("face-width").value),height:Number(get<HTMLInputElement>("face-height").value),
    front:Number(get<HTMLSelectElement>("face-front").value)===1?1:-1,
    yaw:Number(get<HTMLInputElement>("face-yaw").value),
  });
  let portrait=BASE_GAME_HERO_PORTRAITS[0],request:HqHeroPresentation|null=null,actor:HqHeroActor|null=null,sequence=0,closed=false,head=true,viewAlpha=Math.PI/2,viewBeta=Math.PI/2;
  const setStatus=(state:string,message:string)=>{root.dataset.status=state;status.textContent=message;};
  // Diagnostics reflect actual current mesh data, not just the requested profile.
  const snapshotIdentity=()=>{
    const p=actor?.mesh.getVerticesData("position");
    let hash=2166136261;
    if(p)for(let i=0;i<p.length;i++)hash=Math.imul(hash^Math.round(p[i]*1e6),16777619);
    root.dataset.identityShape=p?String(hash>>>0):"";
    root.dataset.sourceTriangles=String((actor?.mesh.getTotalIndices()??0)/3);
    const modules=actor?.anchor.getChildMeshes().filter(m=>m.name.startsWith(actor?.name+":identity:")&&m.isEnabled())??[];
    root.dataset.identityMeshes=String(modules.length);
    root.dataset.identityFit="[]";
    if(!actor||!p||!modules.length)return;
    const worldBounds=(mesh:HqHeroActor["mesh"],headOnly=false)=>{
      const data=mesh.getPositionData(true,false);
      if(!data)throw Error("Missing posed identity module geometry");
      const matrix=mesh.computeWorldMatrix(true);
      const lo=new Vector3(Infinity,Infinity,Infinity),hi=new Vector3(-Infinity,-Infinity,-Infinity),v=new Vector3(),w=new Vector3();
      for(let i=0;i<data.length;i+=3){
        if(headOnly&&p[i+1]<HQ_HEAD_NECK_Y[actor!.body])continue;
        v.set(data[i],data[i+1],data[i+2]);Vector3.TransformCoordinatesToRef(v,matrix,w);
        lo.minimizeInPlace(w);hi.maximizeInPlace(w);
      }
      return {center:lo.add(hi).scale(.5),extent:hi.subtract(lo).length()};
    };
    const headBounds=worldBounds(actor.mesh,true);
    root.dataset.identityFit=JSON.stringify(modules.map(m=>{
      const b=worldBounds(m);
      return {part:m.name.split(":").at(-1),centerDistance:Vector3.Distance(b.center,headBounds.center)/headBounds.extent,
        sizeRatio:b.extent/headBounds.extent};
    }));
  };
  const crop=(element:HTMLElement,index:number)=>{
    const frame=portraitCssFrame(index);
    element.style.backgroundImage="url("+base+portraitAssetPath(index)+")";
    element.style.backgroundSize=frame.backgroundSize;element.style.backgroundPosition=frame.backgroundPosition;
  };
  const showReference=()=>{
    crop(get("appearance-reference"),portrait);
    const appearance=hqAppearanceForPreview(portrait,bodySelect.value as HqHeroBody);
    const profile=hqIdentityProfile(portrait);
    get("appearance-metadata").textContent=JSON.stringify({...appearance.reference,identityProfile:profile},null,2);
    for(const button of grid.querySelectorAll("button"))button.setAttribute("aria-pressed",String(Number(button.dataset.portrait)===portrait));
    root.dataset.portrait=String(portrait);root.dataset.body=bodySelect.value;
  };
  const engine=new Engine(canvas,true,{antialias:true});
  const scene=new Scene(engine);scene.clearColor=new Color4(.09,.11,.14,1);
  const camera=new ArcRotateCamera("appearance-camera",Math.PI/2,Math.PI/2,.7,new Vector3(0,1.55,0),scene);
  // Head portraits orbit well inside Babylon's default one-unit near clip.
  camera.minZ=.01;camera.maxZ=40;scene.activeCamera=camera;
  camera.lowerRadiusLimit=.18;camera.upperRadiusLimit=5;camera.wheelPrecision=70;camera.attachControl(canvas,true);
  const appearanceLight=new HemisphericLight("appearance-light",new Vector3(.3,1,.6),scene);appearanceLight.intensity=1.15;
  const appearanceFill=new HemisphericLight("appearance-fill",new Vector3(-.6,.2,-1),scene);appearanceFill.intensity=.45;
  const anatomyKey=new DirectionalLight("anatomical-key",new Vector3(-.4,-.65,-1),scene);anatomyKey.intensity=1.2;anatomyKey.setEnabled(false);
  let owner:HqHeroPresentationScene|undefined;
  const resize=()=>engine.resize();const observer=new ResizeObserver(resize);observer.observe(canvas);
  const dispose=()=>{if(closed)return;closed=true;sequence++;clearFace();observer.disconnect();engine.stopRenderLoop();owner?.dispose();scene.dispose();engine.dispose();};
  window.addEventListener("pagehide",dispose,{once:true});
  engine.runRenderLoop(()=>{
    const now=performance.now(),dt=lastPoseTime?Math.min(.1,Math.max(0,(now-lastPoseTime)/1000)):0;lastPoseTime=now;
    if(play.checked&&request?.state.status==="ready"){
      playTime+=dt;
      progress.value=String((playTime/clipSeconds)%1);
      anatomy?.clearHeadSteering();
      const result=request.pose(action.value as HqHeroAction,Number(progress.value));
      if(result.status!=="selected")play.checked=false;
    }
    if(expression())expressionSnapshotDirty=true;
    scene.render();
    if(anatomy&&(expressionSnapshotDirty||actionFace.checked&&play.checked)&&now-lastExpressionSnapshot>=100){lastExpressionSnapshot=now;expressionSnapshotDirty=false;snapshotAnatomy();}
  });
  // Fit the actual deformed surface, not guessed bone names or unscaled rig coordinates.
  // Rest indices select the head; posed positions and mesh world transform determine its camera frame.
  const frame=()=>{
    if(!actor)return;
    const anatomicalMesh=head&&anatomy?actor.anchor.getChildMeshes().find(m=>m.name===actor!.name+":anatomical:head"):undefined;
    const mesh=anatomicalMesh??actor.mesh,rest=mesh.getVerticesData("position"),posed=mesh.getPositionData(true,!!anatomicalMesh);
    if(!rest||!posed||rest.length!==posed.length)throw Error("Missing posed appearance bounds");
    const matrix=mesh.computeWorldMatrix(true),low=new Vector3(Infinity,Infinity,Infinity),high=new Vector3(-Infinity,-Infinity,-Infinity);
    const local=new Vector3(),world=new Vector3();
    for(let i=0;i<posed.length;i+=3){
      if(head&&!anatomicalMesh&&rest[i+1]<HQ_HEAD_NECK_Y[actor.body])continue;
      local.set(posed[i],posed[i+1],posed[i+2]);Vector3.TransformCoordinatesToRef(local,matrix,world);
      low.minimizeInPlace(world);high.maximizeInPlace(world);
    }
    const span=high.subtract(low),extent=span.length()*.5;
    if(!Number.isFinite(extent)||extent<1e-4)throw Error("Invalid posed appearance bounds");
    const aspect=Math.max(.1,canvas.clientWidth/Math.max(1,canvas.clientHeight));
    const half=Math.min(camera.fov*.5,Math.atan(Math.tan(camera.fov*.5)*aspect));
    camera.setTarget(low.add(high).scale(.5));
    // setTarget can recompute orbit angles and radius; set all three afterwards.
    camera.alpha=viewAlpha;camera.beta=viewBeta;
    const radius=Math.max(.2,extent/Math.sin(half)*(head?1.13:1.06));
    camera.upperRadiusLimit=Math.max(5,radius*2);camera.radius=radius;
    camera.inertialAlphaOffset=0;camera.inertialBetaOffset=0;camera.inertialRadiusOffset=0;
    camera.getViewMatrix(true);
    root.dataset.frame=head?"head":"body";
    root.dataset.frameReport=JSON.stringify({target:camera.target.asArray(),radius:camera.radius,near:camera.minZ,far:camera.maxZ,low:low.asArray(),high:high.asArray(),aspect,body:actor.body,meshEnabled:mesh.isEnabled(),meshVisible:mesh.isVisible});
  };
  const pose=()=>{
    if(!request||request.state.status!=="ready")return;
    anatomy?.clearHeadSteering();
    const result=request.pose(action.value as HqHeroAction,Number(progress.value));
    if(result.status!=="selected"){setStatus("failed","Selected pose is not available.");return;}
    clipSeconds=Math.max(.05,request.clipSeconds);
    root.dataset.motionClip=result.clip;
    playTime=Number(progress.value)*clipSeconds;
    status.textContent=result.clip+" · source geometry / experimental appearance";
    if(root.dataset.faceState==="ready"){scene.render();snapshotIdentity();}
    if(anatomy){expression();scene.render();snapshotAnatomy();}
    root.dataset.motionPose=JSON.stringify(request.state.actor.skeleton.bones.map(b=>b.getTransformNode()?.rotationQuaternion?.asArray()??null));
    root.dataset.motionWeapons=JSON.stringify(request.diagnostics().weapons);
  };
  const inspect=(current:HqHeroActor)=>{
    const mesh=current.mesh;
    const data=(key:string)=>{const v=mesh.getVerticesData(key);if(!v)throw Error("Missing source buffer "+key);return v;};
    const indices=mesh.getIndices();if(!indices)throw Error("Missing source indices");
    const joints=current.skeleton.bones.filter(b=>["mixamorig:Head","mixamorig:HeadTop_End"].includes(b.name)).map(b=>b.getIndex());
    const {mask,...geometry}=auditHqHeadGeometry(current.body,data("position"),data("uv"),indices,data("matricesIndices"),data("matricesWeights"),joints);
    const uv=get<HTMLCanvasElement>("appearance-uv"),size=geometry.coverage.grid;
    uv.width=size;uv.height=size;
    const ctx=uv.getContext("2d")!,pixels=ctx.createImageData(size,size);
    for(let i=0;i<mask.length;i++){
      const n=mask[i],c=(n&3)===3?[245,64,80]:n&4?[242,181,70]:n&1?[85,218,162]:n&2?[67,101,161]:[23,26,32];
      pixels.data.set([...c,255],i*4);
    }
    ctx.putImageData(pixels,0,0);
    get("appearance-audit").textContent=JSON.stringify({geometry,headJointIndices:joints,morphTargets:mesh.morphTargetManager?.numTargets??0,textures:mesh.material?.getActiveTextures().map(t=>({name:t.name,size:t.getSize(),coordinatesIndex:t.coordinatesIndex}))},null,2);
  };
  const rebuild=async()=>{
    showReference();clearFace();mapSerial++;neutralMap=undefined;mapInput.value="";mapStatus.textContent="No custom art. Using provisional procedural detail.";if(!owner||closed)return;
    const id=++sequence;request?.dispose();request=null;actor=null;updateFaceButtons();
    get("appearance-point").textContent="Click visible source mesh.";
    setStatus("loading","Loading selected presentation…");
    try{
      const next=owner.createPreview(portrait,bodySelect.value as HqHeroBody,role.value as AdventurerRole,{weapon:weapon.value||null,armor:armor.value||null},"appearance-"+id);
      request=next;const state=await next.ready;
      if(closed||id!==sequence)return;
      if(state.status!=="ready")throw Error(state.status==="failed"?String(state.error):state.status);
      actor=state.actor;actor.mesh.isPickable=true;pose();
      if(root.dataset.status==="failed")throw Error(status.textContent??"Pose unavailable");
      // The actor and its skinned garment layers belong only to this inspection
      // scene. Static import bounds must not cull a posed close-up.
      for(const mesh of actor.anchor.getChildMeshes())mesh.alwaysSelectAsActiveMesh=true;
      engine.resize();scene.render();frame();
      await scene.whenReadyAsync();
      if(closed||id!==sequence)return;
      engine.resize();scene.render();frame();scene.render();
      inspect(actor);updateFaceButtons();snapshotIdentity();setStatus("ready",status.textContent??"Appearance ready");
    }catch(error){if(!closed&&id===sequence){request?.dispose();request=null;actor=null;updateFaceButtons();setStatus("failed",String(error));}}
  };
  for(const i of BASE_GAME_HERO_PORTRAITS){
    const button=document.createElement("button");button.type="button";button.dataset.portrait=String(i);
    button.dataset.faceCandidate=String(!!hqFaceReference(i));button.title="H"+String(i+1).padStart(3,"0");button.setAttribute("aria-label",button.title);crop(button,i);
    button.addEventListener("click",()=>{portrait=i;const category=portraitGender(i);if(category!=="unspecified")bodySelect.value=category;void rebuild();});grid.append(button);
  }
  bodySelect.value=portraitGender(portrait)==="female"?"female":"male";showReference();clearFace();
  bodySelect.onchange=()=>void rebuild();
  const equip=()=>{if(request?.state.status==="ready")request.setEquipment(role.value as AdventurerRole,{weapon:weapon.value||null,armor:armor.value||null});};
  role.onchange=equip;armor.onchange=equip;weapon.onchange=equip;action.onchange=pose;progress.oninput=pose;
  play.onchange=()=>{lastPoseTime=performance.now();};
  for(const button of root.querySelectorAll<HTMLButtonElement>("[data-view]"))button.onclick=()=>{
    switch(button.dataset.view){case "front":viewAlpha=Math.PI/2;viewBeta=Math.PI/2;break;case "side":viewAlpha=0;viewBeta=Math.PI/2;break;case "back":viewAlpha=-Math.PI/2;viewBeta=Math.PI/2;break;case "oblique":viewAlpha=-Math.PI/4;viewBeta=Math.PI*.34;head=true;break;case "top":viewAlpha=-Math.PI/2;viewBeta=Math.PI*.12;head=true;break;case "body":head=false;break;case "head":head=true;break;}
    frame();scene.render();
  };
  canvas.addEventListener("click",()=>{
    if(!actor)return;
    const hit=scene.pick(scene.pointerX,scene.pointerY,m=>m===actor?.mesh);
    if(!hit?.hit||!hit.pickedPoint)return;
    get("appearance-point").textContent=JSON.stringify({world:hit.pickedPoint.asArray(),uv:hit.getTextureCoordinates()?.asArray(),triangle:hit.faceId},null,2);
  });
  restore.onclick=()=>{clearFace();status.textContent="Original source appearance restored";scene.render();};
  anatomyOriginal.onclick=restore.onclick;
  for(const control of [autoBlink,blink,smile,mouth,gaze,emotion,emotionIntensity])control.oninput=()=>{
    if(!anatomy)return;expression();scene.render();snapshotAnatomy();
  };
  for(const control of [actionFace,speechRole,attentionSide])control.oninput=()=>{if(anatomy){expression();scene.render();snapshotAnatomy();}};
  emotion.oninput=()=>{if(emotion.value!=="neutral")clearCustom();if(anatomy){expression();scene.render();snapshotAnatomy();}};
  for(const el of customInputs)el.oninput=()=>{emotion.value="neutral";customValues=customInputs.map(input=>Number(input.value));if(anatomy){expression();scene.render();snapshotAnatomy();}};
  get<HTMLButtonElement>("anatomical-emotion-reset").onclick=()=>{actionFace.checked=false;emotion.value="neutral";emotionIntensity.value="1";blink.value="0";smile.value="0";mouth.value="0";clearCustom();emotion.dispatchEvent(new Event("input",{bubbles:true}));};
  detailsToggle.oninput=()=>{if(!anatomy)return;anatomy.setDetailsVisible(detailsToggle.checked);scene.render();snapshotAnatomy();};
  groomToggle.oninput=()=>{if(!anatomy)return;anatomy.setGroomVisible(groomToggle.checked);scene.render();snapshotAnatomy();};
  anatomyButton.onclick=async()=>{
    const current=actor,index=portrait;
    if(!current||!isHqAnatomicalPilot(index,current.body))return;
    clearFace();const serial=faceSerial;
    root.dataset.anatomicalState="loading";status.textContent="Loading anatomical pilot…";refreshAnatomy();
    try{
      const sourceIndex=hqAnatomicalSourcePortrait(index);
      const [response,oralResponse]=await Promise.all([fetch(base+"assets/hq-head-pilot/portrait-"+sourceIndex+".json"),fetch(base+"assets/hq-head-pilot/oral-"+sourceIndex+".json")]);
      if(!response.ok||!oralResponse.ok)throw Error("Anatomical asset request failed");
      const sourceAsset=parseHqAnatomicalAsset(await response.json(),sourceIndex,current.body),sourceOral=parseHqOralAsset(await oralResponse.json(),sourceAsset);
      const asset=hqContrastAnatomicalAsset(sourceAsset,index),oral={...sourceOral,portrait:index};
      if(closed||serial!==faceSerial||current!==actor)return;
      anatomy=createHqAnatomicalPreview(current,asset,oral);anatomyStarted=performance.now();groomToggle.checked=true;detailsToggle.checked=true;
      appearanceLight.intensity=.72;appearanceFill.intensity=.35;anatomyKey.setEnabled(true);
      smile.value="0";mouth.value="0";blink.value="0";gaze.value="auto";emotion.value="neutral";emotionIntensity.value="1";actionFace.checked=false;clearCustom();head=true;viewAlpha=Math.PI/2;viewBeta=Math.PI/2;
      expression();frame();scene.render();await scene.whenReadyAsync();
      if(closed||serial!==faceSerial||current!==actor||!anatomy)return;
      scene.render();snapshotAnatomy();snapshotIdentity();
      root.dataset.anatomicalState="ready";anatomyReport.textContent=JSON.stringify(anatomy.report,null,2);
      status.textContent="Anatomical surface ready · seam and expression review";
    }catch(error){
      if(!closed&&serial===faceSerial){clearAnatomy();root.dataset.anatomicalState="failed";anatomyReport.textContent=String(error);status.textContent="Anatomical pilot failed";}
    }finally{if(!closed&&serial===faceSerial)refreshAnatomy();}
  };
  mapInput.onchange=async()=>{
    const serial=++mapSerial,file=mapInput.files?.[0];neutralMap=undefined;
    if(!file){mapStatus.textContent="No custom art. Using provisional procedural detail.";return;}
    if(file.size>12*1024*1024){mapStatus.textContent="Neutral map exceeds 12 MB";return;}
    mapStatus.textContent="Decoding neutral face art…";
    try{
      const image=await createImageBitmap(file);
      try{
        if(serial!==mapSerial||closed)return;
        if(image.width<2||image.height<2)throw Error("Image is too small");
        const scale=Math.min(1,1024/Math.max(image.width,image.height));
        const surface=document.createElement("canvas");
        surface.width=Math.max(2,Math.round(image.width*scale));surface.height=Math.max(2,Math.round(image.height*scale));
        const ctx=surface.getContext("2d");if(!ctx)throw Error("Missing image canvas");
        ctx.drawImage(image,0,0,surface.width,surface.height);
        neutralMap={pixels:ctx.getImageData(0,0,surface.width,surface.height).data,width:surface.width,height:surface.height};
        mapStatus.textContent="Neutral art ready · "+surface.width+" × "+surface.height+" · local preview only";
      }finally{image.close();}
    }catch(error){if(serial===mapSerial&&!closed)mapStatus.textContent=String(error);}
  };
  bake.onclick=async()=>{
    const current=actor,ref=hqFaceReference(portrait);
    if(!current||!ref)return;
    clearFace();const serial=faceSerial;
    root.dataset.faceState="baking";faceInfo.textContent="Baking protected skin, face and identity modules…";status.textContent="Baking identity candidate…";updateFaceButtons();
    try{
      const patch=await createHqFacePreview(current,ref,fitValue(),()=>!closed&&current===actor&&serial===faceSerial,
        {harmonizeSkin:skinCheck.checked,profile:modulesCheck.checked?hqIdentityProfile(portrait)??undefined:undefined,neutralMap});
      if(!patch)return;
      if(closed||current!==actor||serial!==faceSerial){patch.dispose();return;}
      facePatch=patch;head=true;viewAlpha=Math.PI/2;viewBeta=Math.PI/2;frame();scene.render();
      await scene.whenReadyAsync();if(closed||current!==actor||serial!==faceSerial)return;
      scene.render();snapshotIdentity();root.dataset.faceState="ready";status.textContent="Identity candidate ready · experimental preview";
      faceInfo.textContent=ref.label+" · provisional identity\n"+JSON.stringify(patch.report,null,2);
    }catch(error){if(!closed&&serial===faceSerial){facePatch?.dispose();facePatch=null;root.dataset.faceState="failed";faceInfo.textContent=String(error);status.textContent="Identity preview failed · see report";}}
    finally{if(!closed&&serial===faceSerial)updateFaceButtons();}
  };
  texture.onclick=async()=>{
    const current=actor,id=sequence,serial=faceSerial;
    if(!current||!(current.mesh.material instanceof PBRMaterial)||!current.mesh.material.albedoTexture)return;
    texture.disabled=true;
    try{
      const source=current.mesh.material.albedoTexture,size=source.getSize(),pixels=await source.readPixels();
      if(id!==sequence||serial!==faceSerial||closed)return;
      if(!(pixels instanceof Uint8Array)||pixels.length!==size.width*size.height*4)throw Error("Unsupported albedo readback format");
      const raw=document.createElement("canvas");raw.width=size.width;raw.height=size.height;
      raw.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(pixels),size.width,size.height),0,0);
      albedo.width=512;albedo.height=Math.max(1,Math.round(512*size.height/size.width));
      albedo.getContext("2d")!.drawImage(raw,0,0,albedo.width,albedo.height);albedo.hidden=false;raw.width=1;raw.height=1;
    }catch(error){if(!closed&&id===sequence&&serial===faceSerial)get("appearance-point").textContent=String(error);}
    finally{texture.disabled=false;}
  };
  try{
    const prefix=base+HQ_HERO_PREVIEW_PATH;
    const [library,response]=await Promise.all([loadHqHeroPreviewLibrary(base),fetch(prefix+HQ_WEARABLE_MANIFEST)]);
    if(closed)return;if(!response.ok)throw Error("HQ gear manifest request failed");
    const urls=parseHqWeaponManifest(await response.json(),prefix);if(closed)return;
    owner=new HqHeroPresentationScene(scene,library,urls);
    for(const cue of HQ_HERO_ACTIONS)if(library.catalog.select(cue).status==="selected")action.add(new Option(cue,cue));
    action.value="hero.idle";await rebuild();
  }catch(error){if(!closed)setStatus("failed",String(error));}
}
