/** Deliver the owner's original Tettel GLB unchanged to the Vite public tree.
 * Matches the existing Ghoul predev/prebuild asset pipeline.
 * No generated binary is committed or checked into public/.
 */
import {readFileSync,copyFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,dirname} from "node:path";
const source=resolve("assets/tripo/source/tripo_convert_eacb9990-b07c-4509-af44-a55dada97868.glb");
const target=resolve(process.argv[2]??"public/assets/models/tettel-tripo.glb");
if(source===target)throw Error("Refusing to overwrite Tettel source");
const data=readFileSync(source);
const digest=createHash("sha256").update(data).digest("hex");
if(digest!=="0182b995bfca811d7d18880829f0dc6dd39b810255bb2b2d73c0354873f09bfd")
  throw Error("Tettel source checksum mismatch: "+digest);
mkdirSync(dirname(target),{recursive:true});
copyFileSync(source,target);
console.log("Original Tettel GLB delivered unchanged: "+data.length+" bytes");
