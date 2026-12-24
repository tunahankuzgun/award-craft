/*
 * studio.js: one light story for a generated object: key, soft fill, rim, and a room to reflect.
 *
 * Job in a design: most generated 3D looks flat because it is lit from everywhere at
 * once. Here one direction decides everything: the key light, the cast shadow, and the
 * bright window in the reflections all come from it. The fill is a share of the key.
 *
 *   import { createStudio } from "./studio.js";
 *   const studio = createStudio(THREE, renderer, scene, {
 *     key: [-0.6, 0.8, 0.5], radius: 1.4, ground: 0,
 *     warm: "#ffe9cf", cool: "#b9cbe6", room: "#8d8a86" });   // take these from the palette
 *   studio.contact();                // once the object is in the scene, and again after it moves
 *   studio.setKey([0.6, 0.5, 0.6]);  // moves the light, its shadow and its reflection together
 *
 * Adapt: warm and cool from the concept's light (a kiln, a north window, a harbour at dusk),
 * key from the page (the side the layout leaves open), contrast from the mood. Do not keep
 * the defaults: they are a neutral photo studio, which is right only for the asset sheet.
 *
 * Cost: one shadow map, drawn when something calls studio.refresh(), and one small environment.
 * Reduced motion: nothing moves by itself.
 * Needs three (passed in). See references/3d-look.md for tone mapping, which stays with the renderer.
 */

export function createStudio(THREE, renderer, scene, {
  key = [-0.6, 0.85, 0.55], // toward the light
  center = [0, 0.5, 0], radius = 1.5, // what the shadow must cover
  strength = 3, // key
  fill = 0.45, // environment, as a share
  bounce = 0.55, // light back up from the ground: it keeps the shadow side from going black
  rim = 1.4,
  warm = "#fff1de", cool = "#c3d2ea", room = "#77746f",
  ground = null, // height of the floor, or null for none
  shadow = 0.34, // darkness of the cast shadow on the floor
  shadowColor = "#1c1512",
  mapSize = 1024,
} = {}) {
  const group = new THREE.Group();
  const c = new THREE.Vector3(...center);
  const sun = new THREE.DirectionalLight(warm, strength);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(mapSize);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = radius * 0.004; // more than this lifts the shadow off the feet
  Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.1, far: radius * 8 });
  const back = new THREE.DirectionalLight(cool, rim);
  sun.target.position.copy(c);
  back.target.position.copy(c);
  const sky = new THREE.HemisphereLight(cool, new THREE.Color(room).lerp(new THREE.Color(warm), 0.45), bounce);
  group.add(sun, sun.target, back, back.target, sky);

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;

  let floor = null;
  if (ground !== null) {
    floor = new THREE.Mesh(new THREE.PlaneGeometry(radius * 12, radius * 12), new THREE.ShadowMaterial({ color: shadowColor, opacity: shadow }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = ground;
    floor.receiveShadow = true;
    group.add(floor);
  }

  // Contact: the object seen from under the floor, darker the closer it is, blurred and laid on the ground.
  let touch = null;
  function drawContact() {
    if (!floor) return;
    const N = 256, H = radius * 0.22;
    if (!touch) {
      const quad = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader });
      const cam = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0, H);
      const near = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: "varying float d; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); d = gl_Position.z * 0.5 + 0.5; }", fragmentShader: "varying float d; void main(){ float k = 1.0 - clamp(d, 0.0, 1.0); gl_FragColor = vec4(k * k * k); }" });
      const blur = quad("varying vec2 vUv; uniform sampler2D t; uniform vec2 s; void main(){ float a = 0.0, w = 0.0; for (int i = -6; i <= 6; i++) { float g = exp(-float(i * i) / 14.0); a += texture2D(t, vUv + s * float(i)).a * g; w += g; } gl_FragColor = vec4(a / w); }", { t: { value: null }, s: { value: new THREE.Vector2() } });
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
        uniforms: { t: { value: null }, m: { value: new THREE.Matrix4() }, c: { value: new THREE.Color(shadowColor) }, k: { value: Math.min(1, shadow * 1.7) } },
        vertexShader: "varying vec2 q; uniform mat4 m; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec4 p = m * w; q = p.xy * 0.5 + 0.5; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: "varying vec2 q; uniform sampler2D t; uniform vec3 c; uniform float k; void main(){ gl_FragColor = vec4(c, texture2D(t, q).a * k); }" }));
      sheet.renderOrder = 1;
      floor.add(sheet);
      touch = { cam, near, blur, sheet, a: new THREE.WebGLRenderTarget(N, N), b: new THREE.WebGLRenderTarget(N, N), page: new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur) };
      touch.page.frustumCulled = false;
    }
    const { cam, near, blur, sheet, a, b, page } = touch;
    cam.position.set(c.x, ground - H * 0.04, c.z); cam.up.set(0, 0, 1); cam.lookAt(c.x, ground + 1, c.z); cam.updateMatrixWorld();
    sheet.position.set(c.x, -c.z, radius * 0.0015); // the floor lies on its back: its y is the world's -z
    sheet.material.uniforms.m.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const was = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), over: scene.overrideMaterial, bg: scene.background, on: floor.visible };
    floor.visible = false; scene.background = null; scene.overrideMaterial = near; renderer.setClearColor(0, 0);
    renderer.setRenderTarget(a); renderer.clear(); renderer.render(scene, cam);
    for (const step of [1, 2.2]) for (const [from, to, x, y] of [[a, b, step / N, 0], [b, a, 0, step / N]]) { blur.uniforms.t.value = from.texture; blur.uniforms.s.value.set(x, y); renderer.setRenderTarget(to); renderer.clear(); renderer.render(page, cam); }
    sheet.material.uniforms.t.value = a.texture;
    floor.visible = was.on; scene.background = was.bg; scene.overrideMaterial = was.over; renderer.setClearColor(was.color, was.alpha); renderer.setRenderTarget(was.target);
  }

  // The room: a dim shell, a large window on the key side, a strip behind, and a pale floor bounce.
  function roomTexture(dir) {
    const s = new THREE.Scene();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { a: { value: new THREE.Color(room) }, b: { value: new THREE.Color(cool) } },
      vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec3 d; uniform vec3 a; uniform vec3 b; void main(){ float t = smoothstep(-0.6, 0.9, d.y); gl_FragColor = vec4(mix(a * 0.6, mix(a, b, 0.5) * 0.9, t), 1.0); }",
    }));
    s.add(shell);
    const panel = (at, w, h, color, power) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.copy(at);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    // Two panes with a bar between them: a highlight with a shape reads as a window, not as a lamp.
    const side = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
    for (const k of [-1, 1]) panel(dir.clone().multiplyScalar(10).addScaledVector(side, k * 2.9), 5.2, 8.5, warm, 7);
    const behind = new THREE.Vector3(-dir.x, 0.25, -Math.abs(dir.z) - 0.4).normalize();
    panel(behind.multiplyScalar(11), 2.2, 11, cool, 5);
    // A wide, dim card across from the key, so metal that faces the viewer has something to reflect.
    panel(new THREE.Vector3(-dir.x, 0.25, dir.z).normalize().multiplyScalar(12), 13, 10, room, 2.2);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const target = pmrem.fromScene(s, 0.02);
    pmrem.dispose();
    s.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); });
    return target;
  }

  let env = null;
  const api = {
    group, sun, back, sky, floor,
    /** Darken the floor where the object touches it. Needs ground. */
    contact: drawContact,
    /** Point the key somewhere else. Light, shadow, rim and reflections follow. */
    setKey(v) {
      const dir = new THREE.Vector3(...v).normalize();
      sun.position.copy(c).addScaledVector(dir, radius * 4);
      back.position.copy(c).add(new THREE.Vector3(-dir.x * 3, 1.6, -Math.abs(dir.z) * 3 - 1.5).normalize().multiplyScalar(radius * 4));
      env?.dispose();
      env = roomTexture(dir);
      scene.environment = env.texture;
      scene.environmentIntensity = fill;
      api.refresh();
    },
    /** Call after anything that casts a shadow has moved. */
    refresh() { renderer.shadowMap.needsUpdate = true; },
    dispose() {
      env?.dispose();
      if (touch) for (const t of [touch.a, touch.b, touch.near, touch.blur, touch.page.geometry, touch.sheet.geometry, touch.sheet.material]) t.dispose();
      floor?.geometry.dispose();
      floor?.material.dispose();
      sun.shadow.map?.dispose();
      if (scene.environment === env?.texture) scene.environment = null;
      group.removeFromParent();
    },
  };
  api.setKey(key);
  scene.add(group);
  return api;
}
