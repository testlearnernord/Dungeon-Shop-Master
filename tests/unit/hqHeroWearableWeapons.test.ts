import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {generateGearModels} from "../../tools/asset_generation/build_gear_models.mjs";

test("wearable geometry is split into eight deterministic variants; shelf authoring stays byte-identical",()=>{
  const models=generateGearModels({wearable:true}),again=generateGearModels({wearable:true});
  assert.equal(models.size,8);
  for(const part of ["sword","shield","spear","staff"]){
    for(const tier of [1,2]){
      const id=part+"-t"+tier,m=models.get(id);
      assert(m&&m.count>0);
      assert.deepEqual(m.bytes,again.get(id).bytes);
      assert(m.min.every(Number.isFinite)&&m.max.every(Number.isFinite));
      assert(m.min[1]<0&&m.max[1]>0,"Grip must lie within longitudinal span");
      const data=Buffer.from(m.bytes);
      assert.equal(data.toString("ascii",0,4),"glTF");
      assert.equal(data.readUInt32LE(8),data.length);
    }
    assert.notDeepEqual(models.get(part+"-t1").bytes,models.get(part+"-t2").bytes);
  }
  for(const [id,m] of generateGearModels()){
    assert.deepEqual(Buffer.from(m.bytes),readFileSync(new URL("../../public/assets/models/"+id+".glb",import.meta.url)),"Shelf model changed: "+id);
  }
});
