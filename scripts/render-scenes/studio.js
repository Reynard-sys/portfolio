// Offline "photo studio": averages many frames, each with the sun and one
// random patch of sky moved slightly, so shadows, ambient occlusion and edges
// come out soft without a path tracer.
import * as THREE from "three";
import { JOBS } from "./scenes.js";

const QUAD_VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const canvas = document.createElement("canvas");
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setPixelRatio(1);

const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
const quadScene = new THREE.Scene().add(quad);
quad.frustumCulled = false;

let s = 1;
const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);

function sunRig(radius, size) {
  const l = new THREE.DirectionalLight();
  l.castShadow = true;
  l.shadow.mapSize.set(size, size);
  const c = l.shadow.camera;
  c.left = c.bottom = -radius;
  c.right = c.top = radius;
  c.near = 1;
  c.far = 200;
  l.shadow.bias = -0.0004;
  l.shadow.normalBias = 0.018;
  l.shadow.radius = 1.5;
  return l;
}

window.jobNames = Object.keys(JOBS);
window.renderJob = async (name, draft) => {
  s = 7;
  const job = JOBS[name]();
  const k = draft ? 0.5 : 1;
  const w = Math.round(job.width * k);
  const h = Math.round(job.height * k);
  const frames = draft ? 40 : job.frames ?? 200;
  renderer.setSize(w, h, false);
  const { scene, camera, look } = job;

  const pmrem = new THREE.PMREMGenerator(renderer);
  if (job.skyScene) scene.environment = pmrem.fromScene(job.skyScene, 0, 0.1, 2000).texture;
  scene.environmentIntensity = look.env ?? 0.3;

  const size = draft ? 2048 : 4096;
  const sun = sunRig(look.radius, size);
  const sky = sunRig(look.radius, size);
  const focus = new THREE.Vector3(...look.focus);
  sun.target.position.copy(focus);
  sky.target.position.copy(focus);
  scene.add(sun, sky, sun.target, sky.target);
  scene.add(new THREE.HemisphereLight(look.skyColor, look.bounce, look.fill ?? 0.25));
  sun.color.set(look.sunColor);

  const opts = { type: THREE.FloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const frame = new THREE.WebGLRenderTarget(w, h, { ...opts, type: THREE.HalfFloatType, samples: 0 });
  const sum = new THREE.WebGLRenderTarget(w, h, { ...opts, depthBuffer: false });
  const add = new THREE.ShaderMaterial({
    uniforms: { t: { value: frame.texture } },
    vertexShader: QUAD_VS,
    // Clamp fireflies so single glints do not leave dots
    fragmentShader: "uniform sampler2D t; varying vec2 vUv; void main(){ vec4 c = texture2D(t, vUv); gl_FragColor = vec4(min(c.rgb, vec3(9.0)), c.a); }",
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    depthTest: false, depthWrite: false, transparent: true,
  });
  renderer.autoClear = true;
  renderer.setClearColor(0, job.transparent ? 0 : 1);
  renderer.setRenderTarget(sum);
  renderer.setClearColor(0, 0);
  renderer.clear();
  const base = camera.projectionMatrix.clone();
  const dir = new THREE.Vector3(...look.sun).normalize();
  const tint = new THREE.Color();

  for (let i = 0; i < frames; i++) {
    const j = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(look.sunSize ?? 0.05);
    sun.position.copy(dir).add(j).normalize().multiplyScalar(80).add(focus);
    sun.intensity = look.sunPower;
    // Cosine-weighted direction on the sky
    const q = Math.sqrt(rand());
    const a = rand() * Math.PI * 2;
    sky.position.set(Math.cos(a) * q, Math.sqrt(1 - q * q) + 0.05, Math.sin(a) * q).multiplyScalar(80).add(focus);
    sky.color.copy(tint.set(look.skyColor)).lerp(new THREE.Color(look.horizon ?? look.skyColor), q * q);
    sky.intensity = look.skyPower;
    camera.projectionMatrix.copy(base);
    camera.projectionMatrix.elements[8] += ((rand() + rand() - 1) * 2) / w;
    camera.projectionMatrix.elements[9] += ((rand() + rand() - 1) * 2) / h;
    if (camera.isOrthographicCamera) { camera.projectionMatrix.copy(base); camera.projectionMatrix.elements[12] += ((rand() + rand() - 1) * 2) / w; camera.projectionMatrix.elements[13] += ((rand() + rand() - 1) * 2) / h; }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.setRenderTarget(frame);
    renderer.setClearColor(0, job.transparent ? 0 : 1);
    renderer.autoClear = true;
    renderer.render(scene, camera);
    quad.material = add;
    renderer.setRenderTarget(sum);
    renderer.autoClear = false;
    renderer.render(quadScene, quadCam);
    if (i % 12 === 11) { renderer.getContext().finish(); await new Promise((r) => setTimeout(r)); }
  }

  quad.material = new THREE.ShaderMaterial({
    uniforms: {
      t: { value: sum.texture }, n: { value: 1 / frames }, exposure: { value: look.exposure ?? 1 }, sat: { value: look.saturation ?? 1.08 },
      rays: { value: look.rays ?? 0 }, raysAt: { value: new THREE.Vector2(...(look.raysAt ?? [0.5, 1])) }, raysColor: { value: new THREE.Color(look.sunColor) },
      glow: { value: look.glow ?? 0.12 }, px: { value: new THREE.Vector2(1 / w, 1 / h) },
    },
    vertexShader: QUAD_VS,
    fragmentShader: `
      uniform sampler2D t; uniform float n, exposure, sat, rays, glow; uniform vec2 raysAt, px; uniform vec3 raysColor; varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){
        vec4 c = texture2D(t, vUv) * n;
        vec3 col = c.a > 0.0 ? c.rgb / c.a : vec3(0.0);
        vec3 b = vec3(0.0); float bw = 0.0;
        for (int i = 0; i < 300; i++) { float r = sqrt(float(i) + .5) * 4.2; float a = float(i) * 2.39996; float wt = exp(-r * .045);
          b += clamp(texture2D(t, vUv + vec2(cos(a), sin(a)) * r * px).rgb * n - .85, 0.0, 1.6) * wt; bw += wt; }
        col += b / bw * glow * 6.0;
        if (rays > 0.0) { float acc = 0.0; vec2 d = (raysAt - vUv); for (int i = 0; i < 120; i++) { float q = float(i) / 120.0; vec3 s = texture2D(t, vUv + d * q).rgb * n; acc += smoothstep(.9, 2.2, dot(s, vec3(.33))) * (1.0 - q); } col += raysColor * acc / 60.0 * rays; }
        col *= exposure;
        col = mix(vec3(dot(col, vec3(.2126,.7152,.0722))), col, sat);
        col = aces(max(col, 0.0));
        col = mix(col * 12.92, 1.055 * pow(max(col, vec3(1e-5)), vec3(1./2.4)) - .055, step(.0031308, col));
        gl_FragColor = vec4(col * c.a, c.a);
      }`,
    depthTest: false, blending: THREE.NoBlending,
  });
  renderer.setRenderTarget(null);
  renderer.setClearColor(0, 0);
  renderer.clear();
  renderer.render(quadScene, quadCam);
  const url = canvas.toDataURL("image/png");
  scene.traverse((o) => { o.geometry?.dispose(); });
  frame.dispose(); sum.dispose(); sun.shadow.map?.dispose(); sky.shadow.map?.dispose(); pmrem.dispose();
  return url.slice(url.indexOf(",") + 1);
};
const gl = renderer.getContext();
const dbg = gl.getExtension("WEBGL_debug_renderer_info");
console.log("GPU:", dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "unknown");
