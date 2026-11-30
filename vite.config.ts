import { defineConfig } from "vite";

export default defineConfig({
  base: "/Dungeon-Shop-Master/",
  // Playwright imports browser-side probes on demand. Scan their dependency
  // graph before the first page loads, rather than discovering Babylon
  // modules halfway through a forge transaction or combat presentation.
  // Normal development and the Pages build retain the default optimizer.
  ...(process.env.VITE_E2E === "1" ? {
    optimizeDeps: {
      entries: ["index.html", "tests/scene.ts", "tests/browserShelfFixture.ts"],
      include: [
        "@babylonjs/core/Engines/engine",
        "@babylonjs/core/Engines/engineStore",
        "@babylonjs/core/Maths/math.vector",
        "@babylonjs/core/Culling/ray",
        "@babylonjs/core/Materials/standardMaterial",
      ],
    },
  } : {}),
});
