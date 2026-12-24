import * as THREE from "three";

// What the sleeper wears, shared by both rooms: a dark sweatshirt, black joggers and white sneakers.
// The model's own clothes are a long coat, trousers and boots; only their colours and the coat's cut change here.
export const OUTFIT = {
  sweatshirt: "#1f2a3d", // dark navy
  rib: "#18202f", // the ribbed hem, a shade darker
  joggers: "#1c1e23", // near black
  sneakers: "#e6e1d6", // off-white
};

const PLAIN = { map: null, normalMap: null, roughnessMap: null, metalnessMap: null, metalness: 0 };

/** Re-dress one of the model's clothing meshes. Returns true if the mesh was clothing. */
export function dress(mesh) {
  const m = mesh.material;
  if (m.name === "Wolf3D_Outfit_Bottom") { Object.assign(m, PLAIN, { roughness: 0.95 }); m.color.set(OUTFIT.joggers); m.needsUpdate = true; return true; }
  if (m.name === "Wolf3D_Outfit_Footwear") { Object.assign(m, PLAIN, { roughness: 0.6 }); m.color.set(OUTFIT.sneakers); m.needsUpdate = true; return true; }
  if (m.name !== "Wolf3D_Outfit_Top") return false;
  Object.assign(m, PLAIN, { roughness: 1 });
  m.color.set(OUTFIT.sweatshirt);
  const rib = new THREE.Color(OUTFIT.rib);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.ribColor = { value: rib };
    // The coat becomes a sweatshirt: tails gathered in at the waist, lapels and bow tie flattened.
    // Positions are in the model's standing pose, in metres.
    shader.vertexShader = "varying vec3 vCloth;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      if (position.y < 0.97) transformed.y = 0.97 + (position.y - 0.97) * 0.05;
      if (position.y > 1.0 && position.y < 1.6 && abs(position.x) < 0.17) transformed.z = min(transformed.z, position.y > 1.4 ? 0.055 : 0.125);
      vCloth = position;`);
    // A ribbed band at the hem: darker, with fine vertical ribs.
    shader.fragmentShader = "uniform vec3 ribColor;\nvarying vec3 vCloth;\n" + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float band = 1.0 - smoothstep(1.03, 1.045, vCloth.y);
      float ribs = 0.85 + 0.15 * step(0.5, fract((vCloth.x + vCloth.z) * 120.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, ribColor * ribs, band);`);
  };
  m.customProgramCacheKey = () => "sweatshirt";
  m.needsUpdate = true;
  return true;
}
