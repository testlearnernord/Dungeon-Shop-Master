# HQ hero source rig audit — #488 (partial)

Source commit `bf11085470d3c972c3c93c56161c452826d5453e`. Both original source GLBs are retained byte-for-byte, outside public/. The machine-readable [audit](../assets/tripo/hq-heroes.audit.json) contains every original clip, source index, exact truncated export name, sample-derived duration, channel set, interpolation, hips translation bounds and exact-sample fingerprint. Rest TRS, global matrices, inverse binds and per-joint comparisons are included. Run `node tools/asset_generation/audit_hq_heroes.mjs` to verify the checked-in manifest, or add `--print` to emit a fresh report without modifying sources. The original source SHA-256 values are included below. The audit was executed on connector-retrieved GLB bytes in JavaScript; SHA-256 implementation was checked against the abc test vector. The Node CLI uses native crypto; CLI/CI and visual playback are not yet verified.

## Findings

```json
{
  "bodies": [
    {
      "body": "female",
      "sha256": "6d640b66b3d1adf39ef017622bbc1d2572e8d51c7c4ea6a8fdbf7652004ba099",
      "counts": {
        "meshes": 1,
        "materials": 1,
        "textures": 3,
        "images": 3,
        "skins": 1,
        "nodes": 67,
        "animations": 65,
        "accessors": 11908,
        "scenes": 1
      },
      "meshes": [
        {
          "vertices": 16012,
          "triangles": 17280,
          "min": [
            -0.48378786444664,
            5.960464477539063e-8,
            -0.10250547528266907
          ],
          "max": [
            0.4837877154350281,
            0.9790716171264648,
            0.10250560939311981
          ],
          "maxWeightError": 1e-7,
          "zeroWeights": 0,
          "additionalInfluences": []
        }
      ],
      "images": [
        {
          "mimeType": "image/jpeg",
          "bytes": 866480
        },
        {
          "mimeType": "image/jpeg",
          "bytes": 1377134
        },
        {
          "mimeType": "image/png",
          "bytes": 4658400
        }
      ],
      "joints": 65,
      "maxBindError": 0.0000065,
      "channelSets": 1,
      "totalKeys": 278569,
      "maxQuaternionError": 0.0000028,
      "maxNonRootTranslation": 9e-7,
      "nonPositiveScaleKeys": 0,
      "maxRootHorizontalSpan": 2e-7
    },
    {
      "body": "male",
      "sha256": "2e0a3f5ebac0e0a587856356247b687e8d1f5db53454c57d1d9e40a1a4667ce7",
      "counts": {
        "meshes": 1,
        "materials": 1,
        "textures": 3,
        "images": 3,
        "skins": 1,
        "nodes": 67,
        "animations": 70,
        "accessors": 11625,
        "scenes": 1
      },
      "meshes": [
        {
          "vertices": 22017,
          "triangles": 38866,
          "min": [
            -0.49029529094696045,
            8.731149137020111e-9,
            -0.09607695788145065
          ],
          "max": [
            0.49029526114463806,
            0.9365843534469604,
            0.09607696533203125
          ],
          "maxWeightError": 1e-7,
          "zeroWeights": 0,
          "additionalInfluences": []
        }
      ],
      "images": [
        {
          "mimeType": "image/jpeg",
          "bytes": 678342
        },
        {
          "mimeType": "image/jpeg",
          "bytes": 1475812
        },
        {
          "mimeType": "image/jpeg",
          "bytes": 1309974
        }
      ],
      "joints": 65,
      "maxBindError": 0.000003,
      "channelSets": 1,
      "totalKeys": 276322,
      "maxQuaternionError": 0.0000029,
      "maxNonRootTranslation": 4e-7,
      "nonPositiveScaleKeys": 0,
      "maxRootHorizontalSpan": 0.01980087216589209
    }
  ],
  "jointMap": {
    "matched": 65,
    "parentsMatch": true,
    "maxRotation": {
      "name": "mixamorig:RightHandIndex1",
      "femaleNode": 40,
      "maleNode": 40,
      "parentMatch": true,
      "restTranslationDistance": 0.0171,
      "restRotationDegrees": 165.9340973,
      "restScaleMaxDelta": 3e-7,
      "inverseBindMaxDelta": 1.5403484
    },
    "maxTranslation": {
      "name": "mixamorig:HeadTop_End",
      "femaleNode": 34,
      "maleNode": 34,
      "parentMatch": true,
      "restTranslationDistance": 0.0545182,
      "restRotationDegrees": 0.0000172,
      "restScaleMaxDelta": 1e-7,
      "inverseBindMaxDelta": 0.2412035
    },
    "differentRotations": 39,
    "differentTranslations": 53
  },
  "groups": 81,
  "both": 52,
  "onlyFemale": 12,
  "onlyMale": 17,
  "duplicates": []
}
```

Both rigs use a 65-joint Mixamo-named hierarchy. The numeric rest rotations, offsets and inverse bind transforms differ; direct copying of absolute TRS channels is unsafe. Identical names and hierarchy enable a deterministic mapping, not proof of motion compatibility. glTF uses right-handed Y-up meter convention; actual in-game orientation and scale need calibration. Hips bounds are local to the armature, not a foot-contact or world locomotion test. Weight sum errors and bind residuals are measurements, not a full Khronos validator result. Channel samples were read from embedded binary accessors, checked for finite data, legal joint TRS targets, strictly increasing key times, valid indices and supported interpolation. Nonpositive scale keys, quaternion deviations and non-root translation deviations are reported rather than silently corrected. Exact duplicate detection compares target-name sorted channel sample bytes, times and interpolation; different fingerprints do not rule out equivalent motion.

The candidate matrix groups normalized names (only terminal .NNN stripped); this is a name hypothesis, not approved semantic equivalence. Stable source IDs preserve every variant. No clip is accepted or rejected artistically, no cross-body availability is claimed, and no runtime whitelist or GLB is produced in this first audit milestone.

## Retarget and consolidation candidate (structurally checked, not visual acceptance)

The offline candidate builder retains each body's exact original geometry, skin and inverse binds. Native clips keep original tracks; cross-body clips conjugate the local rest-relative rotation delta through the shared global rest-axis basis. Non-root translation is locked to the destination rest offsets only because all source non-root deviations are below 0.0001; otherwise generation fails. Hips displacement is retained relative to each rest position, scaled by the destination/source rest hips-height ratio and transformed through the parent basis. Scale is transferred as a relative ratio; no IK, twist repair, root-motion removal or foot planting is claimed. Native and transferred versions retain every source ID; no semantic selection or whitelist exists yet.

Run `node tools/asset_generation/build_hq_hero_candidates.mjs --verify` for offline binary generation/reload and deterministic byte rerun, or pass an output directory **outside the repository** to emit both candidate GLBs. No generated GLB is committed or shipped. [Candidate evidence and per-body availability](../assets/tripo/hq-heroes.candidates.json) records structural reload results, exact key times, destination skin preservation and a sample-by-sample common rest-axis rotation-delta check. Actual JavaScript generation and reload of both GLBs, repeat byte comparisons, and mathematical identity/rest self-tests passed on the connector-retrieved sources. This is not Babylon playback, a full glTF validator, FK/skin deformation proof, nor visual curation. The native Node CLI remains unexecuted against repository inputs in this environment.

## Semantic candidate coverage

[Provisional catalog](../assets/tripo/hq-heroes.semantics.json) enumerates actual current shop gesture owners, combat phases/cues, gear and replay/loot projections. It assigns stable action IDs with source candidate IDs; truncated prompt labels are not treated as verified motion. 102 of 135 source clips have tentative action mappings; 33 remain explicitly unmapped and retained for review. The catalog records gaps, including exact sword/shield attack and Troll grab victim/escape reactions, without introducing new mechanics. All source dispositions remain UNREVIEWED. Final selection and repairs belong to #489.

## Representative CPU forward-kinematics / skinning probe

The independent [CPU skin probe](../tools/asset_generation/probe_hq_hero_skinning.mjs) samples actual LINEAR/STEP glTF animation tracks, performs hierarchical forward kinematics and applies the destination skin's inverse bind matrices and per-vertex weights. It checks every vertex in rest pose and seven locomotion/combat/interaction/death source clips (five times per clip on both target bodies, including native and cross-source versions). [Measured evidence](../assets/tripo/hq-heroes.skin-probe.json) records world-space AABBs and maximum displacement from rest. Both rest meshes reconstruct within 0.00005 units; 70 animated poses and 1331015 vertex/pose samples are finite. Run `node tools/asset_generation/probe_hq_hero_skinning.mjs` to reproduce. No renderer, visual judgment, foot contact approval or independent Babylon instance lifecycle has been tested. Finite vertices do not prove anatomically correct skin deformation.

## Next (#488 remains open)

Review provisional semantic hypotheses against actual motion. Verify independent skeletons and representative native/cross-source locomotion, combat and interaction playback in Babylon; inspect FK, hand twist and foot contact. The current algorithm is a candidate, not a guarantee of convincing motion; compare native alternatives, repair or replace failed motions. #489 owns the complete visual review and approved whitelist. Do not start gameplay integration or close #488 on structural checks alone.
