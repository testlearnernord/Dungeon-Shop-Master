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

## Next: retarget and consolidate (#488 remains open)

Use the joint mapping and each body's own inverse binds, preserve each destination mesh/skin. Evaluate rest-relative rotation deltas in a common rest-axis basis, especially asymmetric right wrist/forearm/fingers; preserve target bone lengths, handle hips displacement separately with calibrated scale, measure animated scale/translation rather than blindly copying. Validate FK and skin deformation, compare against native same-action variants, and check exported GLB reload with independent skeletons. Flag invalid/unresolved motion; do not treat mathematical sample validity as visual acceptance. Generate opt-in candidates outside public/ and stable semantic IDs after inspecting real gameplay callers; #489 owns visual curation. No gameplay or build pipeline changes in this audit milestone.
