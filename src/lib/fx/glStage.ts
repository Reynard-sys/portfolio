import { getPerfTier } from "@/lib/perfProfile";

/**
 * A tiny WebGL2 host for the one-shot cinematics (intro sky, Kurouzu, Dawn).
 * One canvas, one program, one tiling noise texture. No scene graph.
 */

const NOISE_SIZE = 256;

const QUAD_VERT = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

// R: soft fbm, G: finer fbm, B: round cells (cloud puffs), A: ridges. All tile.
const NOISE_FRAG = `#version 300 es
precision highp float;
out vec4 o;
float h(vec2 p, float n){ p = mod(p, n); vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973) + n * .013); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float v(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(h(i, n), h(i + vec2(1, 0), n), f.x), mix(h(i + vec2(0, 1), n), h(i + 1., n), f.x), f.y); }
float fbm(vec2 u, float n){ float s = 0., a = .5; for (int k = 0; k < 5; k++) { s += a * v(u * n, n); n *= 2.; a *= .5; } return s / .97; }
float cell(vec2 u, float n){ vec2 p = u * n, i = floor(p), f = fract(p); float d = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); vec2 c = g + vec2(h(i + g, n), h(i + g + 71., n)) * .8 + .1 - f; d = min(d, dot(c, c)); }
  return 1. - clamp(sqrt(d), 0., 1.); }
void main(){
  vec2 u = gl_FragCoord.xy / ${NOISE_SIZE}.;
  float a = fbm(u, 4.), b = fbm(u + .37, 8.);
  float puffs = max(cell(u, 5.), max(cell(u + .21, 9.) * .86, cell(u + .47, 17.) * .72));
  o = vec4(a, b, puffs, 1. - abs(2. * fbm(u + .71, 6.) - 1.));
}`;

export type Uniform = number | readonly number[];

export interface GlStage {
  canvas: HTMLCanvasElement;
  /** Viewport size in CSS pixels. */
  resize: (w: number, h: number) => void;
  draw: (uniforms: Record<string, Uniform>, fragmentOnly?: boolean) => void;
  /** Drop resolution when frames run long. Safe to call every frame. */
  pace: (dt: number) => void;
  destroy: () => void;
}

export interface GlStageOptions {
  frag: string;
  vert?: string;
  /** Interleaved triangle list; defaults to a full-screen triangle. */
  mesh?: { data: Float32Array; attributes: readonly (readonly [name: string, size: number])[] };
  /** Ceiling on device pixels per CSS pixel for capable machines. */
  maxDpr?: number;
}

function compile(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}

function linked(gl: WebGL2RenderingContext, program: WebGLProgram) {
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return true;
  if (process.env.NODE_ENV !== "production") {
    const logs = gl.getAttachedShaders(program)?.map((s) => gl.getShaderInfoLog(s));
    console.error("fx shader failed", gl.getProgramInfoLog(program), logs);
  }
  return false;
}

export function createGlStage(canvas: HTMLCanvasElement, options: GlStageOptions): GlStage | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: "high-performance",
  });
  if (!gl || gl.isContextLost()) return null;

  const program = compile(gl, options.vert ?? QUAD_VERT, options.frag);
  if (!program || !linked(gl, program)) return null;

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  // The intro and dawn shaders do not sample noise. Only bake the texture
  // when the linked program actually reads it.
  const noise = gl.getUniformLocation(program, "uNoise");
  if (noise !== null) {
    const noiseProgram = compile(gl, QUAD_VERT, NOISE_FRAG);
    if (!noiseProgram || !linked(gl, noiseProgram)) return null;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, NOISE_SIZE, NOISE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, NOISE_SIZE, NOISE_SIZE);
    gl.useProgram(noiseProgram);
    const at = gl.getAttribLocation(noiseProgram, "aPos");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(at);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(target);
    gl.deleteProgram(noiseProgram);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  }

  gl.useProgram(program);
  let vertices = 3;
  if (options.mesh) {
    const { data, attributes } = options.mesh;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = attributes.reduce((sum, [, size]) => sum + size, 0);
    vertices = data.length / stride;
    let offset = 0;
    for (const [name, size] of attributes) {
      const location = gl.getAttribLocation(program, name);
      if (location >= 0) {
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
      }
      offset += size;
    }
  } else {
    const location = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const locations = new Map<string, WebGLUniformLocation | null>();
  const locate = (name: string) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  };
  if (noise !== null) gl.uniform1i(noise, 0);

  const tier = getPerfTier();
  const dpr = window.devicePixelRatio || 1;
  // The art is flat colour with anti-aliased edges, so it survives upscaling well.
  let scale = tier === "high" ? Math.min(dpr, options.maxDpr ?? 1.5) : Math.min(dpr, 1.25);
  const pixelBudget = tier === "high" ? 2.6e6 : tier === "medium" ? 1.1e6 : 0.52e6;
  let width = 1;
  let height = 1;
  let slow = 0;

  const fit = () => {
    const s = Math.min(scale, Math.sqrt(pixelBudget / (width * height)));
    const w = Math.max(1, Math.round(width * s));
    const h = Math.max(1, Math.round(height * s));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  return {
    canvas,
    resize(w, h) {
      width = w;
      height = h;
      fit();
    },
    draw(uniforms) {
      if (gl.isContextLost()) return;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(locate("uRes"), canvas.width, canvas.height);
      for (const name in uniforms) {
        const value = uniforms[name];
        const location = locate(name);
        if (!location) continue;
        if (typeof value === "number") gl.uniform1f(location, value);
        else if (value.length === 2) gl.uniform2f(location, value[0], value[1]);
        else if (value.length === 3) gl.uniform3f(location, value[0], value[1], value[2]);
        else gl.uniform4f(location, value[0], value[1], value[2], value[3]);
      }
      gl.drawArrays(gl.TRIANGLES, 0, vertices);
    },
    pace(dt) {
      slow = dt > 24 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow < 4 || scale <= 0.4) return;
      slow = 0;
      scale = Math.max(0.4, Math.min(scale, canvas.width / width) * 0.72);
      fit();
    },
    destroy() {
      // Browsers cap live contexts and the site's 3D scenes need theirs.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
