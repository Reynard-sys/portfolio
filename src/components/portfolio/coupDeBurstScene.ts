import * as THREE from "three";
import { createAtmosphereState, createOcean, createSkyDome } from "@/lib/render3d/atmosphere";
import { createCinematicPipeline } from "@/lib/render3d/pipeline";
import { createCloudPuffGeometry } from "@/lib/render3d/shapes";
import { createReynardFoxShip } from "@/lib/render3d/reynardShip";
import { ResourceTracker, supportsWebGL } from "./nakama-mockups/goingMerry3DKit";

const { smoothstep, lerp, clamp } = THREE.MathUtils;
const { sin, cos, PI } = Math;

// The last layer is in lens space. At full depth even the corners of an
// ultrawide screen are opaque. The two noise fields keep streaming past
// independently of the ship clock while the destination is being built.
const mistFragment = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D clouds;
  uniform float depth, time, aspect, night, foam;
  void main() {
    vec2 p = (vUv - vec2(.5,.48)) * vec2(aspect,1.);
    vec4 a = texture2D(clouds, p*.48 + vec2(.04,.23)*time);
    vec4 b = texture2D(clouds, p*.81 + vec2(-.08,.37)*time + .4);
    float billow = .55*a.r + .25*a.g + .2*b.g;
    float light = smoothstep(.26,.76,billow+.15*(vUv.y-.5));
    vec3 shade = mix(vec3(.48,.73,1.),vec3(.064,.026,.16),night);
    vec3 sun = mix(vec3(1.45,1.52,1.6),vec3(.57,.38,.82),night);
    vec3 col = mix(shade,sun,light);
    float r = length(vUv-.5);
    float edge = depth*1.5 + .68*(r-.5) + .62*(billow-.5);
    float alpha = smoothstep(.5,.83,edge);
    if (foam > 0.) {
      float crest = foam*1.7 - vUv.y + .46*abs(vUv.x-.5) + .65*(b.g-.5) + .2*(a.b-.5);
      alpha = smoothstep(.37,.62,crest);
      col = mix(mix(vec3(.06,.55,.89),vec3(.1,.14,.46),night),sun,
        .45 + .55*smoothstep(.28,.75,a.a*b.r + 1.-crest));
    }
    gl_FragColor = vec4(col,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function glowMap(tracker: ResourceTracker) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "white");
  glow.addColorStop(0.18, "rgba(255,255,255,.92)");
  glow.addColorStop(0.46, "rgba(255,255,255,.3)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  return tracker.trackTex(new THREE.CanvasTexture(canvas));
}

function makeBurst(tracker: ResourceTracker, hull: THREE.Group, world: THREE.Group) {
  // Stern burst nozzle positioned at the back of Captain Reynard's Fox Ship, after rotating the bow onto -Z.
  const nozzle = new THREE.Group();
  nozzle.position.set(0, 1.55, 5.25);
  hull.add(nozzle);
  const map = glowMap(tracker);
  const flare = new THREE.Sprite(tracker.trackMat(new THREE.SpriteMaterial({
    map, blending: THREE.AdditiveBlending, depthWrite: false,
  })));
  const light = new THREE.PointLight(0xffffff, 0, 10);
  // Keep the light in the shader even at rest, so ignition needs no compile.
  light.position.copy(nozzle.position);
  light.position.z += 1.25;
  hull.add(light);
  nozzle.add(flare);

  const ring = tracker.trackGeo(new THREE.TorusGeometry(1, 0.025, 6, 80));
  const hoops = Array.from({ length: 3 }, () => {
    const mesh = new THREE.Mesh(ring, tracker.trackMat(new THREE.MeshBasicMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })));
    nozzle.add(mesh);
    return mesh;
  });
  const rays = new THREE.LineSegments(
    tracker.trackGeo(new THREE.BufferGeometry().setAttribute("position",
      new THREE.BufferAttribute(new Float32Array(48 * 6), 3))),
    tracker.trackMat(new THREE.LineBasicMaterial({ transparent: true, depthWrite: false })),
  );
  rays.frustumCulled = false;
  nozzle.add(rays);

  // A common ballistic crown for launch and impact, drawn as beads and mist.
  const count = 520;
  const velocity = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = i * 2.4;
    const speed = 6 + 18 * Math.random();
    velocity[i * 3] = speed * cos(a);
    velocity[i * 3 + 1] = (7 + 24 * Math.random()) * (.8 + .2 * sin(a * 9));
    velocity[i * 3 + 2] = speed * sin(a);
  }
  const drops = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const spray = tracker.trackGeo(new THREE.BufferGeometry().setAttribute("position", drops));
  const beads = new THREE.Points(spray, tracker.trackMat(new THREE.PointsMaterial({
    map, size: .26, transparent: true, depthWrite: false,
  })));
  const steam = new THREE.Points(spray, tracker.trackMat(new THREE.PointsMaterial({
    map, size: 1.45, transparent: true, depthWrite: false,
  })));
  beads.frustumCulled = steam.frustumCulled = false;
  world.add(beads, steam);

  return (t: number, land: number, dark: boolean) => {
    const charge = smoothstep(t, 0, .35);
    const blast = clamp((t - .35) / .36, 0, 1);
    const power = charge * (1 - blast) ** 2;
    nozzle.visible = power > 0;
    light.intensity = power * (14 + 80 * smoothstep(t, .34, .39));
    if (nozzle.visible) {
      light.color.setHex(dark ? 0xffa321 : 0x83edff);
      flare.material.color.copy(light.color).multiplyScalar(3);
      flare.material.opacity = power;
      flare.scale.setScalar(4 * charge + 23 * Math.sqrt(blast));
      for (let i = 0; i < hoops.length; i++) {
        const hoop = hoops[i];
        const wave = Math.max(0, blast - .11 * i);
        hoop.position.z = wave * 12 + .1;
        hoop.scale.setScalar(.54 + (1 - charge) * (1 + i) + wave * 9);
        hoop.material.color.copy(light.color).multiplyScalar(3);
        hoop.material.opacity = power;
      }
      rays.material.color.copy(light.color).multiplyScalar(3);
      rays.material.opacity = Math.min(1, power * 2);
      const pos = rays.geometry.attributes.position;
      for (let i = 0; i < 48; i++) {
        const a = i * 2.4 + t * 1.4;
        const fraction = (i * .618 + 1 - charge) % 1;
        const r = .5 + fraction * (3 - 2.8 * charge) + blast * 8;
        const end = r + (.25 + fraction) * (1 + blast * 6);
        pos.setXYZ(i * 2, cos(a) * r, sin(a) * r, .1);
        pos.setXYZ(i * 2 + 1, cos(a) * end, sin(a) * end, .5 + blast * 8);
      }
      pos.needsUpdate = true;
    }
    const age = land > 0 ? (land - .54) * .72 : t - .35;
    beads.visible = steam.visible = age > 0 && age < .5;
    if (!beads.visible) return;
    beads.material.opacity = 1 - smoothstep(age, .21, .5);
    steam.material.opacity = beads.material.opacity * .23;
    steam.material.color.setHex(dark ? 0xc6b6ff : 0xd5faff);
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const radius = age + .105;
      drops.setXYZ(i, velocity[j] * radius, age * (velocity[j + 1] - age * 48),
        velocity[j + 2] * radius + (land > 0 ? -1 : 4));
    }
    drops.needsUpdate = true;
  };
}

export interface BurstScene {
  ready: boolean;
  draw: (t: number, elapsed: number, land: number, dark: boolean, dt: number) => void;
  dispose: () => void;
}

export function mountBurst(host: HTMLElement, isDark: () => boolean, onLost: () => void): BurstScene | null {
  if (!supportsWebGL()) return null;
  const renderer = new THREE.WebGLRenderer({ powerPreference: "high-performance" });
  const canvas = renderer.domElement;
  const tracker = new ResourceTracker();
  const scene = new THREE.Scene();
  let pipeline: ReturnType<typeof createCinematicPipeline> | undefined;
  let resize: ResizeObserver | undefined;
  let raf = 0;
  function dispose() {
    cancelAnimationFrame(raf);
    resize?.disconnect();
    canvas.removeEventListener("webglcontextlost", onLost);
    pipeline?.dispose();
    tracker.disposeAll();
    scene.clear();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  try {
    host.appendChild(canvas);
    canvas.addEventListener("webglcontextlost", onLost);
    const camera = new THREE.PerspectiveCamera(56, 1, .1, 220);
    const sun: [number, number, number] = [-.65, .39, -1];
    const air = createAtmosphereState(tracker, "stream", sun);
    const sky = createSkyDome(tracker, air, 105);
    const ocean = createOcean(tracker, { y: 0, wakeRadius: 0, segments: 100, set: "stream", sun });
    const water = ocean.uniforms;
    water.uDawn.value = 1;
    water.uAmp.value = .26;
    const hull = new THREE.Group();
    const sunny = createReynardFoxShip(tracker);
    sunny.group.rotation.y = PI / 2;
    hull.add(sunny.group);
    const world = new THREE.Group();
    world.add(sky.mesh, ocean.mesh, hull);
    scene.add(world);
    const burst = makeBurst(tracker, hull, world);

    const key = new THREE.DirectionalLight(0xfff1d9, 2.6);
    const rim = new THREE.DirectionalLight(0xffffff, 2.1);
    const fill = new THREE.HemisphereLight(0xe3f4ff, 0x78b5d6, 1.35);
    rim.position.set(10, 12, -16);
    scene.add(key, key.target, rim, fill);

    const cloud = tracker.trackMat(new THREE.MeshLambertMaterial());
    const puff = tracker.trackGeo(createCloudPuffGeometry());
    const banks = Array.from({ length: 32 }, (_, i) => {
      const mesh = new THREE.Mesh(puff, cloud);
      const size = 3 + (i * 7 % 11) * .44;
      mesh.scale.set(size * 1.55, size, size);
      mesh.rotation.y = i * 2.4;
      world.add(mesh);
      return mesh;
    });
    const veil = {
      clouds: air.uniforms.uCloudTex, depth: { value: 0 }, time: { value: 0 },
      aspect: { value: 1 }, night: { value: 0 }, foam: { value: 0 },
    };
    const mist = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(2, 2)),
      tracker.trackMat(new THREE.ShaderMaterial({
        uniforms: veil, transparent: true, depthWrite: false, depthTest: false,
        vertexShader: "varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: mistFragment,
      })));
    mist.frustumCulled = false;
    mist.renderOrder = 10;
    scene.add(mist);
    const film = createCinematicPipeline({
      renderer, scene, camera, sky: sky.mesh, keyLight: key, shadowRadius: 12,
      bloom: .24, vignette: .16, pixelFloor: 620_000,
    });
    pipeline = film;
    const layout = () => {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      veil.aspect.value = camera.aspect = w / h;
      // The shared pipeline applies the portfolio's adaptive DPR cap.
      film.setSize(w, h);
    };
    resize = new ResizeObserver(layout);
    resize.observe(host);
    layout();

    const target = new THREE.Vector3();
    function draw(t: number, elapsed: number, land: number, dark: boolean, dt: number) {
      const night = Number(dark);
      veil.depth.value = smoothstep(t, .82, 1.22) * (1 - smoothstep(land, 0, .32));
      veil.time.value = elapsed;
      veil.night.value = night;
      veil.foam.value = smoothstep(land, .62, .98);
      mist.visible = veil.depth.value > 0 || veil.foam.value > 0;
      // Give the new chart the GPU budget for the hull, ocean and sky.
      world.visible = veil.depth.value < 1;
      if (!world.visible) {
        film.render(dt);
        return;
      }
      air.apply(1, night);
      sky.uniforms.uTime.value = elapsed;
      film.setMood(1, night);
      key.color.setHex(dark ? 0xc3adff : 0xfff1d9);
      key.intensity = dark ? 1.8 : 2.6;
      fill.color.setHex(dark ? 0x9982ed : 0xe3f4ff);
      fill.groundColor.setHex(dark ? 0x453373 : 0x78b5d6);
      rim.color.copy(air.sunColor);
      sunny.setNight(night);
      cloud.color.setHex(dark ? 0x8765be : 0xffffff);
      cloud.emissive.setHex(dark ? 0x291a54 : 0xacc8e4);

      const dip = smoothstep(t, 0, .35);
      const flight = Math.max(0, t - .35);
      const lift = 1 - Math.exp(-flight * 5);
      const kick = sin(flight * 52) * Math.exp(-flight * 14);
      const fall = Math.min(1, land / .56);
      const hit = smoothstep(land, .54, .71);
      const height = land > 0 ? 12 * (1 - fall * fall) - .55 * sin(hit * PI)
        : -.46 * dip + flight * (34 - 9 * flight);
      hull.position.y = height;
      hull.rotation.x = land > 0 ? -.34 * (1 - smoothstep(land, .39, .61)) + .08 * sin(hit * PI)
        : .035 * dip + .48 * lift;
      hull.rotation.z = land > 0 ? .13 * (hit - 1) : -.12 * lift;
      key.target.position.set(0, height + 4, 0);
      key.position.set(-11, height + 16, land > 0 ? -10 : 11);
      water.uTime.value = elapsed;
      water.uDark.value = night;
      water.uTravel.value = t * 3 + flight * 17 + land * 6;
      water.uShip.value.set(sunny.halfLength, sunny.halfBeam, PI / 2, 1 - smoothstep(height, 0, 2));
      water.uWakeRadius.value = land > 0 ? hit * 8 : flight * 23;
      water.uFlash.value = Math.max(0, kick);
      burst(t, land, dark);

      // Pull away from the nozzle, lag below the soaring hull, then cut
      // under the clouds to a three-quarter view of the lion coming down.
      const narrow = clamp(1.1 - camera.aspect, 0, .8);
      if (land > 0) {
        camera.position.set(12 - land * 4, 8 - fall * 5, -19 + land * 5 - narrow * 7);
        target.set(0, height * .76 + 5.1, 0);
        camera.fov = 53 + narrow * 20;
      } else {
        camera.position.set(-1.6 - lift * 11, 1.35 + height * .72 + kick * .54 + lift,
          12 - dip * 1.45 + lift * 13 + kick + narrow * 6);
        target.set(0, height + 2.6 + lift * 2.8, 3 * (1 - lift));
        camera.fov = 58 + narrow * 21 + lift * 7 + kick * 5;
      }
      camera.lookAt(target);
      camera.rotateZ(kick * .03 - lift * .07 * (1 - hit));
      camera.updateProjectionMatrix();
      sky.mesh.position.copy(camera.position);
      for (let i = 0; i < banks.length; i++) {
        const side = i % 2 ? 1 : -1;
        const row = i >> 1;
        const z = 14 - row * 4.3 + flight * 33 - land * 14;
        // Leave a corridor along the angled tracking shot.
        const x = side * (10 + (row * 7 % 13)) - .48 * Math.max(0, z);
        banks[i].position.set(x, 14 + (i * 13 % 17) + land * 25, z);
      }
      handle.ready = film.render(dt);
    }
    const handle: BurstScene = { ready: false, draw, dispose };
    function prime() {
      try {
        draw(0, 0, 0, isDark(), 0);
        if (!handle.ready) raf = requestAnimationFrame(prime);
      } catch {
        onLost();
      }
    }
    raf = requestAnimationFrame(prime);
    return handle;
  } catch (error) {
    dispose();
    throw error;
  }
}
