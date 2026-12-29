import * as THREE from "three";
import { createAtmosphereState, createOcean, createSkyDome } from "@/lib/render3d/atmosphere";
import { createCinematicPipeline } from "@/lib/render3d/pipeline";
import { createCloudPuffGeometry } from "@/lib/render3d/shapes";
import { VENT, createGas, createHaunches, type VentAt } from "@/lib/render3d/foxGas";
import { createReynardFoxShip, foxPaints } from "@/lib/render3d/reynardShip";
import { BEAT, type Landfall } from "./coupDeBurstTiming";
import { ResourceTracker, supportsWebGL } from "./nakama-mockups/goingMerry3DKit";
import { CHART_VIEW } from "./seaChartShip";

const { smoothstep, lerp, clamp } = THREE.MathUtils;
const { sin, cos, PI } = Math;

// The last layer is in lens space. At full depth even the corners of an
// ultrawide screen are opaque. The two noise fields keep streaming past
// independently of the ship clock while the destination is being built.
const mistFragment = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D clouds;
  uniform float depth, time, aspect, night, gas;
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
    // She breaks wind on the way up, so the first clouds are hers
    vec3 whiff = mix(mix(vec3(.5,.68,.16),vec3(1.3,1.32,.5),light),mix(vec3(.05,.2,.12),vec3(.42,.72,.3),light),night);
    col = mix(col,whiff,gas*(.55+.45*smoothstep(.3,.6,b.r)));
    gl_FragColor = vec4(col,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * The splash that carries one page into the next. Foam bursts over the hull, then opens
 * into a ring. First pass: cut the hole. Second pass: lay the foam round it.
 */
const splashFragment = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D clouds;
  uniform vec2 centre;
  uniform float aspect, outer, inner, time, night, cut;
  void main() {
    vec2 p = (vUv - centre) * vec2(aspect, 1.);
    p.y /= .84;
    float r = length(p);
    vec2 way = p / max(r, 1e-4);
    // Lobes ride outward with the ring, so sample them round it
    vec4 big = texture2D(clouds, way*.21 + vec2(.31,.17) + r*.05);
    vec4 fine = texture2D(clouds, p*.9 - way*time*.12 + .37);
    float a0 = atan(p.y, p.x);
    // Round lobes with sharp valleys, the way foam is inked
    float lobes = .66*abs(sin(a0*7. + big.r*3.)) + .34*abs(sin(a0*15.5 + 1.7 + big.g*3.)) - .5;
    float soft = .0022 + .004*r;
    float edge = outer * (1. + .24*lobes) - r;
    float hole = inner * (1. - .2*lobes + .22*(big.b - .5)) - r;
    float gone = inner > 0. ? smoothstep(-soft, soft, hole) : 0.;
    if (cut > .5) { gl_FragColor = vec4(0., 0., 0., 1. - gone); return; }
    float foam = smoothstep(-soft*.5, soft*.5, edge) * (1. - gone);
    // Broken lace left on the water behind the ring
    float lace = smoothstep(.6,.63,fine.r) * gone * smoothstep(inner*.3, 0., hole) * .85;
    float rim = min(edge, inner > 0. ? -hole : 1.);
    // Three flat tones: a blue lip, a pale body with bubbles in it, white on top
    float band = .012 + .035*r;
    float lip = smoothstep(-soft, soft, rim - band);
    float top = smoothstep(-soft, soft, rim - band*2.6 + (fine.g - .5)*.16*(r + .1));
    top *= 1. - smoothstep(.6,.612, texture2D(clouds, p*1.25 - way*time*.1).r);
    vec3 blue = mix(vec3(.42,.79,.93), vec3(.33,.37,.76), night);
    vec3 pale = mix(vec3(.8,.95,.99), vec3(.62,.66,.95), night);
    vec3 white = mix(vec3(1.), vec3(.9,.91,1.), night);
    vec3 col = mix(blue, mix(pale, white, top), lip);
    float a = max(foam, lace);
    gl_FragColor = vec4(mix(white, col, step(lace, foam)) * a, a);
  }
`;

const FULL_VERTEX = "varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}";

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

/** The shock of the launch, and the crown of water at launch and landing. */
function makeBurst(tracker: ResourceTracker, hull: THREE.Group, world: THREE.Group) {
  const nozzle = new THREE.Group();
  // The vent, after rotating the bow onto -Z
  nozzle.position.set(0, VENT.y, -VENT.x);
  hull.add(nozzle);
  const map = glowMap(tracker);
  const flare = new THREE.Sprite(tracker.trackMat(new THREE.SpriteMaterial({
    map, blending: THREE.AdditiveBlending, depthWrite: false,
  })));
  nozzle.add(flare);
  const ring = tracker.trackGeo(new THREE.TorusGeometry(1, 0.03, 6, 80));
  const hoops = Array.from({ length: 3 }, () => {
    const mesh = new THREE.Mesh(ring, tracker.trackMat(new THREE.MeshBasicMaterial({
      transparent: true, depthWrite: false,
    })));
    nozzle.add(mesh);
    return mesh;
  });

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

  return (t: number, landed: number, dark: boolean) => {
    const blast = clamp((t - BEAT.ignite) / .42, 0, 1);
    const power = blast > 0 ? (1 - blast) ** 2 : 0;
    nozzle.visible = power > 0;
    if (nozzle.visible) {
      flare.material.color.setHex(dark ? 0xc4ff6a : 0xfff7b0).multiplyScalar(1.6);
      flare.material.opacity = power * .8;
      flare.scale.setScalar(3 + 13 * Math.sqrt(blast));
      hoops.forEach((hoop, i) => {
        const wave = Math.max(0, blast - .12 * i);
        hoop.position.z = wave * 11 + .1;
        hoop.scale.setScalar(.5 + wave * 8);
        hoop.material.color.setHex(dark ? 0xe6ffb0 : 0xffffff);
        hoop.material.opacity = power;
      });
    }
    const age = landed > 0 ? landed * .8 : t - BEAT.ignite;
    beads.visible = steam.visible = age > 0 && age < .5;
    if (!beads.visible) return;
    // The landing is watched from far off
    beads.material.size = landed > 0 ? 1 : .26;
    steam.material.size = landed > 0 ? 3.4 : 1.45;
    beads.material.opacity = 1 - smoothstep(age, .21, .5);
    steam.material.opacity = beads.material.opacity * .23;
    steam.material.color.setHex(dark ? 0xc6b6ff : 0xd5faff);
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const radius = age + .105;
      drops.setXYZ(i, velocity[j] * radius, age * (velocity[j + 1] - age * 48),
        velocity[j + 2] * radius + (landed > 0 ? -1 : 4));
    }
    drops.needsUpdate = true;
  };
}

export interface BurstScene {
  ready: boolean;
  /** `t` seconds into the launch, `land` 0 to 1 through the landing. */
  draw: (t: number, elapsed: number, land: number, dark: boolean, dt: number) => void;
  /** Sets the spot on the page the ship comes down on. */
  aim: (at: Landfall) => void;
  dispose: () => void;
}

export function mountBurst(host: HTMLElement, isDark: () => boolean, onLost: () => void): BurstScene | null {
  if (!supportsWebGL()) return null;
  const renderer = new THREE.WebGLRenderer({ alpha: true, powerPreference: "high-performance" });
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
    scene.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); });
    tracker.disposeAll();
    scene.clear();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  try {
    host.appendChild(canvas);
    canvas.addEventListener("webglcontextlost", onLost);
    const camera = new THREE.PerspectiveCamera(56, 1, .1, 900);
    const sun: [number, number, number] = [-.65, .39, -1];
    const air = createAtmosphereState(tracker, "stream", sun);
    const sky = createSkyDome(tracker, air, 105);
    const ocean = createOcean(tracker, { y: 0, wakeRadius: 0, segments: 100, set: "stream", sun });
    const water = ocean.uniforms;
    water.uDawn.value = 1;
    water.uAmp.value = .26;
    const hull = new THREE.Group();
    const ship = createReynardFoxShip(tracker);
    ship.group.rotation.y = PI / 2;
    const haunches = createHaunches(tracker, foxPaints(tracker).paint);
    ship.group.add(haunches);
    hull.add(ship.group);
    const world = new THREE.Group();
    world.add(sky.mesh, ocean.mesh, hull);
    scene.add(world);
    const burst = makeBurst(tracker, hull, world);
    const launchGas = createGas(tracker, [
      { at: BEAT.warnings[0], lasts: .06, puffs: 5, size: .26, speed: 7, spread: .5, life: .5 },
      { at: BEAT.warnings[1], lasts: .1, puffs: 8, size: .34, speed: 9, spread: .6, life: .6 },
      { at: BEAT.ignite, lasts: .16, puffs: 74, size: 1.7, speed: 40, spread: 2.6, life: 2 },
      { at: BEAT.ignite + .1, lasts: .62, puffs: 44, size: 1.15, speed: 17, spread: .5, life: 1.4 },
    ]);
    const brakeGas = createGas(tracker, BEAT.brakes.map((at) => (
      { at: at * BEAT.land, lasts: .1, puffs: 10, size: .95, speed: 13, spread: .6, life: .62 }
    )));
    world.add(launchGas.mesh, brakeGas.mesh);

    const key = new THREE.DirectionalLight(0xfff1d9, 2.6);
    const rim = new THREE.DirectionalLight(0xffffff, 2.1);
    const fill = new THREE.HemisphereLight(0xe3f4ff, 0x78b5d6, 1);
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
      aspect: { value: 1 }, night: { value: 0 }, gas: { value: 0 },
    };
    const mist = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(2, 2)),
      tracker.trackMat(new THREE.ShaderMaterial({
        uniforms: veil, transparent: true, depthWrite: false, depthTest: false,
        vertexShader: FULL_VERTEX,
        fragmentShader: mistFragment,
      })));
    mist.frustumCulled = false;
    mist.renderOrder = 10;
    scene.add(mist);

    const splash = {
      clouds: air.uniforms.uCloudTex, centre: { value: new THREE.Vector2(.5, .5) }, aspect: veil.aspect,
      outer: { value: 0 }, inner: { value: 0 }, time: veil.time, night: veil.night,
    };
    const passes = [1, 0].map((cut) => {
      const pass = new THREE.Scene();
      const quad = new THREE.Mesh(mist.geometry, tracker.trackMat(new THREE.ShaderMaterial({
        uniforms: { ...splash, cut: { value: cut } },
        vertexShader: FULL_VERTEX, fragmentShader: splashFragment,
        transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending,
        blendSrc: cut ? THREE.ZeroFactor : THREE.OneFactor,
        blendDst: cut ? THREE.SrcAlphaFactor : THREE.OneMinusSrcAlphaFactor,
      })));
      quad.frustumCulled = false;
      pass.add(quad);
      return pass;
    });
    const film = createCinematicPipeline({
      renderer, scene, camera, sky: sky.mesh, keyLight: key, shadowRadius: 0,
      bloom: .24, vignette: .16, pixelFloor: 620_000,
    });
    pipeline = film;
    const size = { w: 1, h: 1 };
    const layout = () => {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      size.w = w;
      size.h = h;
      veil.aspect.value = camera.aspect = w / h;
      // The shared pipeline applies the portfolio's adaptive DPR cap.
      film.setSize(w, h);
    };
    resize = new ResizeObserver(layout);
    resize.observe(host);
    layout();

    const target = new THREE.Vector3();
    let spot: Landfall = { x: 0, y: 0, height: 160, heading: 2.24 };
    let sawSplash = false;

    /** Height and pitch of the hull `t` seconds into the launch. */
    function soar(t: number) {
      const flight = Math.max(0, t - BEAT.ignite);
      const squat = smoothstep(t, .42, BEAT.ignite) * Math.exp(-flight * 9);
      // Each warning lifts her stern a little
      let hop = 0;
      for (const at of BEAT.warnings) {
        const age = t - at;
        if (age > 0) hop += sin(Math.min(1, age / .2) * PI);
      }
      const lift = 1 - Math.exp(-flight * 5);
      return {
        flight, squat, hop, lift,
        y: -.5 * squat + hop * .1 + flight * (34 - 9 * flight),
        pitch: -.05 * hop - .07 * squat + .48 * lift,
      };
    }
    /** The same through the landing, `land` 0 to 1. */
    function descend(land: number) {
      const fall = Math.min(1, land / BEAT.hit);
      const after = Math.max(0, land - BEAT.hit) * BEAT.land;
      let hop = 0;
      for (const at of BEAT.brakes) {
        const age = (land - at) * BEAT.land;
        if (age > 0 && age < .34) hop += sin((age / .34) * PI);
      }
      return {
        fall, after, hop,
        y: 46 * (1 - fall ** 1.5) + hop * 2.6 * (1 - fall * .5) - 1.5 * sin(Math.min(1, after / .34) * PI),
        pitch: .34 * (1 - smoothstep(fall, .45, 1)) + .1 * hop,
      };
    }
    const ventAt = (y: number, pitch: number, at: THREE.Vector3, out: THREE.Vector3) => {
      const c = cos(pitch), k = sin(pitch);
      at.set(0, y + VENT.y * c + VENT.x * k, VENT.y * k - VENT.x * c);
      out.set(0, -k - .12, c);
    };
    const launchVent: VentAt = (time, at, out) => {
      const { y, pitch } = soar(time);
      ventAt(y, pitch, at, out);
    };
    const brakeVent: VentAt = (time, at, out) => {
      const { y, pitch } = descend(time / BEAT.land);
      ventAt(y, pitch, at, out);
      out.y -= .7;
      out.normalize();
    };

    function draw(t: number, elapsed: number, land: number, dark: boolean, dt: number) {
      const night = Number(dark);
      veil.depth.value = smoothstep(t, BEAT.mist, BEAT.cover) * (1 - smoothstep(land, 0, .2));
      veil.gas.value = 1 - smoothstep(t, BEAT.mist + .1, BEAT.cover);
      veil.time.value = elapsed;
      veil.night.value = night;
      mist.visible = veil.depth.value > 0;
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
      ship.setNight(night);
      cloud.color.setHex(dark ? 0x8765be : 0xffffff);
      cloud.emissive.setHex(dark ? 0x291a54 : 0xacc8e4);

      const up = soar(t), down = descend(land);
      const { flight, squat, lift } = up;
      const landing = land > 0;
      const kick = flight ? sin(flight * 52) * Math.exp(-flight * 9) : 0;
      const height = landing ? down.y : up.y;
      hull.position.y = height;
      hull.rotation.x = landing ? down.pitch : up.pitch;
      hull.rotation.z = landing ? .1 * (1 - down.fall) * sin(land * 40) : -.12 * lift + kick * .03;
      // She squeezes, lets go and wobbles
      const wobble = landing ? down.hop * .12 : .1 * up.hop + kick * .3;
      haunches.scale.set(1 + .12 * squat + wobble, 1 - .16 * squat + wobble * .6, 1 + .13 * squat - wobble * .5);
      // Tails up and out of the way first, then streaming behind
      const raise = landing ? .5 * down.hop : Math.max(.55 * up.hop, smoothstep(t, .36, .62)) * (1 - lift);
      ship.update(elapsed * (landing || flight ? 5 : 1.4), landing ? .1 : .3 * raise, .5 * raise - (landing ? -.25 : .42 * lift));

      launchGas.update(landing ? 99 : t, night, launchVent, (born) => 4 * (flight - Math.max(0, born - BEAT.ignite)));
      brakeGas.update(landing ? land * BEAT.land : -1, night, brakeVent, () => 0);

      water.uTime.value = elapsed;
      water.uDark.value = night;
      water.uTravel.value = t * 3 + flight * 17;
      water.uShip.value.set(ship.halfLength, ship.halfBeam, PI / 2, 1 - smoothstep(height, 0, 2));
      water.uFlash.value = Math.max(0, kick) * .6;
      burst(t, landing ? down.after : 0, dark);

      const swing = spot.heading + .5 * (1 - down.fall) ** 2;
      const narrow = clamp(1.1 - camera.aspect, 0, .8);
      camera.clearViewOffset();
      if (landing) {
        // Drop away from the lens and come to rest where the chart keeps her:
        // same place, same size, same heading.
        const near = 1 - (1 - down.fall) ** 2;
        camera.fov = 50;
        const reach = size.h / (2 * Math.tan(THREE.MathUtils.degToRad(25))) * (CHART_VIEW.height / spot.height);
        const away = lerp(19 + narrow * 12, reach, down.fall ** 1.7);
        const tilt = lerp(.12, .5, near);
                target.set(0, Math.max(0, height) + CHART_VIEW.middle, 0);
        camera.position.set(cos(swing) * cos(tilt), sin(tilt), -sin(swing) * cos(tilt)).multiplyScalar(away).add(target);
        camera.lookAt(target);
        camera.setViewOffset(size.w, size.h,
          lerp(0, size.w / 2 - spot.x, near), lerp(size.h * .04, size.h / 2 - spot.y, near), size.w, size.h);
        sky.mesh.scale.setScalar(5);
        const wide = Math.max(1, away / 9);
        ocean.mesh.scale.set(wide, 1, wide);
        water.uFogDensity.value = .021 / wide;
        water.uWakeRadius.value = (down.after * 60) / wide;
        key.position.set(camera.position.x + 14, height + 22, camera.position.z);
      } else {
        // Low behind her stern, then left behind in the cloud
        camera.position.set(-3.4 - lift * 10, 2.4 + height * .72 + kick * .54 + lift,
          16.6 - squat * 2.4 + lift * 12 + kick + narrow * 8);
        target.set(0, height + 3.9 + lift * 1.2, 3 * (1 - lift));
        camera.fov = 56 + narrow * 21 + lift * 8 + kick * 5;
        camera.lookAt(target);
        camera.rotateZ(kick * .03 - lift * .07);
        sky.mesh.scale.setScalar(1);
        ocean.mesh.scale.set(1, 1, 1);
        water.uFogDensity.value = .021;
        water.uWakeRadius.value = flight * 23;
        key.position.set(-11, height + 16, 11);
      }
      key.target.position.set(0, height + 4, 0);
      camera.updateProjectionMatrix();
      sky.mesh.position.copy(camera.position);
      for (let i = 0; i < banks.length; i++) {
        const side = i % 2 ? 1 : -1;
        const row = i >> 1;
        if (landing) {
          // Left hanging as she falls between them, and parting so the sea is clear
          const apart = 1 + 3.2 * down.fall ** 2;
          const across = side * (13 + (row * 7 % 15)) * apart, beyond = (row * 11 % 47 - 6) * apart;
          banks[i].position.set(-sin(swing) * across - cos(swing) * beyond, 4 + (i * 13 % 44), -cos(swing) * across + sin(swing) * beyond);
        } else {
          const z = 14 - row * 4.3 + flight * 33;
          // Leave a corridor along the angled tracking shot.
          banks[i].position.set(side * (10 + (row * 7 % 13)) - .48 * Math.max(0, z), 14 + (i * 13 % 17), z);
        }
      }
      const drawn = film.render(dt);
      if (drawn && (landing || !sawSplash)) drawSplash(land);
      handle.ready = drawn && sawSplash;
    }

    /** Foam over the finished frame. Inside its ring the canvas is clear, so the page shows through. */
    function drawSplash(land: number) {
      // Drawn once, empty, before the first trip so its shaders are built
      sawSplash = true;
      const since = land - BEAT.hit;
      const px = 1 / size.h;
      const reach = Math.hypot(Math.max(spot.x, size.w - spot.x), Math.max(spot.y, size.h - spot.y)) * px * 1.6;
      const pop = clamp(since / .09, 0, 1);
      const open = clamp((since - .16) / (1 - BEAT.hit - .16), 0, 1);
      const run = clamp((since - .09) / .4, 0, 1);
      splash.outer.value = since <= 0 ? 0 : spot.height * px * .95 * (1 - (1 - pop) ** 3) + reach * run ** 1.8;
      splash.inner.value = reach * open ** 2.1;
      splash.centre.value.set(spot.x * px / camera.aspect, 1 - (spot.y + spot.height * .12) * px);
      if (land > 0 && since <= 0) return;
      const clears = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      for (const pass of passes) renderer.render(pass, camera);
      renderer.autoClear = clears;
    }
    const aim = (at: Landfall) => { spot = at; };
    const handle: BurstScene = { ready: false, draw, aim, dispose };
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
