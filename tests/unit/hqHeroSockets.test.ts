import assert from "node:assert/strict";
import test from "node:test";
import {Vector3} from "@babylonjs/core/Maths/math.vector.js";
import {hqGearAttachments,hqHeroRestCalibration,hqGripFrame,hqTwoHandSpearFrame,hqWeaponDisplayScale} from "../../src/game/hqHeroSockets.ts";
import {GEAR_BY_ITEM} from "../../src/game/gearCatalog.ts";
import {readFileSync} from "node:fs";

test("all equipped class and tier combinations project only actual owned parts",()=>{
  for(const role of ["tank","DPS","healer"] as const){
    for(const weapon of [null,"unknown",...Object.values(GEAR_BY_ITEM).map(g=>g.name)]){
      for(const armor of [null,"Leather Vest","Ghoul Leather Vest","Spear"]){
        const parts=hqGearAttachments(role,{weapon,armor});
        const entry=Object.values(GEAR_BY_ITEM).find(g=>g.name===weapon);
        const valid=entry?.slot==="weapon"&&entry.role===role;
        const expected=valid?(role==="tank"?["sword","shield"]:role==="DPS"?["spear"]:["staff"]):[];
        assert.deepEqual(parts.filter(p=>p.part!=="vest").map(p=>p.part),expected);
        assert.equal(parts.some(p=>p.part==="vest"),armor==="Leather Vest"||armor==="Ghoul Leather Vest");
        for(const part of parts){
          if(part.part==="vest")assert.equal(part.tier,armor==="Leather Vest"?1:2);
          else assert.equal(part.tier,entry?.tier);
          assert.equal(part.socket,part.part==="vest"?"torso":part.part==="shield"?"Left":"Right");
        }
      }
    }
  }
});
test("rest calibration preserves source proportions and ground reference",()=>{
  const audit=JSON.parse(readFileSync(new URL("../../assets/tripo/hq-heroes.audit.json",import.meta.url),"utf8"));
  for(const body of ["female","male"] as const){
    const bounds=audit.bodies.find((b:{body:string})=>b.body===body).meshes[0];
    const c=hqHeroRestCalibration(body);
    assert(Math.abs(bounds.min[1]*c.scale+c.groundOffset)<1e-10);
    assert(Math.abs(bounds.max[1]*c.scale+c.groundOffset-c.height)<1e-10);
  }
  assert(Math.abs(hqHeroRestCalibration("female").height-1.8)<1e-10);
  assert(hqHeroRestCalibration("male").height<1.8);
});
test("grip math is orthonormal, translation invariant and rejects degenerate hands",()=>{
  const palm=new Vector3(0,0,0),index=new Vector3(1,1,0),middle=new Vector3(1,0,0),pinky=new Vector3(1,-1,0),thumb=new Vector3(.5,0,0);
  const a=hqGripFrame(palm,index,middle,pinky,thumb)!;
  assert(Math.abs(Vector3.Dot(a.axis,a.across))<1e-10);
  assert.equal(a.axis.length(),1);
  assert.equal(hqGripFrame(palm,palm,palm,palm,palm),null);
  const delta=new Vector3(0,2,1);
  const b=hqGripFrame(...([palm,index,middle,pinky,thumb].map(p=>p.add(delta)) as [Vector3,Vector3,Vector3,Vector3,Vector3]))!;
  assert(Vector3.Distance(b.center,a.center.add(delta))<1e-10);
  const spear=hqTwoHandSpearFrame(a,b)!;
  assert(Vector3.Distance(spear.axis,delta.normalize())<1e-10);
  assert.equal(hqTwoHandSpearFrame(a,a),null);
});

test("world-space wearables follow the diorama scale and restore normal size; parented miniatures do not double scale",()=>{
  assert.equal(hqWeaponDisplayScale(.43,false),.43);
  assert.equal(hqWeaponDisplayScale(1,false),1);
  assert.equal(hqWeaponDisplayScale(.43,true),1);
});
