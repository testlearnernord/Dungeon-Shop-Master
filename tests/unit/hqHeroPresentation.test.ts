import {HQ_BATCH_ONE,HQ_HUMAN_PROFILES,hqBatchOneProfile,type HqHumanPortrait} from "../../src/game/hqHeroPortraitBatchOne.ts";
import {SeededRandom} from "../../src/game/random.ts";
import {buildHqFacialExpressions,buildHqBilateralActions,resolveHqActionMix,measureHqFacialClearance,HQ_BILATERAL_ACTIONS,HQ_FACE_TARGET_COUNT,HQ_EMOTIONS,HQ_EMOTION_ACTIONS,HQ_EXPRESSION_ACTIONS,stepHqEmotion,type HqEmotionState} from "../../src/game/hqHeroFacialExpressions.ts";
import {buildHqAnatomicalGroom,hqBeardProtected,hqShortBeardZone,hqGoldenBeardZone} from "../../src/game/hqHeroAnatomicalGroom.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {BASE_GAME_HERO_PORTRAITS,BASE_GAME_LEGACY_PORTRAITS,DEFERRED_HERO_PORTRAITS,isBaseGameHeroPortrait,isBaseGameLegacyPortrait} from "../../src/game/heroPortraitCatalog.ts";
import { hqHeroBodyForIdentity, HERO_FIRST_NAMES, heroNameGender, heroPortraitIndex, portraitGender, legacyHeroPortraitIndex,FEMALE_PORTRAITS,MALE_PORTRAITS,generateHeroName } from "../../src/game/heroIdentity.ts";
import { HqHeroActionCatalog, HQ_HERO_ACTIONS } from "../../src/game/hqHeroActions.ts";

const read=(path:string)=>JSON.parse(readFileSync(new URL("../../"+path,import.meta.url),"utf8"));
const draft=read("assets/tripo/hq-heroes.curation-draft.json");
const semantics=read("assets/tripo/hq-heroes.semantics.json");
const selected=draft.records.filter((r:{decision:string})=>r.decision==="ACCEPTED") as {id:string;action:string}[];
selected.sort((a,b)=>a.id.localeCompare(b.id));
const inventory=selected.map(r=>r.id);
const entries=semantics.actions.map((a:{id:string})=>({id:a.id,clips:selected.filter(r=>r.action===a.id).map(r=>r.id)}));
test("all authored name categories keep their body across canonical and legacy portrait paths",()=>{
  for(const first of HERO_FIRST_NAMES)for(const id of ["adventurer-1","adventurer-26","lab-4"]){
    const name=first+" Stone";
    const body=hqHeroBodyForIdentity(id,name);
    assert.equal(body,heroNameGender(name));
    assert.equal(body,portraitGender(heroPortraitIndex(id,name)));
    assert.equal(body,portraitGender(legacyHeroPortraitIndex(id,name)));
    assert.equal(body,hqHeroBodyForIdentity(id,name+" #2"));
  }
  for(const id of ["adventurer-27","custom-1","lab-2"]){
    const body=hqHeroBodyForIdentity(id,"Unnamed custom hero");
    assert(["female","male"].includes(body!));
    assert.equal(body,hqHeroBodyForIdentity(id,"Other custom hero"));
    assert.equal(hqHeroBodyForIdentity(id,null),null);
    assert.equal(hqHeroBodyForIdentity(id,""),null);
  }
  assert.equal(hqHeroBodyForIdentity("","Ada Stone"),null);
});
test("manifest vocabulary and all 37 curated choices agree; gaps stay explicit",()=>{
  assert.deepEqual([...HQ_HERO_ACTIONS],entries.map((a:{id:string})=>a.id));
  const catalog=new HqHeroActionCatalog(entries,inventory);
  assert.equal(inventory.length,37);
  for(const entry of entries){
    for(let i=0;i<Math.max(1,entry.clips.length*2);i++){
      const selected=catalog.select(entry.id,i);
      if(!entry.clips.length)assert.equal(selected.status,"missing");
      else assert.deepEqual(selected,{status:"selected",action:entry.id,clip:entry.clips[i%entry.clips.length]});
    }
  }
  assert.equal(catalog.select("combat.attack.spear").status,"missing");
  assert.throws(()=>catalog.select("hero.idle",-1));
  assert.throws(()=>new HqHeroActionCatalog(entries.slice(1),inventory));
  assert.throws(()=>new HqHeroActionCatalog(entries,[...inventory,inventory[0]]));
  assert.throws(()=>new HqHeroActionCatalog(entries,inventory.slice(1)));
});

import {hqAppearanceForIdentity,hqAppearanceForPreview,hqPortraitReference,HQ_APPEARANCE_ACCENTS} from "../../src/game/hqHeroAppearance.ts";
import {auditHqHeadGeometry} from "../../src/game/hqHeroHeadAudit.ts";
test("all expansion portraits have authored appearance references without changing canonical identity",()=>{
  for(let i=25;i<89;i++){
    const reference=hqPortraitReference(i);
    assert(reference&&reference.index===i);
    assert(HQ_APPEARANCE_ACCENTS[reference.accent]);
    if(["skeletal","scaled","horned","orc-like"].includes(reference.form))
      assert.equal(reference.faceStrategy,"specialized-head-required");
    else if(reference.visibility==="partial")assert.equal(reference.faceStrategy,"visible-features-only");
  }
  assert.equal(hqPortraitReference(24),null);
  assert.equal(hqPortraitReference(89),null);
  assert.equal(hqPortraitReference(32)?.headwear,"hood");
  assert.equal(hqPortraitReference(53)?.form,"skeletal");
  assert.equal(hqPortraitReference(40)?.form,"scaled");
  assert.equal(hqAppearanceForIdentity("x",null),null);
  for(const name of ["Ada Stone","Gareth Stone","Unknown Hero"]){
    for(let i=0;i<100;i++){
      const id="adventurer-"+(i+1),a=hqAppearanceForIdentity(id,name);
      assert(a);
      assert.equal(a.portrait,heroPortraitIndex(id,name));
      assert.equal(a.body,hqHeroBodyForIdentity(id,name));
      assert.deepEqual(hqAppearanceForIdentity(id,name+" #2"),a);
    }
  }
});
test("head UV audit separates head/body coverage, flags shared texels and preserves input",()=>{
  const pos=[0,.9,0,.1,.9,0,0,.95,.1,0,.4,0,.1,.4,0,0,.5,.1];
  const uv=[.1,.1,.4,.1,.1,.4,.1,.1,.4,.1,.1,.4];
  const joints=Array.from({length:6},(_,i)=>[i<3?39:0,0,0,0]).flat();
  const weights=Array.from({length:6},()=>[1,0,0,0]).flat(),indices=[0,1,2,3,4,5];
  const before=JSON.stringify([pos,uv,joints,weights,indices]);
  const report=auditHqHeadGeometry("female",pos,uv,indices,joints,weights,[39,40]);
  assert.equal(report.headVertices,3);assert.equal(report.headTriangles,1);assert.equal(report.bodyTriangles,1);
  assert.deepEqual(report.headWeightRange,[1,1]);
  assert(report.coverage.head>0&&report.coverage.headBodyOverlap===report.coverage.head);
  const disjoint=[...uv.slice(0,6),.6,.6,.9,.6,.6,.9];
  assert.equal(auditHqHeadGeometry("female",pos,disjoint,indices,joints,weights,[39]).coverage.headBodyOverlap,0);
  assert.equal(JSON.stringify([pos,uv,joints,weights,indices]),before);
  assert.throws(()=>auditHqHeadGeometry("female",pos,uv,[0,1,20],joints,weights,[39]));
});

test("developer appearance selection covers only approved human references on both rigs",()=>{
  const canonical=hqAppearanceForIdentity("adventurer-1","Ada Stone");
  for(let portrait=25;portrait<89;portrait++)for(const body of ["female","male"] as const){
    if(!isBaseGameHeroPortrait(portrait)){assert.throws(()=>hqAppearanceForPreview(portrait,body));continue;}
    const preview=hqAppearanceForPreview(portrait,body);
    assert.equal(preview.portrait,portrait);
    assert.equal(preview.body,body);
    assert.equal(preview.key,"appearance-v1:"+portrait+":"+body);
    assert.deepEqual(preview.reference,hqPortraitReference(portrait));
  }
  assert.throws(()=>hqAppearanceForPreview(24,"female"));
  assert.throws(()=>hqAppearanceForPreview(89,"male"));
  assert.deepEqual(hqAppearanceForIdentity("adventurer-1","Ada Stone"),canonical);
});

import {HQ_FACE_REFERENCES,hqFaceReference,HQ_FACE_DEFAULT_FIT,bakeHqFacePixels,sampleHqFace,calibrateHqFaceProjection} from "../../src/game/hqHeroFaceBake.ts";
test("eight authored face candidates cover visible humanlike portraits only",()=>{
  assert.equal(HQ_FACE_REFERENCES.length,8);
  assert.equal(new Set(HQ_FACE_REFERENCES.map(r=>r.portrait)).size,8);
  for(const r of HQ_FACE_REFERENCES){
    const reference=hqPortraitReference(r.portrait);
    assert.equal(reference?.form,"humanlike");assert.equal(reference?.visibility,"full");assert.equal(reference?.headwear,"none");
    assert.deepEqual(hqFaceReference(r.portrait),r);
  }
  assert.equal(hqFaceReference(40),null);assert.equal(hqFaceReference(32),null);
  assert.equal(new Set(HQ_FACE_REFERENCES.map(r=>JSON.stringify(sampleHqFace(r,0,.58)))).size,8);
});
test("face UV bake preserves source, back, body, mixed, overlapping and alpha bytes",()=>{
  const width=64,height=64,pixels=new Uint8Array(width*height*4).fill(170);
  for(let i=3;i<pixels.length;i+=4)pixels[i]=230;
  const positions=[
    -.05,.85,.05, .05,.85,.05, -.05,.98,.05, .05,.98,.05,
    -.05,.85,-.05, .05,.85,-.05, -.05,.98,-.05,
    -.05,.5,0, .05,.5,0, -.05,.6,0,
    -.05,.85,.05, .05,.85,.05, -.05,.5,0
  ];
  const uv=[.04,.04,.48,.04,.04,.48,.48,.48, .55,.04,.95,.04,.55,.44, .55,.55,.95,.55,.55,.95, .04,.55,.48,.55,.04,.95];
  const indices=[0,1,2,1,3,2,4,5,6,7,8,9,10,11,12];
  const input={body:"female" as const,positions,uv,indices,pixels,width,height,reference:HQ_FACE_REFERENCES[0],fit:HQ_FACE_DEFAULT_FIT};
  const before=JSON.stringify([positions,uv,indices,Array.from(pixels)]);
  const result=bakeHqFacePixels(input);
  assert(result.changedPixels>0);
  assert(result.protectedPixels>0);
  assert(result.featurePixels.every(n=>n>0));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4;
    assert.equal(result.pixels[i+3],230);
    if(x>=width/2||y>=height/2)assert.deepEqual(result.pixels.slice(i,i+4),pixels.slice(i,i+4));
  }
  assert.equal(JSON.stringify([positions,uv,indices,Array.from(pixels)]),before);
  const second=bakeHqFacePixels({...input,reference:HQ_FACE_REFERENCES[1]});
  assert.notDeepEqual(second.pixels,result.pixels);
  // Add a non-head triangle sharing the first head triangle's UVs.
  const overlap=bakeHqFacePixels({...input,uv:[...uv,.04,.04,.48,.04,.04,.48],
    positions:[...positions, -.05,.4,0,.05,.4,0,-.05,.5,0],indices:[...indices,13,14,15]});
  for(let y=3;y<28;y++)for(let x=3;x<28-y;x++){
    const i=(y*width+x)*4;assert.deepEqual(overlap.pixels.slice(i,i+4),pixels.slice(i,i+4));
  }
  assert(overlap.changedPixels<result.changedPixels);
  assert.throws(()=>bakeHqFacePixels({...input,fit:{...HQ_FACE_DEFAULT_FIT,width:0}}));
});

test("head projection supports distinct source centers and bounded yaw correction",()=>{
  const geometry=[-.05,.85,.05,.05,.85,.05,-.05,.98,.05,.05,.98,.05,-.05,.85,-.05,.05,.85,-.05,-.05,.98,-.05,.05,.98,-.05];
  const head=new Uint8Array(8).fill(1);
  const baseline=calibrateHqFaceProjection(geometry,head,HQ_FACE_DEFAULT_FIT);
  const shifted=geometry.map((n,i)=>n+(i%3===0?.045:i%3===2?-.022:0));
  const translated=calibrateHqFaceProjection(shifted,head,HQ_FACE_DEFAULT_FIT);
  const a=baseline.project(0,.915,.05),b=translated.project(.045,.915,.028);
  assert(Math.abs(a.x-b.x)<1e-8&&Math.abs(a.y-b.y)<1e-8&&Math.abs(a.depth-b.depth)<1e-8);
  assert.equal(baseline.report.yawDegrees,0);
  assert.equal(calibrateHqFaceProjection(geometry,head,{...HQ_FACE_DEFAULT_FIT,yaw:25}).report.yawDegrees,25);
  assert(baseline.project(0,.915,.05).depth>baseline.project(0,.915,-.05).depth);
});

test("asymmetric lower-head extensions cannot displace the upper skull face frame",()=>{
  // The observed female source head has an approximately symmetric upper
  // skull, but its full lateral AABB extends much farther to positive X.
  const geometry:number[]=[];
  for(const y of [.85,.89,.95,.96,.97,.98]){
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      geometry.push(.044*Math.cos(a),y,.038*Math.sin(a));
    }
  }
  const input=(p:number[])=>calibrateHqFaceProjection(p,new Uint8Array(p.length/3).fill(1),HQ_FACE_DEFAULT_FIT);
  const baseline=input(geometry);
  const extended=input([...geometry,.104,.85,-.015,.103,.89,-.018]);
  assert(Math.abs(extended.report.center[1]-baseline.report.center[1])<1e-8);
  assert(Math.abs(extended.report.lateralSpan-baseline.report.lateralSpan)<1e-8);
  assert(extended.report.fullLateralMidpoint>.025);
  assert(extended.report.fullLateralSpan>extended.report.lateralSpan*1.5);
  for(const x of [-.014,0,.014]){
    const a=baseline.project(x,.92,.035),b=extended.project(x,.92,.035);
    assert(Math.abs(a.x-b.x)<1e-8);
    assert(Math.abs(a.y-b.y)<1e-8);
  }
  assert(extended.project(-.014,.92,.035).x<0);
  assert(extended.project(.014,.92,.035).x>0);
});

import {HQ_IDENTITY_PROFILES,hqIdentityProfile,hqIdentityHeadFrame,shapeHqIdentityHead,buildHqIdentityHair,hqSkinPigment,hqSkinTint,sampleHqNeutralFace} from "../../src/game/hqHeroIdentityProfile.ts";
test("identity profiles are deterministic, distinct and scoped to the eight supported face candidates",()=>{
  assert.equal(HQ_IDENTITY_PROFILES.length,8);
  assert.equal(new Set(HQ_IDENTITY_PROFILES.map(p=>p.hair)).size,8);
  for(const reference of HQ_FACE_REFERENCES){
    const p=hqIdentityProfile(reference.portrait);assert(p);
    assert.equal(hqPortraitReference(reference.portrait)?.visibleBeard,p.beard!=="none");
    assert(p.shape.every(n=>Math.abs(n)<=.10));
  }
  assert.equal(hqIdentityProfile(32),null);
  assert.equal(hqIdentityProfile(40),null);
});
test("coherent skin tint preserves relative pigment differences and rejects cold or neutral colors",()=>{
  assert(hqSkinPigment(220,175,140));
  assert(!hqSkinPigment(70,100,150));
  assert(!hqSkinPigment(180,180,180));
  assert.deepEqual(hqSkinTint([220,175,140],[220,175,140],[120,76,51]),[120,76,51]);
  const lighter=hqSkinTint([235,190,155],[220,175,140],[120,76,51]);
  assert(lighter.every((n,i)=>n>[120,76,51][i]));
});
test("neutral art sampler keeps alpha and bilinearly interpolates only normalized image coordinates",()=>{
  const map={width:2,height:2,pixels:Uint8Array.from([0,0,0,0,200,0,0,255,0,200,0,255,200,200,0,255])};
  assert.deepEqual(sampleHqNeutralFace(map,-1,0),[0,0,0,0]);
  assert.deepEqual(sampleHqNeutralFace(map,0,.5),[100,100,0,.75]);
  assert.deepEqual(sampleHqNeutralFace(map,2,.5),[0,0,0,0]);
});
test("private shape and fitted hair modules retain body geometry and distinct silhouettes",()=>{
  const positions:number[]=[],indices:number[]=[],sides=24,rows=16;
  for(let j=0;j<=rows;j++)for(let i=0;i<=sides;i++){
    const a=i/sides*Math.PI*2,p=.015+(Math.PI-.03)*j/rows;
    positions.push(.046*Math.sin(p)*Math.sin(a),.91+.069*Math.cos(p),.044*Math.sin(p)*Math.cos(a));
    if(i&&j){const k=(j-1)*(sides+1)+i-1;indices.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);}
  }
  positions.push(.20,.65,.02,0,.5,0);
  const original=positions.slice(),profile=HQ_IDENTITY_PROFILES[0];
  const frame=hqIdentityHeadFrame("female",positions);
  assert(frame.width>.05&&frame.top>.97);
  const shape=shapeHqIdentityHead("female",positions,profile);
  assert(shape.changedVertices>0&&shape.maxDisplacement<.015);
  assert.deepEqual(Array.from(shape.positions.slice(-6)),Array.from(Float32Array.from(positions.slice(-6))));
  const a=buildHqIdentityHair("female",shape.positions,indices,profile);
  const b=buildHqIdentityHair("female",shape.positions,indices,HQ_IDENTITY_PROFILES[1]);
  assert(a.hair.positions.length>100&&a.beard.indices.length===0&&b.beard.indices.length>100);
  assert.notDeepEqual(a.hair.positions,b.hair.positions);
  for(const mesh of [a.hair,b.hair,b.beard]){
    assert(mesh.positions.every(Number.isFinite));
    assert.equal(mesh.colors.length,mesh.positions.length/3*4);
    assert(mesh.indices.every(n=>n>=0&&n<mesh.positions.length/3));
  }
  assert.deepEqual(positions,original);
});
test("skin harmonization changes eligible neck/arm pigment without altering protected cloth or alpha",()=>{
  const width=80,height=80,pixels=new Uint8Array(width*height*4);
  for(let i=0;i<pixels.length;i+=4)pixels.set([220,175,140,231],i);
  const positions=[
    -.05,.85,.05,.05,.85,.05,-.05,.98,.05,.05,.98,.05,
    -.05,.85,-.05,.05,.85,-.05,-.05,.98,-.05,
    .22,.55,0,.30,.55,0,.22,.70,0,
    -.04,.65,0,.04,.65,0,0,.73,0
  ];
  const uv=[.04,.04,.48,.04,.04,.48,.48,.48,.55,.04,.95,.04,.55,.44,.55,.55,.95,.55,.55,.95,.04,.55,.48,.55,.04,.95];
  const result=bakeHqFacePixels({body:"female",positions,uv,indices:[0,1,2,1,3,2,4,5,6,7,8,9,10,11,12],
    pixels,width,height,reference:HQ_FACE_REFERENCES[4],fit:HQ_FACE_DEFAULT_FIT,harmonizeSkin:true});
  assert(result.skinPixels>0&&result.skinBodyPixels>0);
  assert(result.sourceSkin);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4;
    assert.equal(result.pixels[i+3],231);
    if(x<width/2&&y>=height/2)assert.deepEqual(result.pixels.slice(i,i+4),pixels.slice(i,i+4));
  }
});

import {readFileSync as readAnatomicalAsset} from "node:fs";
import {parseHqAnatomicalAsset,fitHqAnatomicalHead,hqAnatomicalBodyIndices,buildHqAnatomicalEye,hqAnatomicalExpression,isHqAnatomicalPilot} from "../../src/game/hqHeroAnatomicalHead.ts";
test("vendored anatomical assets contain real indexed topology, authored facial deltas and distinct identities",()=>{
  const results=[];
  for(const [portrait,body] of [[26,"female"],[29,"male"]] as const){
    const asset=parseHqAnatomicalAsset(JSON.parse(readAnatomicalAsset(new URL("../../public/assets/hq-head-pilot/portrait-"+portrait+".json",import.meta.url),"utf8")),portrait,body);
    assert(asset.positions.length/3>4000);
    assert(asset.indices.length/3>8000);
    assert(asset.blink.some(n=>Math.abs(n)>.001)&&asset.smile.some(n=>Math.abs(n)>.001)&&asset.open.some(n=>Math.abs(n)>.001));
    const cut=body==="female"?.83565:.80347;
    const source:number[]=[];
    for(const y of [cut-.015,cut-.008,cut,cut+.02,cut+.05,cut+.085,cut+.11,cut+.13]){
      const r=y<cut+.02?.028:.045;
      for(let j=0;j<24;j++){const a=j*Math.PI/12;source.push(r*Math.cos(a),y,r*Math.sin(a));}
    }
    const fit=fitHqAnatomicalHead(asset,source);
    assert(fit.positions.every(Number.isFinite));
    assert(fit.blink.some((v,i)=>Math.abs(v-fit.positions[i])>.0005));
    assert(fit.smile.some((v,i)=>Math.abs(v-fit.positions[i])>.0005));
    assert(fit.open.some((v,i)=>Math.abs(v-fit.positions[i])>.0005));
    assert.equal(fit.neckBlend.length,fit.positions.length/3);
    assert(fit.eyes.every(e=>e.radii.every(r=>r>0&&r<.03)));
    for(const e of fit.eyes){
      const eye=buildHqAnatomicalEye(e.center,e.radii,asset.iris);
      assert.equal(eye.colors.length,eye.positions.length/3*4);
      assert(eye.indices.every(i=>i>=0&&i<eye.positions.length/3));
    }
    results.push(fit.positions);
  }
  assert.notDeepEqual(results[0],results[1]);
  assert(!isHqAnatomicalPilot(26,"male"));
  assert(!isHqAnatomicalPilot(32,"male"));
});
test("anatomical replacement removes pure head triangles but retains mixed and body triangles",()=>{
  const p=[0,.5,0,.1,.5,0,0,.7,0,0,.9,0,.1,.9,0,0,.98,0];
  const indices=[0,1,2,2,3,4,3,4,5];
  const result=hqAnatomicalBodyIndices("female",p,indices);
  assert.deepEqual(result,{indices:[0,1,2,2,3,4],removed:1});
  assert.deepEqual(indices,[0,1,2,2,3,4,3,4,5]);
  assert(hqAnatomicalExpression(4.1,.5,.3,true).blink>.99);
  assert.equal(hqAnatomicalExpression(4.1,.5,.3,false).blink,0);
});

import {parseHqOralAsset,fitHqOralParts,hqEyeGazePositions,hqInteriorOralMask,hqGazeTarget,hqEyeTargetAngles,hqPortraitRestingExpression} from "../../src/game/hqHeroAnatomicalHead.ts";
import {clipHqAnatomicalNeck,stitchHqAnatomicalNeck,hqBoundaryLoops,fairHqAnatomicalNeck,finishHqAnatomicalNeck,polishHqAnatomicalNeck,finishHqSagittalNeck,smoothHqFemaleNeckNormals,hqSagittalChordDeficit,hqNeckContourInset,sampleHqNeckFront,sampleHqNeckSection,hqNeckProfile} from "../../src/game/hqHeroAnatomicalNeck.ts";
test("anatomical neck clip and unequal-ring zipper preserve exact skinned seam and fixed morph boundary",()=>{
  for(const [portrait,body] of [[26,"female"],[29,"male"]] as const){
    const read=(name:string)=>JSON.parse(readAnatomicalAsset(new URL("../../public/assets/hq-head-pilot/"+name+"-"+portrait+".json",import.meta.url),"utf8"));
    const asset=parseHqAnatomicalAsset(read("portrait"),portrait,body),oral=parseHqOralAsset(read("oral"),asset);
    const cut=body==="female"?.83565:.80347;
    const positions:number[]=[],normals:number[]=[],joints:number[]=[],weights:number[]=[],indices:number[]=[],sides=24;
    const levels=[-.06,-.018,.002,.025,.05,.085,.11,.13];
    for(let k=0;k<levels.length;k++)for(let i=0;i<sides;i++){
      const a=i*Math.PI*2/sides,r=k<3?.028:.045;
      positions.push(r*Math.cos(a),cut+levels[k],r*Math.sin(a));
      normals.push(Math.cos(a),0,Math.sin(a));joints.push(3,5,0,0);weights.push(.25,.75,0,0);
      if(k){const u=(k-1)*sides+i,v=(k-1)*sides+(i+1)%sides;indices.push(u,v,u+sides,v,v+sides,u+sides);}
    }
    const original=positions.slice(),bodyCut=clipHqAnatomicalNeck(body,positions,normals,joints,weights,indices);
    assert(bodyCut.ring.length>=sides&&bodyCut.removedTriangles>0);
    assert(bodyCut.indices.every(i=>bodyCut.positions[i*3+1]<=bodyCut.cut+1e-8));
    const stitched=stitchHqAnatomicalNeck(fitHqAnatomicalHead(asset,positions,oral,bodyCut),bodyCut);
    const beforeBody=bodyCut.positions.slice(),fit=fairHqAnatomicalNeck(stitched,bodyCut);
    assert(fit.fairing.validDirections>=24);
    assert(fit.fairing.minAreaRatio>=.15&&fit.fairing.minNormalDot>=.15);
    assert(fit.fairing.profileAfter<=fit.fairing.profileBefore+1e-8);
    assert(fit.fairing.maxDisplacement<=.0121);
    for(let i=0;i<beforeBody.length;i+=3){
      assert.equal(bodyCut.positions[i+1],beforeBody[i+1]);
      if(beforeBody[i+1]<bodyCut.cut-.028)assert.deepEqual(bodyCut.positions.slice(i,i+3),beforeBody.slice(i,i+3));
    }
    for(let i=0;i<stitched.positions.length;i+=3){
      if(stitched.positions[i+1]>=bodyCut.cut+.027)assert.deepEqual(fit.positions.slice(i,i+3),stitched.positions.slice(i,i+3));
    }
    assert(fit.frame.collarAnchorError<1e-8);
    assert(Number.isFinite(fit.maxBridgeEdge)&&fit.maxBridgeEdge<.04);
    assert.equal(fit.oralMaskVertices,portrait===26?49:81);
    const mask=hqInteriorOralMask(asset,oral);
    for(let i=0;i<mask.length;i++)if(!mask[i])assert(fit.colors[i*4]>.85&&fit.colors[i*4+1]>.6&&fit.colors[i*4+2]>.65);
    assert.equal(fit.seamPairs.length,bodyCut.ring.length);
    assert.equal(fit.bridgeTriangles,fit.headRingVertices+bodyCut.ring.length);
    for(const pair of fit.seamPairs){
      const p=fit.positions.slice(pair.head*3,pair.head*3+3),b=bodyCut.positions.slice(pair.body*3,pair.body*3+3);
      assert.deepEqual(p,b);
      for(const morph of [fit.blink,fit.smile,fit.open])assert.deepEqual(morph.slice(pair.head*3,pair.head*3+3),p);
      assert(Math.abs(bodyCut.weights.slice(pair.body*4,pair.body*4+4).reduce((s,n)=>s+n,0)-1)<1e-8);
    }
    // A second pass starts from the same clipped source and retains the
    // exact accepted baseline; both surfaces still share expression seams.
    const bodyAgain=clipHqAnatomicalNeck(body,positions,normals,joints,weights,indices);
    const finished=finishHqAnatomicalNeck(stitched,bodyAgain);
    assert.deepEqual(finished.fairing,fit.fairing);
    assert(finished.finishing.profileAfter<=finished.finishing.profileBefore+1e-8);
    assert(finished.finishing.outerAfter<=finished.finishing.outerBefore+1e-8);
    assert(finished.finishing.maxDisplacement<=.0041);
    assert(finished.finishing.minAreaRatio>=.15&&finished.finishing.minNormalDot>=.15);
    for(const pair of finished.seamPairs){
      const p=bodyAgain.positions.slice(pair.body*3,pair.body*3+3);
      for(const m of [finished.positions,finished.blink,finished.smile,finished.open])assert.deepEqual(m.slice(pair.head*3,pair.head*3+3),p);
    }
    for(let i=0;i<fit.positions.length;i+=3)if(fit.positions[i+1]>=bodyCut.cut+.043)assert.deepEqual(finished.positions.slice(i,i+3),fit.positions.slice(i,i+3));
    const bodyPolish=clipHqAnatomicalNeck(body,positions,normals,joints,weights,indices);
    const polished=polishHqAnatomicalNeck(stitched,bodyPolish,body);
    assert.deepEqual(polished.fairing,finished.fairing);
    assert.deepEqual(polished.finishing,finished.finishing);
    assert(polished.contour.maxDisplacement<=.0061);
    assert(polished.contour.minAreaRatio>=.15&&polished.contour.minNormalDot>=.15);
    assert(polished.contour.after.front<=polished.contour.before.front);
    assert(polished.contour.after.rear<=polished.contour.before.rear);
    for(const pair of polished.seamPairs){
      const p=bodyPolish.positions.slice(pair.body*3,pair.body*3+3);
      for(const m of [polished.positions,polished.blink,polished.smile,polished.open])assert.deepEqual(m.slice(pair.head*3,pair.head*3+3),p);
    }
    for(let i=0;i<finished.positions.length;i+=3){
      assert.equal(polished.positions[i+1],finished.positions[i+1]);
      if(finished.positions[i+1]>=bodyCut.cut+.047)assert.deepEqual(polished.positions.slice(i,i+3),finished.positions.slice(i,i+3));
    }
    const bodySagittal=clipHqAnatomicalNeck(body,positions,normals,joints,weights,indices);
    const sagittal=finishHqSagittalNeck(stitched,bodySagittal,body);
    assert.deepEqual(sagittal.contour,polished.contour);
    assert(sagittal.sagittal.maxDisplacement<=.0041);
    assert.equal(sagittal.sagittal.maxLateralShift,0);
    assert(sagittal.sagittal.minAreaRatio>=.15&&sagittal.sagittal.minNormalDot>=.15);
    assert(sagittal.sagittal.after.rearBend<=sagittal.sagittal.before.rearBend);
    for(let i=0;i<polished.positions.length;i+=3){
      assert.equal(sagittal.positions[i],polished.positions[i]);
      assert.equal(sagittal.positions[i+1],polished.positions[i+1]);
      if(polished.positions[i+1]>=bodyCut.cut+.060)assert.deepEqual(sagittal.positions.slice(i,i+3),polished.positions.slice(i,i+3));
    }
    for(const pair of sagittal.seamPairs){
      const p=bodySagittal.positions.slice(pair.body*3,pair.body*3+3);
      for(const m of [sagittal.positions,sagittal.blink,sagittal.smile,sagittal.open])assert.deepEqual(m.slice(pair.head*3,pair.head*3+3),p);
    }
    assert.deepEqual(positions,original);
    const checkExpressions=(a:typeof asset,f:typeof sagittal)=>{
      const original=f.positions.slice(),targets=buildHqFacialExpressions(a,f);
      assert.deepEqual(targets.map(e=>e.name),HQ_EMOTIONS);
      assert.deepEqual(f.positions,original);
      for(const e of targets){
        assert(e.positions.length===original.length&&e.positions.every(Number.isFinite));
        assert(e.report.minAreaRatio>=.35&&e.report.minNormalDot>=.45&&e.report.browOffset>.00005);
        for(const pair of f.seamPairs)assert.deepEqual(e.positions.slice(pair.head*3,pair.head*3+3),original.slice(pair.head*3,pair.head*3+3));
      }
      for(const e of targets){
        assert(e.report.blinkStrength>0&&e.report.blinkArea>=.35&&e.report.blinkNormal>=.45);
        assert(e.blinkPositions.every(Number.isFinite));
        for(const pair of f.seamPairs)assert.deepEqual(e.blinkPositions.slice(pair.head*3,pair.head*3+3),original.slice(pair.head*3,pair.head*3+3));
      }
      const actions=buildHqBilateralActions(a,f);
      assert.equal(actions.length,20);
      for(const channel of actions){
        assert(channel.report.minAreaRatio>=.35&&channel.report.minNormalDot>=.45&&channel.report.maxDisplacement>=.00002);
        for(let i=0;i<a.positions.length;i+=3)if(a.positions[i]*channel.side<=0)assert.deepEqual(channel.positions.slice(i,i+3),original.slice(i,i+3));
        for(const pair of f.seamPairs)assert.deepEqual(channel.positions.slice(pair.head*3,pair.head*3+3),original.slice(pair.head*3,pair.head*3+3));
      }
      const request=actions.map((_,i)=>i===0?1:i===3?.65:0),mix=resolveHqActionMix(f,actions,request,0,0);
      assert(mix.weights[0]>0&&mix.weights[3]>0&&mix.weights.filter(v=>v>0).length===2&&mix.minAreaRatio>=.35&&mix.minNormalDot>=.45);
      const crowded=resolveHqActionMix(f,actions,actions.map(()=>1),0,0);
      assert(crowded.weights.filter(v=>v>0).length<=4&&crowded.limited>=16);
      const clearance=measureHqFacialClearance(f,original);
      assert(clearance.lids.every(e=>e.samples===11&&Number.isFinite(e.minRadius)));
      assert(clearance.lipGaps.every(Number.isFinite));
      const g=buildHqAnatomicalGroom(a,f,[...targets.map(e=>e.positions),...targets.map(e=>e.blinkPositions),...actions.map(e=>e.positions)]);
      for(const surface of [g.brows,g.lashes,g.beard]){
        assert.equal(surface.emotions.length,HQ_FACE_TARGET_COUNT-3);
        for(const p of surface.emotions)assert(p.length===surface.positions.length&&p.every(Number.isFinite));
      }
      for(const name of ["sad","angry","surprised"]){
        const i=HQ_EMOTIONS.findIndex(n=>n===name);
        assert(g.brows.emotions[i].some((v,j)=>Math.abs(v-g.brows.positions[j])>.00004));
      }
      return g;
    };
    const groom=checkExpressions(asset,sagittal);
    const signatures=new Set<string>();
    for(const [key,profile] of Object.entries(HQ_HUMAN_PROFILES)){
      if(profile.body!==body)continue;
      const index=Number(key) as HqHumanPortrait;
      assert(isHqAnatomicalPilot(index,body));
      assert(!isHqAnatomicalPilot(index,body==="female"?"male":"female"));
      assert.equal(hqAnatomicalSourcePortrait(index),portrait);
      const candidate=hqContrastAnatomicalAsset(asset,index),shape=hqAnatomicalIdentity(candidate,sagittal);
      assert.equal(candidate.positions,asset.positions);
      assert(shape.identity.strength>0&&shape.identity.maxDisplacement>=.0004&&shape.identity.minAreaRatio>=.35&&shape.identity.minNormalDot>=.45);
      assert.deepEqual(shape.eyes,sagittal.eyes);
      assert.deepEqual(shape.positions,hqAnatomicalIdentity({...candidate,skin:asset.skin},sagittal).positions);
      const signature=JSON.stringify(shape.positions);assert(!signatures.has(signature));signatures.add(signature);
      for(const pair of sagittal.seamPairs)for(const m of [shape.positions,shape.blink,shape.smile,shape.open])
        assert.deepEqual(m.slice(pair.head*3,pair.head*3+3),sagittal.positions.slice(pair.head*3,pair.head*3+3));
      const geometry=checkExpressions(candidate,shape),g=geometry.report;
      assert.equal(g.style,profile.style);
      const braids=profile.style==="warrior-braids"?2:("family" in profile&&profile.family==="braid"?("side" in profile?1:2):0);
      assert.equal(g.braidCount,braids);assert.equal(g.braidBandCount,braids*2);
      assert.equal(g.headwear,"cover" in profile?profile.cover:null);
      assert.equal(g.headwearVertices>0,"cover" in profile);
      if("cover" in profile){
        assert(g.headwearShape);assert.equal(g.headwearShape.kind,profile.cover);
        assert(g.headwearShape.vertices>=500&&g.headwearShape.vertices<=4500);
        assert(g.headwearShape.openingWidth>1&&g.headwearShape.openingHeight>.8&&g.headwearShape.rimThickness>.02);
        if(profile.cover==="hood"){
          assert(g.headwearShape.rearOverhang>=.30&&g.headwearShape.topClearance>=.10);
          const s=g.headwearShape.hoodSilhouette;assert(s&&s.version==="open-neck-v2");
          assert(s.eyeOpeningWidth>1&&s.lowerOpeningWidth>s.eyeOpeningWidth&&s.sideFall>1.6);
          assert(s.hemWidth>2&&s.hemRearDepth>1&&s.hemClearance>=.04&&s.rimLength>3.2);
        }else assert.equal(g.headwearShape.hoodSilhouette,undefined);
        const h=g.coveredHair;assert(h&&geometry.headwear);
        assert(h.retainedTriangles>0&&h.retainedVertices===g.hairVertices&&h.retainedTriangles===g.hairTriangles);
        assert(h.removedZoneTriangles>0&&h.retainedTriangles<h.inputTriangles&&h.retainedContactTriangles===0);
        assert.equal(h.inputTriangles,h.retainedTriangles+h.removedZoneTriangles+h.removedContactTriangles+h.removedFragments);
        assert.equal(h.fringeTriangles+h.sideTriangles,h.retainedTriangles);
        assert.equal(countHqHairClothContacts(geometry.hair,geometry.headwear,h.clearance),0);
      }else {assert.equal(g.headwearShape,null);assert.equal(g.coveredHair,null);}
      assert.equal(g.tiedBundle,index===49||index===57);
      assert.equal(g.portraitGroom.earringCount,profile.hoops?2:0);
      assert.equal(g.hairVertices===0,index===52);
      assert.equal(g.beardStrands>0,profile.beard!=="none");
      assert(g.beardProtectedVertices===0&&g.browAnchors===g.browVertices);
      const teeth=fitHqOralParts(candidate,{...oral,portrait:index},shape);
      assert(teeth.jawTravel>.001&&teeth.parts.every(p=>p.positions.every(Number.isFinite)));
    }
    if(portrait===26){
      assert(isHqAnatomicalPilot(37,"female"));
      assert(!isHqAnatomicalPilot(37,"male"));
      assert.equal(hqAnatomicalSourcePortrait(37),26);
      const alternate=hqContrastAnatomicalAsset(asset,37),baseIdentity=hqAnatomicalIdentity(asset,sagittal);
      const fourth=hqAnatomicalIdentity(alternate,sagittal);
      assert.equal(alternate.positions,asset.positions);
      assert.notDeepEqual(alternate.skin,asset.skin);
      assert.notDeepEqual(alternate.iris,asset.iris);
      assert.equal(baseIdentity.positions,sagittal.positions);
      assert.notDeepEqual(fourth.positions,baseIdentity.positions);
      assert.notDeepEqual(fourth.open,baseIdentity.open);
      assert.deepEqual(fourth.indices,baseIdentity.indices);
      assert.deepEqual(fourth.eyes,baseIdentity.eyes);
      assert.deepEqual(hqAnatomicalIdentity({...alternate,skin:asset.skin},sagittal).positions,fourth.positions);
      assert.equal(fourth.identity.basePortrait,26);
      assert(fourth.identity.maxDisplacement>=.0025&&fourth.identity.minAreaRatio>=.35&&fourth.identity.minNormalDot>=.45);
      const f=fourth.identity.femaleContrast;
      assert(f.strength>0&&f.cheekProjection<=-.0008&&f.lipProjection<=-.0015&&f.chinProjection>=.0005&&f.chinSamples>=10&&f.jawExpansion<=-.0008);
      assert.equal(f.protectedDisplacement,0);
      for(const pair of sagittal.seamPairs)for(const m of [fourth.positions,fourth.blink,fourth.smile,fourth.open])
        assert.deepEqual(m.slice(pair.head*3,pair.head*3+3),bodySagittal.positions.slice(pair.body*3,pair.body*3+3));
      const fourthGroom=checkExpressions(alternate,fourth),g=fourthGroom.report;
      assert.equal(g.style,"asymmetric-dark-sidecut");
      assert(g.hairLocks>=70&&g.hairVertices<22000&&g.hairTriangles<40000);
      assert(g.portraitGroom.hairHighestY>8.2&&g.portraitGroom.faceIntrusions===0);
      assert(g.browStrands>=85&&g.browAnchors===g.browVertices&&g.lashStrands===60);
      assert.equal(g.beardStrands,0);
      const details=g.portraitGroom;
      assert(details.coilHeavySide>=60&&details.coilCroppedSide<=20&&details.coilHeavySide>=4*details.coilCroppedSide&&details.clippedFollicles>=200);
      assert(details.browSlitSkipped>=9&&details.earringCount===2&&details.earringVertices===522&&details.earringAnchorGap<.025);
      assert.equal(groom.report.portraitGroom.earringCount,0);
      for(const m of [fourthGroom.hair,fourthGroom.brows,fourthGroom.lashes,fourthGroom.jewelry]){
        assert(m.positions.every(Number.isFinite));
        assert(m.indices.every(i=>i>=0&&i<m.positions.length/3));
        assert.equal(m.colors.length,m.positions.length/3*4);
      }
      const fourthOral=fitHqOralParts(alternate,{...oral,portrait:37},fourth);
      assert(fourthOral.parts.length===3&&fourthOral.jawTravel>.001);
    }
    assert(groom.report.hairLocks>=(portrait===26?40:100));
    assert(groom.report.hairVertices>=2000&&groom.report.hairVertices<=22000);
    assert(groom.report.browStrands>=60&&groom.report.browAnchors===groom.report.browVertices);
    assert(groom.report.lashStrands>=44&&groom.report.lashBlinkTravel>.001);
    assert.equal(groom.report.lashVertices,groom.lashes.positions.length/3);
    if(portrait===26)assert.equal(groom.report.beardStrands,0);
    else{
      assert(groom.report.beardStrands>200&&groom.report.beardJawTravel>.0005);
      assert(Object.values(groom.report.beardRegions).every(n=>n>5));
      assert.equal(groom.report.beardProtectedVertices,0);
      assert(groom.report.beardMaxDiameter<=.0053);
      assert(groom.report.beardShadowVertices>25&&groom.report.beardMaxShadow<=.26);
      assert(groom.report.beardVertices<16256);
      const eyeY=(asset.eyes[0].center[1]+asset.eyes[1].center[1])/2;
      for(let i=0;i<asset.positions.length/3;i++)if(hqBeardProtected(asset.positions[i*3],asset.positions[i*3+1]-eyeY,asset.positions[i*3+2]))
        assert.deepEqual(groom.beardShadow.slice(i*4,i*4+4),sagittal.colors.slice(i*4,i*4+4));
    }
    for(const m of [groom.hair,groom.brows,groom.lashes,groom.beard]){
      assert(m.positions.every(Number.isFinite)&&m.colors.every(Number.isFinite));
      assert(m.indices.every(i=>Number.isInteger(i)&&i>=0&&i<m.positions.length/3));
      assert.equal(m.colors.length,m.positions.length/3*4);
    }
    for(const surface of [groom.brows,groom.lashes,groom.beard])for(const m of [surface.blink,surface.smile,surface.open]){
      assert.equal(m.length,surface.positions.length);assert(m.every(Number.isFinite));
    }
    const oralFit=fitHqOralParts(asset,oral,sagittal);
    assert.equal(oralFit.parts.length,3);
    assert(oralFit.jawTravel>.001);
    const upper=oralFit.parts.find(p=>p.name==="upper")!,lower=oralFit.parts.find(p=>p.name==="lower")!;
    assert.deepEqual(upper.positions,upper.open);
    assert(lower.open.some((v,i)=>Math.abs(v-lower.positions[i])>.001));
    for(const eye of fit.eyes){
      const data=buildHqAnatomicalEye(eye.center,eye.radii,asset.iris);
      const right=hqEyeTargetAngles(eye.center,hqGazeTarget(fit.eyes,0,"right",false),eye.radii);
      const left=hqEyeTargetAngles(eye.center,hqGazeTarget(fit.eyes,0,"left",false),eye.radii);
      const up=hqEyeTargetAngles(eye.center,hqGazeTarget(fit.eyes,0,"up",false),eye.radii);
      assert(right.yaw>0&&left.yaw<0&&up.pitch>0);
      const gaze=hqEyeGazePositions(data.positions,eye.center,eye.radii,right.yaw,up.pitch);
      assert(gaze[0]>data.positions[0]&&gaze[1]>data.positions[1]);
      assert(gaze.some((v,i)=>Math.abs(v-data.positions[i])>.0001));
      for(let i=0;i<gaze.length;i+=3){
        const radial=(k:number)=>((gaze[i+k]-eye.center[k])/eye.radii[k])**2;
        assert(Math.abs(radial(0)+radial(1)+radial(2)-1)<1e-6);
      }
    }
  }
  assert.throws(()=>hqBoundaryLoops([[0,1],[1,2]]),/Non-manifold/);
});

test("neck cross-section samples actual surfaces and the monotone profile cannot introduce a radial bulge",()=>{
  const p:number[]=[],ind:number[]=[],sides=48;
  for(const [y,r] of [[0,.05],[.02,.04],[.04,.03]])for(let i=0;i<sides;i++){
    const a=i*2*Math.PI/sides;p.push(r*Math.cos(a),y,r*Math.sin(a));
    if(y){const k=p.length/3-1,u=k-sides,v=i===sides-1?u-sides+1:u+1,w=v+sides;ind.push(u,v,k,v,w,k);}
  }
  const section=sampleHqNeckSection(p,ind,.01,[0,0]);
  assert(section.every(n=>Math.abs(n-.045)<1e-6));
  const radii=Array.from({length:21},(_,i)=>hqNeckProfile(.05,.03,-10,5,i/20,.04));
  assert.equal(radii[0],.05);assert.equal(radii[20],.03);
  assert(radii.every((n,i)=>n>=.03-1e-9&&n<=.05+1e-9&&(!i||n<=radii[i-1]+1e-9)));
});

test("final silhouette insets distinguish throat, nape and male side without touching skull or outer torso",()=>{
  assert(hqNeckContourInset("female",.012,Math.PI/2)>hqNeckContourInset("male",.012,Math.PI/2));
  assert(hqNeckContourInset("female",.018,-Math.PI/2)>.004);
  assert(hqNeckContourInset("male",-.020,0)>.003);
  assert(hqNeckContourInset("female",-.020,0)<1e-10);
  for(const body of ["female","male"] as const)for(let i=0;i<32;i++){
    const angle=i*Math.PI/16;
    assert.equal(hqNeckContourInset(body,.05,angle),0);
    assert.equal(hqNeckContourInset(body,-.05,angle),0);
  }
});

test("parallel anterior section picks the forward surface, not the nearest radial intersection",()=>{
  const p=[-1,0,1,1,0,1,-1,1,1,1,1,1,-1,0,2,1,0,2,-1,1,2,1,1,2];
  const ind=[0,1,2,1,3,2,4,5,6,5,7,6];
  assert.deepEqual(sampleHqNeckFront(p,ind,.5,[-.5,0,.5]),[2,2,2]);
  assert.deepEqual(sampleHqNeckFront(p,ind,.5,[-.5,0,.5],-1),[-1,-1,-1]);
  assert.equal(hqSagittalChordDeficit(.03,.02,.03,.5),.03-.02);
  assert(hqSagittalChordDeficit(.02,.04,.02,.5)<0);
});

test("H030 short beard explicitly excludes nose and lips while preserving the moustache",()=>{
  for(const x of [0,.08,.15,.22,.28])for(const y of [-.49,-.44,-.39,-.30,-.20])assert.equal(hqShortBeardZone(x,y,1.63),null);
  for(const x of [0,.08,.15,.22,.28])for(const y of [-.65,-.74,-.84])assert.equal(hqShortBeardZone(x,y,1.62),null);
  assert.equal(hqShortBeardZone(.15,-.573,1.61)?.region,"mustache");
  assert.equal(hqShortBeardZone(.15,-.573,1.69),null);
  assert.equal(hqShortBeardZone(.1,-1.03,1.5)?.region,"chin");
});

test("base game human roster partitions the immutable atlas and preserves retained hash identities",()=>{
  const expected=[26,27,29,31,33,37,41,42,43,45,49,50,52,54,55,57,58,59,62,65,67,68,70,71,73,74,76,77,80,81,82,86,87,88];
  assert.deepEqual(BASE_GAME_HERO_PORTRAITS,expected);
  assert.deepEqual(BASE_GAME_LEGACY_PORTRAITS,[0,1,2,7,8,10,17,18,21]);
  assert.equal(DEFERRED_HERO_PORTRAITS.length,30);
  assert.deepEqual([...BASE_GAME_HERO_PORTRAITS,...DEFERRED_HERO_PORTRAITS].sort((a,b)=>a-b),Array.from({length:64},(_,i)=>i+25));
  assert.equal(expected.filter(i=>portraitGender(i)==="female").length,19);
  assert.equal(expected.filter(i=>portraitGender(i)==="male").length,15);
  for(const i of expected)assert.equal(hqPortraitReference(i)?.form,"humanlike");
  for(const i of DEFERRED_HERO_PORTRAITS)assert(hqPortraitReference(i),"Archived metadata must remain");
  const selected=new Set<number>();
  for(let n=1;n<=150;n++)for(const first of HERO_FIRST_NAMES){
    const id="adventurer-"+n,name=first+" Stone",gender=heroNameGender(name);
    const oldPool=(gender==="female"?FEMALE_PORTRAITS:MALE_PORTRAITS).filter(i=>i>=25);
    let hash=2166136261;
    for(const c of id+"\u0000"+name.toLowerCase())hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
    hash=(hash^hash>>>16)>>>0;
    const previous=oldPool[hash%oldPool.length],next=heroPortraitIndex(id,name);
    assert(isBaseGameHeroPortrait(next));selected.add(next);
    if(isBaseGameHeroPortrait(previous))assert.equal(next,previous);
    assert.equal(portraitGender(next),gender);
    assert.equal(heroPortraitIndex(id,name+" #2"),next);
    assert(isBaseGameLegacyPortrait(legacyHeroPortraitIndex(id,name)));
  }
  assert.deepEqual([...selected].sort((a,b)=>a-b),expected);
  for(const id of ["lab-1","lab-2","custom-1","custom-2"]){
    const name="Unnamed custom hero",portrait=heroPortraitIndex(id,name),fallback=legacyHeroPortraitIndex(id,name);
    assert(isBaseGameHeroPortrait(portrait)&&isBaseGameLegacyPortrait(fallback));
    assert.equal(portraitGender(portrait),hqHeroBodyForIdentity(id,name));
    assert.equal(portraitGender(fallback),hqHeroBodyForIdentity(id,name));
    assert.equal(hqHeroBodyForIdentity(id,name),hqHeroBodyForIdentity(id,"Another custom hero"));
  }
});
test("new name allocation uses only available human portraits before repeating",()=>{
  for(let seed=0;seed<8;seed++){
    const random=new SeededRandom(seed),history:{id:string;name:string;status:string}[]=[];
    for(let serial=1;serial<=42;serial++){
      const id="adventurer-"+serial,name=generateHeroName(random,history,id);
      const index=heroPortraitIndex(id,name);
      assert(isBaseGameHeroPortrait(index));
      history.push({id,name,status:"at-shop"});
      assert.equal(new Set(history.map(h=>h.name)).size,serial);
    }
    assert.equal(new Set(history.slice(0,20).map(h=>heroPortraitIndex(h.id,h.name))).size,20);
    assert(new Set(history.map(h=>heroPortraitIndex(h.id,h.name))).size<=34);
  }
});

import {hqAnatomicalIdentity,hqAnatomicalSourcePortrait,hqContrastAnatomicalAsset,hqFaceShapeOffset,HQ_CONTRAST_FACE_SHAPE,HQ_NEUTRAL_FACE_SHAPE,hqSkinColors,hqSkinUvs,hqSkinDetailNormalMap} from "../../src/game/hqHeroAnatomicalIdentity.ts";
test("H042 is an independent male shape and complexion on the same anatomical source",()=>{
  assert(isHqAnatomicalPilot(41,"male"));
  assert(!isHqAnatomicalPilot(41,"female"));
  assert.equal(hqAnatomicalSourcePortrait(41),29);
  const original=parseHqAnatomicalAsset(JSON.parse(readAnatomicalAsset(new URL("../../public/assets/hq-head-pilot/portrait-29.json",import.meta.url),"utf8")),29,"male");
  const contrast=hqContrastAnatomicalAsset(original,41);
  assert.equal(contrast.positions,original.positions);
  assert.notDeepEqual(contrast.skin,original.skin);
  const lip=[.14,8.04,1.66] as const,jaw=[.56,7.88,1.22] as const,nose=[.16,8.31,1.68] as const;
  assert(hqFaceShapeOffset(lip,HQ_CONTRAST_FACE_SHAPE)[2]<-.02);
  assert(hqFaceShapeOffset(jaw,HQ_CONTRAST_FACE_SHAPE)[0]<-.05);
  assert(hqFaceShapeOffset(nose,HQ_CONTRAST_FACE_SHAPE)[0]<-.015);
  // Signed floating-point zero is also exactly zero displacement.
  assert(hqFaceShapeOffset([0,7.1,1.0],HQ_CONTRAST_FACE_SHAPE).every(n=>n===0));
  assert(hqFaceShapeOffset(lip,HQ_NEUTRAL_FACE_SHAPE).every(n=>n===0));
  const source:number[]=[];
  for(const y of [.78847,.79547,.80347,.82347,.85347,.88847,.91347,.93347]){
    const r=y<.82347?.028:.045;
    for(let j=0;j<24;j++){const a=j*Math.PI/12;source.push(r*Math.cos(a),y,r*Math.sin(a));}
  }
  const fitted=fitHqAnatomicalHead(original,source),first=hqAnatomicalIdentity(original,fitted),third=hqAnatomicalIdentity(contrast,fitted);
  assert.equal(first.positions,fitted.positions);
  assert(third.identity.strength>0&&third.identity.maxDisplacement>=.0055);
  const regions=third.identity.regions;
  assert(regions.mouthSamples>100&&regions.lipSamples>100&&regions.jawSamples>20&&regions.noseSamples>50);
  assert(regions.mouthSetback>=.005&&regions.lipCompression>=.00035&&regions.jawInset>=.0015&&regions.noseInset>=.0006);
  assert.equal(regions.collarDisplacement,0);
  const nasal=third.identity.nasalRecovery;
  assert(nasal.strength>0&&nasal.wingSamples>=70&&nasal.wingInset>=.0007);
  assert(nasal.minAreaRatio>=.35&&nasal.minNormalDot>=.45);
  assert.equal(nasal.protectedDisplacement,0);
  assert.equal(nasal.verticalDisplacement,0);
  assert(nasal.profile.peakY>=8.15&&nasal.profile.peakY<=8.30&&nasal.profile.descending);
  assert(nasal.profile.tipToDorsum>=.035*fitted.frame.scale[2]&&nasal.profile.dorsumToRoot>=.035*fitted.frame.scale[2]);
  assert(nasal.profile.samples.every(p=>p.count>=5));
  assert.equal(first.identity.nasalRecovery.strength,0);
  assert.equal(first.identity.nasalRecovery.wingInset,0);
  assert.equal(first.identity.regions.mouthSetback,0);
  assert.equal(first.identity.regions.lipCompression,0);
  assert.equal(first.identity.regions.jawInset,0);
  assert(third.identity.minAreaRatio>=.35&&third.identity.minNormalDot>=.45);
  assert.notDeepEqual(third.positions,first.positions);
  assert.notDeepEqual(third.open,first.open);
  assert.deepEqual(third.eyes,first.eyes);
  assert.deepEqual(third.indices,first.indices);
  assert.equal(fitted.positions,first.positions);
  // A different complexion alone is not allowed to select a different shape.
  assert.deepEqual(hqAnatomicalIdentity({...original,skin:contrast.skin},fitted).positions,first.positions);
  assert.deepEqual(hqAnatomicalIdentity({...contrast,skin:original.skin},fitted).positions,third.positions);
  const targets=buildHqFacialExpressions(contrast,third);
  assert.deepEqual(targets.map(e=>e.name),HQ_EMOTIONS);
  assert(targets.every(e=>e.report.minAreaRatio>=.35&&e.report.minNormalDot>=.45&&e.report.browOffset>.00005));
  const actions=buildHqBilateralActions(contrast,third);
  assert.equal(actions.length,HQ_BILATERAL_ACTIONS.length);
  assert(targets.every(e=>e.report.blinkStrength>0&&e.report.blinkArea>=.35&&e.report.blinkNormal>=.45));
  const groom=buildHqAnatomicalGroom(contrast,third,[...targets.map(e=>e.positions),...targets.map(e=>e.blinkPositions),...actions.map(e=>e.positions)]),baseline=buildHqAnatomicalGroom(original,first);
  assert(groom.brows.emotions.every(p=>p.length===groom.brows.positions.length&&p.every(Number.isFinite)));
  assert(groom.beard.emotions.every(p=>p.length===groom.beard.positions.length&&p.every(Number.isFinite)));
  const g=groom.report,old=baseline.report,pg=g.portraitGroom;
  assert.equal(g.style,"long-golden-waves");
  assert.equal(old.style,"short-dark-curls");
  assert(pg.longLocks>=40&&pg.faceIntrusions===0&&pg.hairLowestY<7.05&&pg.hairHighestY>9.7);
  assert(g.hairLocks>=55&&g.hairVertices<22000&&g.hairTriangles<40000);
  assert(g.browStrands>old.browStrands&&g.browAnchors===g.browVertices);
  assert(g.beardRegions.chin>old.beardRegions.chin&&g.beardRegions.cheek<old.beardRegions.cheek*.6);
  assert(g.beardRegions.mustache>=150&&g.beardProtectedVertices===0&&pg.mustacheMeanLength>=.045&&pg.mustacheColor[0]>g.hairColor[0]*.9);
  assert(pg.beardMeanLength>old.portraitGroom.beardMeanLength*1.35&&pg.beardMaxLength<.09);
  assert(g.beardVertices<16256&&g.beardJawTravel>.0005&&g.beardMaxDiameter<=.0053);
  assert(g.beardShadowVertices>25&&g.beardMaxShadow<=.26);
  for(const [x,y,z] of [[.15,-.44,1.63],[.15,-.74,1.62],[.15,-.573,1.69]])assert.equal(hqGoldenBeardZone(x,y,z),null);
  for(const mesh of [groom.hair,groom.brows,groom.lashes,groom.beard]){
    assert(mesh.positions.every(Number.isFinite));
    assert(mesh.indices.every(i=>i>=0&&i<mesh.positions.length/3));
    assert.equal(mesh.colors.length,mesh.positions.length/3*4);
  }
  for(const mesh of [groom.brows,groom.lashes,groom.beard]){
    assert.equal(mesh.blink.length,mesh.positions.length);
    assert.equal(mesh.smile.length,mesh.positions.length);
    assert.equal(mesh.open.length,mesh.positions.length);
  }
});
test("H042 downcast resting expression is isolated from explicit gaze and other pilots",()=>{
  assert.deepEqual(hqPortraitRestingExpression(41,"auto",true,false),{blinkFloor:.24,gazeYOffset:-.055});
  assert.deepEqual(hqPortraitRestingExpression(37,"auto",true,false),{blinkFloor:.28,gazeYOffset:-.018});
  assert.deepEqual(hqPortraitRestingExpression(37,"center",true,false),{blinkFloor:0,gazeYOffset:0});
  assert.deepEqual(hqPortraitRestingExpression(37,"auto",true,true),{blinkFloor:0,gazeYOffset:0});
  for(const [portrait,preset,auto,inspect] of [[29,"auto",true,false],[26,"auto",true,false],[41,"auto",false,false],[41,"auto",true,true],[41,"center",true,false],[41,"up",true,false]] as const)
    assert.deepEqual(hqPortraitRestingExpression(portrait,preset,auto,inspect),{blinkFloor:0,gazeYOffset:0});
});
test("shared skin pigment, coordinates and tileable normal map are deterministic",()=>{
  const points=[.01,.81,-.02,.04,.89,.02,.01,.81,-.02];
  const colors=hqSkinColors(points),uv=hqSkinUvs(points);
  assert.deepEqual(colors.slice(0,4),colors.slice(8,12));
  assert.deepEqual(uv.slice(0,2),uv.slice(4,6));
  assert.notDeepEqual(colors.slice(0,4),colors.slice(4,8));
  assert(colors.every(v=>Number.isFinite(v)&&v>0&&v<=1));
  assert.deepEqual(hqSkinColors(points),colors);
  const detail=hqSkinDetailNormalMap();
  assert.equal(detail.length,64*64*4);
  assert.deepEqual(hqSkinDetailNormalMap(),detail);
  assert(detail.some((v,i)=>i%4===0&&v!==128));
  assert(detail.every((v,i)=>i%4===3?v===255:i%4===2?v>=250:true));
});


test("remaining human portrait art inventory covers exactly all 30 non-pilot active identities and configured rigs",()=>{
  const inventory=readAnatomicalAsset(new URL("../../docs/HQ_HERO_PORTRAIT_INVENTORY.md",import.meta.url),"utf8");
  const rows=[...inventory.matchAll(/^\| H(\d{3}) \((\d+)\) \| (\d+)\/(\d+) \| (female|male) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/gm)];
  const remaining=BASE_GAME_HERO_PORTRAITS.filter(i=>![26,29,37,41].includes(i));
  assert.deepEqual(rows.map(r=>Number(r[2])),remaining);
  for(const [,hero,index,row,col,rig,face,hair,signature,unknown] of rows){
    const i=Number(index);
    assert.equal(Number(hero),i+1);assert.equal(Number(row),Math.floor((i-25)/8)+1);assert.equal(Number(col),(i-25)%8+1);
    assert.equal(rig,portraitGender(i));
    assert([face,hair,signature,unknown].every(s=>s.trim().length>12));
  }
});

test("female collar shading welds duplicate normals without moving geometry and shares seam normals",()=>{
  // Two non-coplanar faces with duplicate position IDs and opposite
  // authored per-face normals at the collar. An isolated distant face
  // is deliberately outside the repair window.
  const positions=[0,0,.025,.02,0,.025,0,-.02,.025,0,0,.025,0,-.02,.025,-.02,0,.012,.2,-.2,0,.22,-.2,0,.2,-.22,0];
  const normals=[0,0,1,0,0,1,0,0,1,-.55,0,.835,-.55,0,.835,-.55,0,.835,0,0,1,0,0,1,0,0,1];
  const body={positions:positions.slice(),normals:normals.slice(),joints:[],weights:[],indices:[0,1,2,3,4,5,6,7,8],ring:[0],cut:0,removedTriangles:0,splitTriangles:0};
  const head=[0,0,.025,.02,0,.025,0,.02,.025],hn=[0,0,1,0,0,1,0,0,1];
  const result=smoothHqFemaleNeckNormals(body,head,[0,2,1],hn,[{head:0,body:0}],[0,0,0]);
  assert(result.report.bodyVertices>0&&result.report.headVertices>0&&result.report.weldedGroups>=2);
  assert.deepEqual(result.bodyNormals.slice(0,3),result.bodyNormals.slice(9,12));
  assert.deepEqual(result.headNormals.slice(0,3),result.bodyNormals.slice(0,3));
  assert.deepEqual(result.bodyNormals.slice(18),normals.slice(18));
  assert.deepEqual(body.positions,positions);assert.deepEqual(body.normals,normals);
  assert.equal(result.report.maxSeamGap,0);
  assert(result.bodyNormals.every(Number.isFinite)&&result.headNormals.every(Number.isFinite));
});

test("facial emotion recipes and interrupted transitions remain bounded",()=>{
  assert.equal(HQ_EXPRESSION_ACTIONS.length,12);
  assert.equal(HQ_BILATERAL_ACTIONS.length,20);assert.equal(HQ_FACE_TARGET_COUNT,37);
  for(const name of HQ_EMOTIONS)assert(HQ_EMOTION_ACTIONS[name].length===12&&HQ_EMOTION_ACTIONS[name].every(v=>v>=0&&v<=1));
  assert(new Set(HQ_EMOTIONS.map(n=>JSON.stringify(HQ_EMOTION_ACTIONS[n]))).size===HQ_EMOTIONS.length);
  let state:HqEmotionState={name:"neutral",weight:0};
  for(let i=0;i<30;i++)state=stepHqEmotion(state,"angry",1,.016);
  assert.deepEqual(state,{name:"angry",weight:1});
  state=stepHqEmotion(state,"fear",.7,.016);
  assert.equal(state.name,"angry");assert(state.weight<1&&state.weight>0);
  for(let i=0;i<60;i++)state=stepHqEmotion(state,"fear",.7,.016);
  assert.deepEqual(state,{name:"fear",weight:.7});
  for(let i=0;i<30;i++)state=stepHqEmotion(state,"neutral",1,.016);
  assert.deepEqual(state,{name:"neutral",weight:0});
  assert.equal(stepHqEmotion(state,"sad",NaN,.1).weight,0);
});

test("all thirty production identities match the active human roster and configured rigs",()=>{
  assert.equal(Object.keys(HQ_BATCH_ONE).length,6);
  assert.equal(Object.keys(HQ_HUMAN_PROFILES).length,30);
  assert.deepEqual([...Object.keys(HQ_HUMAN_PROFILES).map(Number),26,29,37,41].sort((a,b)=>a-b),BASE_GAME_HERO_PORTRAITS.slice().sort((a,b)=>a-b));
  for(const [id,p] of Object.entries(HQ_HUMAN_PROFILES)){
    const index=Number(id);assert(BASE_GAME_HERO_PORTRAITS.includes(index));assert.equal(p.body,portraitGender(index));assert.equal(hqBatchOneProfile(index)?.style,p.style);
  }
  assert.equal(hqBatchOneProfile(30),undefined);
});


import {hqRuntimeFaceSample,hqCombatFaceContext} from "../../src/game/hqHeroRuntimeFace.ts";
test("runtime acting never invents speech, uses explicit attention and excludes future replay cues",()=>{
  const target=[1,1.5,2] as const;
  const listener=hqRuntimeFaceSample("shop.conversation",.4,0,{time:.37,worldTarget:target,speech:"listener"});
  assert.equal(listener.mouth,0);assert.equal(listener.speaking,false);
  assert.deepEqual(listener.attention,{track:true,worldTarget:target});
  const speaker=hqRuntimeFaceSample("shop.conversation",.4,0,{time:.37,worldTarget:target,speech:"speaker"});
  assert(speaker.mouth>0);
  assert.equal(hqRuntimeFaceSample("shop.conversation",.4,0,{time:.37}).speaking,false);
  const cues=[{t:1,actorId:"enemy",targetId:"hero",kind:"hit" as const,amount:2},{t:3,actorId:"enemy",targetId:"hero",kind:"grab" as const}];
  const early=hqCombatFaceContext("hero",1.1,[],cues);
  assert.equal(early.emotion?.emotion,"pain");assert.equal(early.worldTarget,undefined);
  assert.equal(hqCombatFaceContext("hero",.5,[],cues).emotion?.emotion,"neutral");
  assert.deepEqual(hqCombatFaceContext("hero",1.1,[],cues),early);
  const frame={t:1,actors:[{id:"enemy",x:4,z:5,hp:3,stamina:1,heading:0,phase:"idle" as const}],projectiles:[]};
  // Use a real actor position; the presentation target height is approximate.
  assert.deepEqual(hqCombatFaceContext("hero",1.1,[{...frame,actors:frame.actors.map(x=>({...x,phase:"idle" as never}))}],cues).worldTarget,[4,1.2,5]);
});


import {HqPreparedPayloadCache} from "../../src/game/hqHeroPreparedCache.ts";
test("prepared anatomy cache coalesces pending requests, retains warm entries and evicts by size/LRU",async()=>{
  const cache=new HqPreparedPayloadCache<number>(2,8,value=>value);
  let loads=0;
  let finish!:(value:number)=>void;
  const cold=cache.get("female-glb:37",()=>{loads++;return new Promise<number>(r=>{finish=r;});});
  const concurrent=cache.get("female-glb:37",async()=>{loads++;return 4;});
  assert.equal(cold.status,"miss");assert.equal(concurrent.status,"pending-hit");
  await Promise.resolve();finish(4);
  assert.equal(await cold.promise,4);assert.equal(await concurrent.promise,4);assert.equal(loads,1);
  assert.equal(cache.get("female-glb:37",async()=>0).status,"hit");
  await cache.get("male-glb:41",async()=>4).promise;
  // Touch female so the next 4-byte result evicts the male entry.
  assert.equal(cache.get("female-glb:37",async()=>0).status,"hit");
  await cache.get("male-glb:29",async()=>4).promise;
  assert.equal(cache.get("female-glb:37",async()=>0).status,"hit");
  assert.equal(cache.get("male-glb:41",async()=>4).status,"miss");
});
test("failed and oversized prepared payloads do not poison the runtime cache",async()=>{
  const cache=new HqPreparedPayloadCache<number>(2,8,value=>value);
  await assert.rejects(cache.get("bad",async()=>{throw Error("worker failed");}).promise);
  assert.equal(cache.get("bad",async()=>2).status,"miss");
  await cache.get("huge",async()=>16).promise;
  assert.equal(cache.get("huge",async()=>16).status,"miss");
});


import {encodeHqBaked,decodeHqBaked,hqAnatomicalSourceSignature} from "../../src/game/hqHeroBakedCodec.ts";
test("offline baked binary retains exact typed arrays, plain arrays and aliases",()=>{
  const plain=Array.from({length:140},(_,i)=>Math.sin(i));
  const fixture={plain,again:plain,positions:new Float32Array([1.25,-2,3]),indices:new Uint16Array([0,2,1]),wide:new Uint32Array([70000]),metadata:{label:"H038"}};
  const encoded=encodeHqBaked(fixture),decoded=decodeHqBaked(encoded.buffer) as typeof fixture;
  assert.deepEqual(decoded,fixture);assert.equal(decoded.plain,decoded.again);
  const broken=encoded.slice();broken[0]=0;assert.throws(()=>decodeHqBaked(broken.buffer),/header/);
  assert.throws(()=>decodeHqBaked(encoded.buffer.slice(0,-1)),/buffer|trailing/);
});
test("offline bind signature includes rig, skinning, geometry and indices",async()=>{
  const rig={body:"female" as const,headIndex:4,positions:[.1,.2,.3],normals:[0,1,0],joints:[4,0,0,0],weights:[1,0,0,0],indices:[0,0,0]};
  assert.equal(await hqAnatomicalSourceSignature(rig),await hqAnatomicalSourceSignature({...rig,positions:Float32Array.from(rig.positions)}));
  assert.notEqual(await hqAnatomicalSourceSignature(rig),await hqAnatomicalSourceSignature({...rig,headIndex:5}));
  assert.notEqual(await hqAnatomicalSourceSignature(rig),await hqAnatomicalSourceSignature({...rig,weights:[.9,.1,0,0]}));
});


import {gzipSync} from "node:zlib";
import {decodeHqBakedTransport,hqSha256} from "../../src/game/hqHeroBakedCodec.ts";
test("baked HTTP transport accepts verified compressed or transparent raw payloads and rejects corruption",async()=>{
  const raw=encodeHqBaked({positions:new Float32Array([1,2,3])});
  const compressed=Uint8Array.from(gzipSync(raw));
  const row={bytes:compressed.byteLength,rawBytes:raw.byteLength,sha256:await hqSha256(compressed.buffer),rawSha256:await hqSha256(raw.buffer)};
  assert.deepEqual(new Uint8Array(await decodeHqBakedTransport(compressed.buffer,row)),raw);
  assert.deepEqual(new Uint8Array(await decodeHqBakedTransport(raw.buffer,row)),raw);
  const damaged=compressed.slice();damaged[damaged.length-1]^=1;
  await assert.rejects(decodeHqBakedTransport(damaged.buffer,row),/compressed digest mismatch/);
  const damagedRaw=raw.slice();damagedRaw[damagedRaw.length-1]^=1;
  await assert.rejects(decodeHqBakedTransport(damagedRaw.buffer,row),/raw digest mismatch/);
});


import {HqLastDetail,hqDetailIdentityKey,validateHqGlbBytes,hqActorLoadStage} from "../../src/game/hqHeroLoadScheduling.ts";
test("runtime GLB transport rejects corrupted and truncated headers",()=>{
  const bytes=new Uint8Array(20),view=new DataView(bytes.buffer);
  view.setUint32(0,0x46546c67,true);view.setUint32(4,2,true);view.setUint32(8,20,true);
  assert.equal(validateHqGlbBytes(bytes),bytes);
  const bad=bytes.slice();bad[0]=0;assert.throws(()=>validateHqGlbBytes(bad),/header/);
  assert.throws(()=>validateHqGlbBytes(bytes.slice(0,16)),/size/);
});
test("selected-detail one-entry reuse preserves A/B switching and disposes eviction",()=>{
  const freed:string[]=[],pool=new HqLastDetail<string>(v=>freed.push(v));
  const a=hqDetailIdentityKey({id:"a",name:"A"}),b=hqDetailIdentityKey({id:"b",name:"B"});
  pool.put(a,"actor-a");assert.equal(pool.count,1);
  assert.equal(pool.take(a),"actor-a");pool.put(b,"actor-b");
  assert.deepEqual(freed,[]);assert.equal(pool.take(a),undefined);
  pool.put(a,"actor-a");assert.deepEqual(freed,["actor-b"]);
  pool.clear();pool.clear();assert.deepEqual(freed,["actor-b","actor-a"]);assert.equal(pool.count,0);
});
test("actor load slices serialize and skip cancelled queued work",async()=>{
  const signal=new AbortController(),cancel=new AbortController(),order:string[]=[];
  let finish!:()=>void;
  const first=hqActorLoadStage(signal.signal,()=>new Promise<void>(r=>{order.push("start");finish=r;}));
  const second=hqActorLoadStage(cancel.signal,()=>{order.push("cancelled");});
  const third=hqActorLoadStage(signal.signal,()=>{order.push("third");});
  const rejected=assert.rejects(second,/cancelled/);
  cancel.abort();
  while(!finish)await new Promise(r=>setTimeout(r,1));
  assert.deepEqual(order,["start"]);finish();
  await Promise.all([first,rejected,third]);assert.deepEqual(order,["start","third"]);
});


import {hqDungeonAdmission,HQ_LIVE_DETAIL_LIMIT,HQ_LIVE_DETAIL_PENDING,HqDungeonDetail} from "../../src/game/hqDungeonDetail.ts";
test("LIVE detail admission is bounded, prioritizes focus and retains visible residents independently of TAB",()=>{
  const rows=Array.from({length:10},(_,i)=>({identity:{id:String(i),name:"Hero "+i}}));
  const resident=new Set(rows.slice(0,8).map(t=>hqDetailIdentityKey(t.identity)));
  assert.equal(HQ_LIVE_DETAIL_LIMIT,8);assert.equal(HQ_LIVE_DETAIL_PENDING,2);
  assert.deepEqual(hqDungeonAdmission(rows,"3",resident,8).map(t=>t.identity.id),["3","0","1","2","4","5","6","7"]);
  assert.deepEqual(hqDungeonAdmission(rows,"9",resident,8).map(t=>t.identity.id),["9","0","1","2","3","4","5","6"]);
  assert.equal(hqDungeonAdmission([rows[0],rows[0],{identity:{id:"unknown",name:null}}],null,resident,8).length,1);
});
test("LIVE roster loads multiple independent models, TAB retains visible actors, suspension disposes all",async()=>{
  const models=Array.from({length:3},(_,i)=>{
    const mesh={name:"hero"+i+"-body",isVisible:true,isDisposed:()=>false,isEnabled:()=>true};
    const root={name:"hero"+i,isEnabled:()=>true,isDisposed:()=>false,position:{},rotation:{y:0},getChildMeshes:()=>[mesh]};
    return {mesh,target:{model:{root},identity:{id:String(i),name:"Hero "+i,role:"tank",equipment:{weapon:null,armor:null}},walking:false,gait:0,floorPick:true}};
  });
  const created:string[]=[],disposed:string[]=[],resolveReady:Array<()=>void>=[];
  const owner={runtimeAnatomyEnabled:true,dispose(){},create(identity:{id:string}){
    created.push(identity.id);let enabled=false;
    const actor={body:"female",anchor:{position:{copyFrom(){},asArray:()=>[0,0,0]},rotation:{set(){}},rotationQuaternion:null,isEnabled:()=>enabled},mesh:{isPickable:false,checkCollisions:false,metadata:{}}};
    const request:any={state:{status:"loading"},anatomicalStatus:"ready",anatomicalPerformance:null,bodyPerformance:null,
      pose(){enabled=true;return {status:"selected"};},hide(){enabled=false;},setEquipment(){},setOccupiedHands(){},
      dispose(){enabled=false;request.state={status:"disposed"};disposed.push(identity.id);}};
    request.ready=new Promise<void>(resolve=>resolveReady.push(()=>{request.state={status:"ready",actor};resolve();}));return request;
  }};
  const detail=new HqDungeonDetail({} as any,async()=>owner as any);
  const targets=models.map(m=>m.target) as any;
  detail.setTargets(targets,"0");await Promise.resolve();await Promise.resolve();
  assert.deepEqual(created,["0","1"]);assert.equal(detail.snapshot().pending,2);
  resolveReady.shift()!();await Promise.resolve();assert.equal(created.length,3);
  while(resolveReady.length){resolveReady.shift()!();await Promise.resolve();}
  assert.equal(detail.snapshot().visibleCount,3);assert(models.every(m=>!m.mesh.isVisible));
  detail.setTargets(targets,"2");assert.equal(created.length,3);assert.equal(detail.snapshot().visibleCount,3);
  detail.setTargets([targets[2]],"2");assert.equal(detail.snapshot().visibleCount,1);assert.equal(detail.snapshot().retained,2);
  assert(models[0].mesh.isVisible&&models[1].mesh.isVisible);
  detail.setTargets(targets,"0");assert.equal(created.length,3);assert.equal(detail.snapshot().visibleCount,3);
  detail.setTarget(null);assert.equal(detail.snapshot().resident,0);assert.equal(disposed.length,3);assert(models.every(m=>m.mesh.isVisible));
  detail.dispose();
});


import {HQ_HEADWEAR_PROFILES,HQ_HOOD_SILHOUETTES,buildHqPortraitHeadwear} from "../../src/game/hqHeroAnatomicalHeadwear.ts";
test("all active covered portrait references have independent authored fabric profiles",()=>{
  const expected=BASE_GAME_HERO_PORTRAITS.filter(id=>hqPortraitReference(id)?.headwear!=="none");
  assert.deepEqual(Object.keys(HQ_HEADWEAR_PROFILES).map(Number),expected);
  assert.deepEqual(Object.values(HQ_HEADWEAR_PROFILES).reduce((a,p)=>{a[p.kind]++;return a;},{hood:0,wrap:0,hat:0}),{hood:6,wrap:3,hat:1});
  assert.equal(new Set(Object.values(HQ_HEADWEAR_PROFILES).map(p=>p.signature)).size,10);
});


import {HQ_COVERED_HAIR,hqHairClothContact,hqCoveredHairZone,countHqHairClothContacts} from "../../src/game/hqHeroAnatomicalHairOcclusion.ts";
test("covered hair profiles match all active headwear identities, not uncovered art",()=>{
  assert.deepEqual(Object.keys(HQ_COVERED_HAIR),Object.keys(HQ_HEADWEAR_PROFILES));
  const frame={eyeY:7,top:8.1,bottom:5.7,center:[0,7.3,.5] as const,radii:[.72,.8,.95] as const,hiZ:1.45};
  for(const id of Object.keys(HQ_COVERED_HAIR).map(Number)){
    assert.equal(hqCoveredHairZone(id,[0,8.0,.5],frame),null);
    assert.equal(hqCoveredHairZone(id,[0,7.15,1.4],frame),id===80?"side":"fringe");
  }
  assert.equal(hqCoveredHairZone(68,[.7,6.6,.6],frame),"side");
  assert.equal(hqCoveredHairZone(59,[.7,6.6,.6],frame),null);
  assert.equal(hqCoveredHairZone(80,[.6,6.6,-.3],frame),"side");
});
test("hair/cloth contact catches piercing, coplanar and near-touching triangles",()=>{
  const a=[[0,0,0],[2,0,0],[0,2,0]] as const;
  const cross=[[.5,-1,-1],[.5,2,-1],[.5,.5,2]] as const;
  assert(hqHairClothContact(a,cross));
  assert(hqHairClothContact(a,[[.2,.2,0],[1,.2,0],[.2,1,0]]));
  assert(!hqHairClothContact(a,[[1.5,1.5,0],[2,1.5,0],[1.5,2,0]]));
  const parallel=[[0,0,.001],[2,0,.001],[0,2,.001]] as const;
  assert(!hqHairClothContact(a,parallel));assert(hqHairClothContact(a,parallel,.002));
  assert.equal(countHqHairClothContacts({positions:a.flat(),indices:[0,1,2]},{positions:cross.flat(),indices:[0,1,2]},.0001),1);
});


test("six open-neck hoods are distinct, retain an open lower edge and do not extend below the source neck",()=>{
  assert.deepEqual(Object.keys(HQ_HOOD_SILHOUETTES),Object.entries(HQ_HEADWEAR_PROFILES).filter(([,p])=>p.kind==="hood").map(([id])=>id));
  const frame={eyeY:7,top:8.1,bottom:5.7,center:[0,7.3,.5] as const,radii:[.72,.8,.95] as const,loZ:-.45,hiZ:1.45};
  const seen=new Set<string>();
  for(const id of Object.keys(HQ_HOOD_SILHOUETTES).map(Number)){
    const cloth=buildHqPortraitHeadwear(id,"hood",[90,70,50],frame,q=>q,()=>{throw Error("hood must not sample scalp");});
    const s=cloth.report.hoodSilhouette;assert(s);
    assert(s.lowerOpeningWidth>s.eyeOpeningWidth&&s.sideFall>1.6&&s.hemRearDepth>1.15&&s.hemClearance>=.04);
    assert(cloth.positions.every(Number.isFinite)&&cloth.indices.every(i=>i>=0&&i<cloth.positions.length/3));
    // No triangles cap the central throat or close the face at neck level.
    for(let i=0;i<cloth.indices.length;i+=3){
      const ids=cloth.indices.slice(i,i+3),ps=ids.map(n=>cloth.positions.slice(n*3,n*3+3));
      const q=ps.reduce((a,p)=>a.map((v,k)=>v+p[k]/3),[0,0,0]);
      assert(!(q[1]<frame.eyeY-.65&&q[2]>frame.center[2]+.15&&Math.abs(q[0])<.43));
    }
    const signature=JSON.stringify(cloth.positions);assert(!seen.has(signature));seen.add(signature);
  }
});


import {HqShopActingFacts,hqDisplayedLineDuration,hqDisplayedSpeech,hqHeadingAttention,hqIdentityFacePhase,hqTraitFaceGain} from "../../src/game/hqHeroLivingActing.ts";
test("Living Heroes shop facts are committed, hero-owned, timed, visit-scoped and decay without a store update",()=>{
  const ledger=new HqShopActingFacts(),heroes=[{id:"a",traits:["quiet","brave"] as const},{id:"b",traits:["talkative"] as const}];
  const sale={id:"sale",day:1,type:"sale" as const,adventurerId:"a",worldTick:100,quantity:1,message:"untrusted text"};
  const events=[sale,{...sale,id:"b-walkout",type:"shop-walkout" as const,adventurerId:"b",shopReason:"cannot-afford" as const,worldTick:101},
    {...sale,id:"old",worldTick:0},{...sale,id:"remote",type:"dungeon-live" as const,dungeonHighlight:"trap" as const,worldTick:102},{...sale,id:"future",worldTick:500},{...sale,id:"untimed",worldTick:undefined}];
  ledger.update(events,heroes,102);
  assert.equal(ledger.read("a",102).emotion.sourceId,"sale");
  assert.equal(ledger.read("b",102).emotion.emotion,"sad");
  assert.equal(ledger.read("c",102).emotion.sourceId,null);
  assert.equal(ledger.read("a",99).emotion.sourceId,null);
  assert.equal(ledger.read("a",200).emotion.sourceId,null);
  assert.deepEqual(ledger.read("a",102).traits,heroes[0].traits);
  ledger.update([...events,{...sale,id:"arrival",type:"shop-arrival" as const,worldTick:103}],heroes,103);
  assert.equal(ledger.read("a",103).emotion.sourceId,null);
  ledger.clear();assert.equal(ledger.read("b",102).emotion.sourceId,null);
});
test("actual displayed line owns speech even during a carry pose; never repeats or leaks to another hero",()=>{
  const duration=hqDisplayedLineDuration("Please I need this to survive");
  assert(duration>1&&duration<4);
  const turn={heroId:"a",elapsed:.37,duration},role=hqDisplayedSpeech("a",turn,true);
  assert.equal(role.speech,"speaker");
  assert.equal(hqDisplayedSpeech("b",turn,false).speech,"silent");
  assert.equal(hqDisplayedSpeech("a",{...turn,elapsed:duration},true).speech,"listener");
  const target=[1,2,3] as const;
  const actor=hqRuntimeFaceSample("shop.carry.two_hand",.4,0,{time:2,worldTarget:target,...role,live:true});
  assert(actor.speaking&&actor.mouth>0&&actor.live);
  assert.deepEqual(actor.attention,{track:true,worldTarget:target});
  const idle=hqRuntimeFaceSample("hero.idle",.25,0,{time:2,worldTarget:target,speech:"listener"});
  assert(!idle.speaking&&idle.mouth===0);assert.deepEqual(idle.attention,{track:true,worldTarget:target});
  assert(!hqRuntimeFaceSample("combat.idle",.3,0,{time:2,...role}).speaking);
  const death=hqRuntimeFaceSample("combat.death",.5,0,{time:2,emotion:{emotion:"pain",intensity:1,sourceId:"hit"}});
  assert.equal(death.emotion,"neutral");assert.equal(death.blink,1);assert.equal(death.intensity,0);
});
test("personality affects presentation intensity, not event authority or speaking role",()=>{
  assert(hqTraitFaceGain(["brave"],"fear")<hqTraitFaceGain(["careful"],"fear"));
  const emotion={emotion:"fear" as const,intensity:.65,sourceId:"real-fact"};
  const sample=(traits:readonly ("quiet"|"talkative"|"brave"|"careful")[])=>hqRuntimeFaceSample("hero.idle",.25,0,{time:1,emotion,traits});
  assert(sample(["brave"]).intensity<sample(["careful"]).intensity);
  assert.equal(sample(["talkative"]).emotionSource,"real-fact");assert(!sample(["talkative"]).speaking);
  assert.equal(hqIdentityFacePhase("a"),hqIdentityFacePhase("a"));assert.notEqual(hqIdentityFacePhase("a"),hqIdentityFacePhase("b"));
  assert.deepEqual(hqHeadingAttention(3,1.2,4,0),[3,1.2,6]);
  assert.equal(hqHeadingAttention(3,1.2,4,NaN),undefined);
});


import {hqHeadAngles,hqHeadActionGain,HQ_HEAD_YAW_LIMIT,HQ_HEAD_PITCH_LIMIT} from "../../src/game/hqHeroHeadSteering.ts";
import {hqCombatAwarenessFacts,hqDungeonAwareness,hqDungeonAwarenessIndex,hqFrameAt} from "../../src/game/hqHeroAwareness.ts";
test("V2 head motion is bounded, target-directed and excludes contact-critical clips",()=>{
  assert.equal(hqHeadAngles(1,0,-1,.65),null);
  assert.equal(hqHeadAngles(1,0,1,0),null);
  assert.equal(hqHeadAngles(NaN,0,1,.65),null);
  const a=hqHeadAngles(10,10,.1,.65)!,b=hqHeadAngles(-10,-10,.1,.65)!;
  assert.equal(a.yaw,HQ_HEAD_YAW_LIMIT);assert.equal(b.yaw,-HQ_HEAD_YAW_LIMIT);
  assert(a.pitch<=HQ_HEAD_PITCH_LIMIT&&b.pitch>=-HQ_HEAD_PITCH_LIMIT);
  assert(hqHeadActionGain("shop.conversation")>hqHeadActionGain("hero.walk"));
  for(const action of ["combat.death","combat.grapple.grabbed","combat.attack.spear","combat.defend.roll","shop.pickup"] as const)assert.equal(hqHeadActionGain(action),0);
});
test("V2 encounter awareness uses only local living participants, actual death and final settlement",()=>{
  const specs=["a","b","far","enemy"].map((id,i)=>({id,team:i===3?"monsters" as const:"heroes" as const,role:i===3?"monster" as const:"tank" as const,style:"melee" as const,x:0,z:0,hp:10,maxHp:10,damage:1,armor:0,speed:1,reach:1}));
  const frame=(t:number,dead:boolean)=>({t,actors:specs.map(s=>({id:s.id,x:s.id==="far"?20:s.id==="b"?1:0,z:0,hp:dead&&(s.id==="b"||t===3&&s.id==="enemy")?0:10,stamina:1,heading:0,phase:"idle" as const})),projectiles:[]});
  const frames=[frame(0,false),frame(1,true),frame(3,true)];
  const cues=[{t:1,actorId:"b",targetId:"enemy",kind:"death" as const},{t:2,actorId:"enemy",targetId:"a",kind:"attack" as const}];
  const sample=(id:string,t:number)=>hqCombatAwarenessFacts(id,t,frames,cues,specs,"fight","heroes");
  assert.equal(hqFrameAt(frames,.99)?.t,0);
  assert.equal(sample("a",.9).length,0);
  assert(sample("a",1.1).some(f=>f.emotion==="sad"));
  assert.equal(sample("b",1.1).length,0);
  assert.equal(sample("far",1.1).length,0);
  assert(!sample("a",2.99).some(f=>f.emotion==="happy"));
  assert(sample("a",3).some(f=>f.emotion==="happy"));
  assert.deepEqual(sample("a",1.1),sample("a",1.1));
});
test("V2 dungeon observations use personal event facts and explicit threat, not remote life signals",()=>{
  const events=[{id:"treasure",day:1,worldTick:100,type:"dungeon-live" as const,dungeonHighlight:"treasure" as const,adventurerId:"a",message:"ignored"},
    {id:"remote",day:1,worldTick:101,type:"hero-death-signal" as const,adventurerId:"b",message:"ignored"},
    {id:"future",day:1,worldTick:200,type:"dungeon-live" as const,dungeonHighlight:"trap" as const,adventurerId:"a",message:"ignored"}];
  const rows=hqDungeonAwarenessIndex({events,worldClock:{tick:102,nextSequence:1,pending:[]}});
  assert.equal(hqDungeonAwareness(rows,"a",102).emotion,"surprised");
  assert.equal(hqDungeonAwareness(rows,"b",102).sourceId,null);
  assert.equal(hqDungeonAwareness(rows,"c",102,"TRAPPED").emotion,"fear");
  assert.equal(hqDungeonAwareness(rows,"a",200).sourceId,null);
});


import {hqSpearWristDelta,HQ_SPEAR_WRIST_LIMIT} from "../../src/game/hqHeroSpearSteering.ts";
import {Vector3 as GripVector} from "@babylonjs/core/Maths/math.vector.js";
test("runtime spear wrist correction is bounded and fades through perpendicular sign changes",()=>{
  const from=new GripVector(1,0,0);
  const q=(dot:number)=>hqSpearWristDelta(from,new GripVector(dot,Math.sqrt(1-dot*dot),0));
  const angle=(a:ReturnType<typeof q>)=>2*Math.acos(Math.min(1,Math.abs(a.w)));
  assert(angle(q(.3))<=HQ_SPEAR_WRIST_LIMIT+1e-8);
  assert(angle(q(.0001))<.00001&&angle(q(-.0001))<.00001);
  assert.equal(angle(q(0)),0);assert(angle(q(.5))>0);
});
