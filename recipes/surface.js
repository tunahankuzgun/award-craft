/*
 * surface.js: material detail for generated objects, without textures or UVs.
 *
 * Job in a design: it stops an object from looking like plastic. One colour and one
 * roughness over a whole mesh is the clearest sign of computer graphics. This adds
 * grain you can see in the highlights, uneven roughness, darkness in the creases,
 * light through thin parts, and short fur. All of it is computed in object space, so it
 * sticks to the surface when the object moves, and needs no download.
 *
 *   import { createSurface, createFur, SURFACES } from "./surface.js";
 *   const material = createSurface(THREE, { ...SURFACES.glaze, color: token, grain: 0.1 });
 *   const mesh = new THREE.Mesh(toGeometry(THREE, form), material);
 *   mesh.add(createFur(THREE, coarseGeometry, { length: 0.05 })); // optional; see the note on its geometry
 *
 * Reads these vertex attributes when the geometry has them (forms.js bakes them):
 *   color, ao, thickness, curvature, and fur (0 to 1, the length of the coat at that point).
 * Any other geometry works too (boxes, extrusions, lathes, tubes, loaded models); it only loses that part of the look.
 * One limit: vertex colours that are exactly black, on a geometry with no baked ao, read as missing. Use #010101.
 *
 * Adapt: SURFACES are starting points. Change them to the material the concept names,
 * and judge the result in the low-light cell of scripts/asset-sheet.mjs. Sizes are in object
 * units: grainSize 0.02 on an object 2 units tall is a hundredth of its height.
 *
 * Do not use it for: flat, unlit or brand-critical colour (use MeshBasicMaterial).
 *
 * Cost: grain is two or three noise lookups a pixel, less than one normal map plus one
 * roughness map in memory, a little more in time. Fur draws the mesh once per layer:
 * use 20 to 28 layers on a desktop, 10 to 14 on a phone, and none on small or distant objects.
 *
 * Reduced motion: nothing moves unless you drive material.userData.uniforms.uWind; keep it at 0.
 * Needs WebGL2 and three (passed in, so this file loads nothing).
 */

const NOISE = /* glsl */ `
float acHash(ivec3 p) {
  uvec3 u = uvec3(p) * uvec3(374761393u, 668265263u, 1274126177u);
  uint h = u.x ^ u.y ^ u.z;
  h = (h ^ (h >> 13)) * 1103515245u;
  return float((h ^ (h >> 16)) & 0xffffu) / 65535.0;
}
// Smooth noise in x (0 to 1), and its slope in yzw.
vec4 acNoise(vec3 p) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = acHash(i), b = acHash(i + ivec3(1,0,0)), c = acHash(i + ivec3(0,1,0)), d = acHash(i + ivec3(1,1,0));
  float e = acHash(i + ivec3(0,0,1)), g = acHash(i + ivec3(1,0,1)), h = acHash(i + ivec3(0,1,1)), k = acHash(i + ivec3(1,1,1));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g, k7 = -a + b + c - d + e - g - h + k;
  return vec4(a + k1*u.x + k2*u.y + k3*u.z + k4*u.x*u.y + k5*u.y*u.z + k6*u.z*u.x + k7*u.x*u.y*u.z,
    du * vec3(k1 + k4*u.y + k6*u.z + k7*u.y*u.z, k2 + k5*u.z + k4*u.x + k7*u.z*u.x, k3 + k6*u.x + k5*u.y + k7*u.x*u.y));
}
`;

/** Starting points, named by material. grain: bump strength; grainSize: object units; stretch: longer grain along an axis. */
export const SURFACES = {
  clay: { roughness: 0.82, grain: 0.5, grainSize: 0.03, unevenRoughness: 0.15, unevenColor: 0.07, cavity: 0.5 },
  glaze: { roughness: 0.28, grain: 0.12, grainSize: 0.12, unevenRoughness: 0.2, unevenColor: 0.1, cavity: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.15 },
  skin: { roughness: 0.55, grain: 0.22, grainSize: 0.02, unevenRoughness: 0.2, unevenColor: 0.06, cavity: 0.45, through: 0.35 },
  leaf: { roughness: 0.5, grain: 0.25, grainSize: 0.03, unevenRoughness: 0.25, unevenColor: 0.12, cavity: 0.4, through: 0.8 },
  felt: { roughness: 1, grain: 0.7, grainSize: 0.012, unevenRoughness: 0, unevenColor: 0.1, cavity: 0.55, sheen: 0.6 },
  stone: { roughness: 0.9, grain: 0.9, grainSize: 0.05, unevenRoughness: 0.2, unevenColor: 0.18, cavity: 0.6, edge: 0.25 },
  wood: { roughness: 0.62, grain: 0.45, grainSize: 0.012, stretch: [1, 14, 1], unevenRoughness: 0.25, unevenColor: 0.22, cavity: 0.4, edge: 0.15 },
  metal: { metalness: 1, roughness: 0.26, grain: 0.03, grainSize: 0.012, unevenRoughness: 0.1, unevenColor: 0.03, cavity: 0.5, edge: 0.2 },
  brushedMetal: { metalness: 1, roughness: 0.38, grain: 0.14, grainSize: 0.004, stretch: [40, 1, 1], unevenRoughness: 0.1, unevenColor: 0.02, cavity: 0.5 },
  plastic: { roughness: 0.42, grain: 0.1, grainSize: 0.006, unevenRoughness: 0.1, unevenColor: 0.015, cavity: 0.4 },
  rubber: { roughness: 0.92, grain: 0.25, grainSize: 0.008, unevenRoughness: 0.08, unevenColor: 0.03, cavity: 0.5 },
  paper: { roughness: 0.95, grain: 0.3, grainSize: 0.008, unevenRoughness: 0.05, unevenColor: 0.03, cavity: 0.4, through: 0.5 },
  leather: { roughness: 0.62, grain: 0.35, grainSize: 0.006, unevenRoughness: 0.12, unevenColor: 0.07, cavity: 0.5, edge: 0.2 },
  paintedMetal: { roughness: 0.42, grain: 0.04, grainSize: 0.012, unevenRoughness: 0.12, unevenColor: 0.01, cavity: 0.4, edge: 0.5, clearcoat: 0.3 },
};

/**
 *   color              any THREE.Color input; vertex colours multiply it when the geometry has them
 *   grain, grainSize, stretch [x, y, z]     bump
 *   unevenRoughness, unevenColor            slow variation, 0 to 1
 *   cavity             how dark creases get (needs ao), 0 to 1
 *   edge               lighter worn ridges (needs curvature), 0 to 1
 *   through            light from behind through thin parts (needs thickness), 0 to 1
 *   anything else      goes to MeshPhysicalMaterial (sheen, clearcoat, metalness, ...)
 */
export function createSurface(THREE, options = {}) {
  const { color = "#ffffff", vertexColors = true, grain = 0.3, grainSize = 0.03, stretch = [1, 1, 1], unevenRoughness = 0.2, unevenColor = 0.08,
    cavity = 0.45, edge = 0, through = 0, sheen = 0, ...rest } = options;
  const material = new THREE.MeshPhysicalMaterial({ color, vertexColors, ...rest });
  if (sheen) { material.sheen = sheen; material.sheenRoughness = 0.5; material.sheenColor = new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.4); }
  const uniforms = {
    uGrain: { value: new THREE.Vector4(grain, 1 / grainSize, unevenRoughness, unevenColor) },
    uStretch: { value: new THREE.Vector3(...stretch.map((s) => 1 / s)) },
    uForm: { value: new THREE.Vector3(cavity, edge, through) },
  };
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (s) => patch(s, uniforms);
  material.customProgramCacheKey = () => "ac-surface";
  return material;
}

// An attribute the geometry lacks reads as 0 in WebGL. forms.js never bakes ao and thickness both exactly 0
// on a closed form, so both at 0 means "not baked".
const VERTEX_HEAD = /* glsl */ `
attribute float ao; attribute float thickness; attribute float curvature;
varying vec3 vAcPos; varying vec3 vAcNor; varying vec3 vAcForm;
`;

function patch(s, uniforms) {
  Object.assign(s.uniforms, uniforms);
  s.vertexShader = s.vertexShader
    .replace("#include <common>", `#include <common>\n${VERTEX_HEAD}`)
    .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n vAcNor = objectNormal;")
    .replace("#include <begin_vertex>", `#include <begin_vertex>
      vAcPos = position;
      vAcForm = ao + thickness == 0.0 ? vec3(1.0, 1.0, 0.0) : vec3(ao, thickness, curvature);`)
    // A missing colour attribute also reads as 0, which would paint the whole object black.
    .replace("#include <color_vertex>", `#include <color_vertex>
      #ifdef USE_COLOR
        if (ao + thickness == 0.0 && color.r + color.g + color.b == 0.0) {
          vColor.rgb = vec3(1.0);
          #ifdef USE_INSTANCING_COLOR
            vColor.rgb *= instanceColor.rgb;
          #endif
        }
      #endif`);
  s.fragmentShader = s.fragmentShader
    .replace("#include <common>", `#include <common>
      uniform mat3 normalMatrix; uniform vec4 uGrain; uniform vec3 uStretch; uniform vec3 uForm;
      varying vec3 vAcPos; varying vec3 vAcNor; varying vec3 vAcForm;
      vec3 acSlope; float acFine; float acSlow; float acShut;
      ${NOISE}`)
    .replace("#include <color_fragment>", `#include <color_fragment>
      {
        vec3 q = vAcPos * uGrain.y * uStretch;
        // Grain finer than a pixel is faded out, or it would shimmer.
        float px = length(fwidth(q));
        vec4 a = acNoise(q), b = acNoise(q * 2.3 + 11.0);
        float ka = 1.0 - smoothstep(0.4, 1.0, px), kb = 1.0 - smoothstep(0.4, 1.0, px * 2.3);
        acFine = 0.65 * (a.x - 0.5) * ka + 0.35 * (b.x - 0.5) * kb;
        acSlope = (0.65 * a.yzw * ka + 0.35 * b.yzw * kb) * uStretch;
        acSlow = acNoise(vAcPos * uGrain.y * uStretch * 0.13 + 5.0).x - 0.5;
        acShut = 1.0 - vAcForm.x;
        // Shadows in a crease keep some of the colour: they get deeper and more saturated, not grey.
        vec3 base = diffuseColor.rgb;
        base *= 1.0 + uGrain.w * 2.0 * (acSlow + acFine * 0.8);
        base = mix(base, base * base * 0.6, clamp(acShut * uForm.x * 1.3, 0.0, 1.0));
        base = mix(base, mix(base, vec3(1.0), 0.35), clamp(vAcForm.z * 1.5 * (1.0 + 2.0 * acFine), 0.0, 1.0) * uForm.y); // wear only where a ridge is
        diffuseColor.rgb = max(base, 0.0);
      }`)
    .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + uGrain.z * (acSlow * 1.4 + acFine) + acShut * 0.15, 0.06, 1.0);`)
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      {
        vec3 n = normalize(vAcNor);
        vec3 slope = acSlope - n * dot(acSlope, n);
        vec3 bent = normalize(n - slope * uGrain.x * 0.35);
        vec3 turn = normalize(normalMatrix * bent) - normalize(normalMatrix * n);
        normal = normalize(normal + turn * (gl_FrontFacing ? 1.0 : -1.0));
      }`)
    .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float acBack = pow(saturate(dot(-normal, directionalLights[0].direction) * 0.6 + 0.4), 2.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * sqrt(diffuseColor.rgb) * directionalLights[0].color * acBack * (1.0 - vAcForm.y * 0.85) * uForm.z * 0.5;
      #endif`)
    .replace("#include <aomap_fragment>", `#include <aomap_fragment>
      {
        float open = mix(1.0, vAcForm.x, 0.9);
        reflectedLight.indirectDiffuse *= open;
        reflectedLight.indirectSpecular *= open * open;
        reflectedLight.directDiffuse *= mix(1.0, vAcForm.x, 0.35);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= open * open;
        #endif
      }`);
}

/**
 * Short fur, plush, moss or grass on any closed mesh, drawn as layers of cut strands.
 *   geometry  a coarser build of the same field (detail 50 to 60). It is drawn once per layer, and the coat hides the facets
 *   length    of the coat, in object units; about 1/40 of the object for a short coat, 1/15 for a shaggy one
 *   density   strands per object unit. The default puts six strand widths in one length; lower reads as scales or quills
 *   comb      [x, y, z], where the tips lean, in object space (gravity and growth direction together)
 *   layers    20 to 28 on a desktop, 10 to 14 on a phone
 *   root      how dark the coat is at the skin, 0 to 1
 * The colour is the vertex colour, so markings carry into the coat. Put a "fur" attribute on the
 * geometry (0 bare, 1 full) for the nose, pads and round the eyes, and lengthen the ruff with it.
 */
export function createFur(THREE, geometry, { length = 0.05, density = 6.5 / length, comb = [0, -0.6, 0], layers = 24, root = 0.45, color = "#ffffff", clump = 0.5, roughness = 0.85 } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  for (const [k, a] of Object.entries(geometry.attributes)) g.setAttribute(k, a);
  g.setIndex(geometry.index);
  g.instanceCount = layers;
  g.boundingSphere = geometry.boundingSphere?.clone() ?? null;
  if (g.boundingSphere) g.boundingSphere.radius += length * 2;
  if (!geometry.attributes.fur) {
    const full = new Float32Array(geometry.attributes.position.count).fill(1);
    g.setAttribute("fur", new THREE.BufferAttribute(full, 1));
  }
  const material = new THREE.MeshStandardMaterial({ color, roughness, vertexColors: !!geometry.attributes.color, alphaToCoverage: true,
    // Coverage writes alpha below 1. Keep the larger alpha, or the page shows through the coat on a transparent canvas.
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const uniforms = {
    uFur: { value: new THREE.Vector4(length, density, layers, root) },
    uComb: { value: new THREE.Vector3(...comb) },
    uClump: { value: clump },
    uWind: { value: new THREE.Vector3() },
  };
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        attribute float ao; attribute float fur;
        uniform vec4 uFur; uniform vec3 uComb; uniform vec3 uWind; uniform float uClump;
        varying vec3 vAcPos; varying vec3 vAcNor; varying vec3 vCoat;
        ${NOISE}`)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n vAcNor = objectNormal;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float acH = (float(gl_InstanceID) + 1.0) / uFur.z;
        vec3 lean = uComb + uWind;
        lean += (vec3(acNoise(position * uFur.y * 0.09).x, acNoise(position * uFur.y * 0.09 + 31.0).x, acNoise(position * uFur.y * 0.09 + 67.0).x) - 0.5) * 1.6 * uClump;
        lean -= objectNormal * min(dot(lean, objectNormal), 0.0) * 0.8;   // never comb into the skin
        vec3 grow = normalize(objectNormal + lean * acH * 0.9);
        transformed += grow * acH * uFur.x * fur;
        vAcPos = position;
        vCoat = vec3(acH, fur, ao == 0.0 ? 1.0 : ao);`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec4 uFur; uniform float uClump;
        varying vec3 vAcPos; varying vec3 vAcNor; varying vec3 vCoat;
        ${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        {
          if (vCoat.y < 0.12) discard;
          // Turned off the axes, so the rows of strands never line up with the object.
          const mat3 turn = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);
          vec3 q = turn * vAcPos * uFur.y, n = turn * normalize(vAcNor);
          ivec3 cell = ivec3(floor(q));
          float r1 = acHash(cell), r2 = acHash(cell + 91), r3 = acHash(cell + 173);
          vec3 d = fract(q) - 0.5 - (vec3(r1, r2, r3) - 0.5) * 0.6;
          d -= n * dot(d, n);
          float tall = mix(1.0, 0.35 + acNoise(q * 0.13).x * 0.9, uClump) * mix(0.55, 1.0, r2);
          float left = 1.0 - vCoat.x / tall;
          float width = 0.46 * sqrt(max(left, 0.0));
          float dist = length(d), soft = max(fwidth(dist), 0.02);
          float cover = 1.0 - smoothstep(width - soft, width + soft, dist);
          if (left <= 0.0 || cover < 0.12) discard;
          diffuseColor.a = cover;
          float lit = mix(1.0, mix(1.0 - uFur.w, 1.12, pow(vCoat.x, 0.8)), smoothstep(0.1, 0.7, vCoat.y));
          diffuseColor.rgb *= lit * mix(0.86, 1.14, r1) * mix(1.0, vCoat.z, 0.6);
        }`)
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix(0.55, 1.0, vCoat.x) * mix(1.0, vCoat.z, 0.8);`);
  };
  material.customProgramCacheKey = () => "ac-fur";
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  mesh.name = "fur";
  return mesh;
}
