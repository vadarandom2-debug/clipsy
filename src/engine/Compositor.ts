import { NO_FX, type AnimFx } from '../lib/anim';
import { BLEND_MODES, DEFAULT_FILTER, type BlendMode, type Chroma, type Filter, type Transform } from '../types';

export interface Layer {
  source: TexImageSource;
  key: object; // identity for texture caching (the element)
  width: number;
  height: number;
  transform: Transform;
  filter?: Filter;
  chroma?: Chroma;
  blend?: BlendMode;
  fx?: AnimFx;
  clipId?: string;
}

/** Where a layer landed on the output, in output pixels (for hit-testing and handles). */
export interface LayerRect { clipId: string; cx: number; cy: number; w: number; h: number; rotation: number }

const VS = `#version 300 es
in vec2 a_pos;
uniform vec2 u_res, u_center, u_size;
uniform float u_rot;
out vec2 v_uv;
void main() {
  v_uv = a_pos;
  vec2 p = (a_pos - 0.5) * u_size;
  float c = cos(u_rot), s = sin(u_rot);
  p = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + u_center;
  vec2 clip = p / u_res * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision mediump float;
in vec2 v_uv;
uniform sampler2D u_tex, u_back;
uniform float u_opacity, u_bright, u_contrast, u_sat, u_temp;
uniform int u_blend;
uniform vec2 u_view;
uniform float u_key, u_sim, u_smooth, u_spill;
uniform vec3 u_keyc;
uniform float u_white, u_reveal, u_blur, u_split;
uniform int u_mask;
out vec4 outColor;
vec4 tap(vec2 uv) {
  if (u_blur <= 0.0) return texture(u_tex, uv);
  vec4 s = vec4(0.0);
  for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) s += texture(u_tex, uv + vec2(float(i), float(j)) * u_blur * 0.5);
  return s / 25.0;
}
vec2 chroma(vec3 c) { // YCbCr chroma plane
  return vec2(-0.1687 * c.r - 0.3313 * c.g + 0.5 * c.b, 0.5 * c.r - 0.4187 * c.g - 0.0813 * c.b);
}
float sl(float b, float s) {
  return s < 0.5 ? b - (1.0 - 2.0 * s) * b * (1.0 - b)
    : b + (2.0 * s - 1.0) * ((b < 0.25 ? ((16.0 * b - 12.0) * b + 4.0) * b : sqrt(b)) - b);
}
vec3 blendOp(vec3 b, vec3 s) {
  if (u_blend == 1) return b * s;
  if (u_blend == 2) return 1.0 - (1.0 - b) * (1.0 - s);
  if (u_blend == 3) return mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, b));
  if (u_blend == 4) return min(b, s);
  if (u_blend == 5) return max(b, s);
  if (u_blend == 6) return min(b + s, 1.0);
  if (u_blend == 7) return abs(b - s);
  if (u_blend == 8) return vec3(sl(b.r, s.r), sl(b.g, s.g), sl(b.b, s.b));
  if (u_blend == 9) return min(b / max(1.0 - s, 1e-3), 1.0);
  return s;
}
void main() {
  vec4 c = tap(v_uv);
  if (u_split > 0.0) { c.r = tap(v_uv + vec2(u_split, 0.0)).r; c.b = tap(v_uv - vec2(u_split, 0.0)).b; }
  if (u_mask == 1) c.a *= u_reveal >= 0.0 ? step(v_uv.x, u_reveal) : step(1.0 + u_reveal, v_uv.x);
  if (u_mask == 2) c.a *= u_reveal >= 0.0 ? step(v_uv.y, u_reveal) : step(1.0 + u_reveal, v_uv.y);
  if (u_mask == 3) c.a *= 1.0 - smoothstep(u_reveal * 0.72 - 0.01, u_reveal * 0.72, distance(v_uv, vec2(0.5)));
  if (u_key > 0.5) {
    float d = distance(chroma(c.rgb), chroma(u_keyc)) * 2.2;
    float a = smoothstep(u_sim, u_sim + max(u_smooth, 1e-3), d);
    // spill: pull fringe pixels toward grey so no green halo remains
    float sp = (1.0 - smoothstep(u_sim, u_sim + 0.35, d)) * u_spill;
    float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
    c.rgb = mix(c.rgb, vec3(l), sp);
    c.a *= a;
  }
  vec3 rgb = c.rgb + u_bright;
  rgb = (rgb - 0.5) * u_contrast + 0.5;
  float l = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  rgb = mix(vec3(l), rgb, u_sat);
  rgb += vec3(0.12, 0.03, -0.12) * u_temp;
  rgb = clamp(mix(rgb, vec3(1.0), u_white), 0.0, 1.0);
  if (u_blend > 0) rgb = blendOp(texture(u_back, gl_FragCoord.xy / u_view).rgb, rgb);
  outColor = vec4(rgb, c.a * u_opacity);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
  return sh;
}

/** Draws a stack of layers (bottom first) into a canvas with WebGL2. */
export class Compositor {
  readonly gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation>;
  private textures = new WeakMap<object, WebGLTexture>();
  private back: WebGLTexture | null = null; // copy of what's drawn so far, for blend modes
  private backSize = '';

  readonly canvas: HTMLCanvasElement | OffscreenCanvas;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 is not supported in this browser');
    this.gl = gl;
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    this.prog = p;
    this.u = Object.fromEntries(
      ['u_res', 'u_center', 'u_size', 'u_rot', 'u_tex', 'u_opacity', 'u_bright', 'u_contrast', 'u_sat', 'u_temp', 'u_back', 'u_blend', 'u_view', 'u_key', 'u_sim', 'u_smooth', 'u_spill', 'u_keyc', 'u_white', 'u_reveal', 'u_blur', 'u_split', 'u_mask'].map((n) => [n, gl.getUniformLocation(p, n)!]),
    );
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }

  resize(w: number, h: number) {
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private texture(layer: Layer) {
    const gl = this.gl;
    let tex = this.textures.get(layer.key);
    if (!tex) {
      tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.textures.set(layer.key, tex);
    }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer.source);
    } catch {
      /* frame not ready: keep the previous one */
    }
    return tex;
  }

  /** Copy the framebuffer so far into texture unit 1 (read by blend modes). */
  private snapshotBackdrop() {
    const gl = this.gl, w = this.canvas.width, h = this.canvas.height;
    gl.activeTexture(gl.TEXTURE1);
    if (!this.back) {
      this.back = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.back);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else gl.bindTexture(gl.TEXTURE_2D, this.back);
    if (this.backSize !== w + 'x' + h) {
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, w, h, 0);
      this.backSize = w + 'x' + h;
    } else gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * Draw layers. Positions are in logical pixels (logicalW×logicalH, the
   * project resolution); the canvas may be any size with the same aspect,
   * so export at 720p/4K scales everything for free.
   */
  render(layers: Layer[], logicalW = this.canvas.width, logicalH = this.canvas.height, background = [0, 0, 0, 1]): LayerRect[] {
    const rects: LayerRect[] = [];
    const gl = this.gl;
    const W = logicalW, H = logicalH;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(background[0], background[1], background[2], background[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniform2f(this.u.u_res, W, H);
    gl.uniform1i(this.u.u_tex, 0);
    gl.uniform1i(this.u.u_back, 1);
    gl.uniform2f(this.u.u_view, this.canvas.width, this.canvas.height);
    gl.activeTexture(gl.TEXTURE0);
    for (const l of layers) {
      if (!l.width || !l.height || l.transform.opacity <= 0) continue;
      this.texture(l);
      const fit = Math.min(W / l.width, H / l.height) * l.transform.scale;
      gl.uniform2f(this.u.u_center, W / 2 + l.transform.x, H / 2 + l.transform.y);
      gl.uniform2f(this.u.u_size, l.width * fit, l.height * fit);
      gl.uniform1f(this.u.u_rot, (l.transform.rotation * Math.PI) / 180);
      gl.uniform1f(this.u.u_opacity, l.transform.opacity);
      const f = l.filter ?? DEFAULT_FILTER;
      gl.uniform1f(this.u.u_bright, f.brightness);
      gl.uniform1f(this.u.u_contrast, f.contrast);
      gl.uniform1f(this.u.u_sat, f.saturation);
      gl.uniform1f(this.u.u_temp, f.temperature);
      const fx = l.fx ?? NO_FX;
      gl.uniform1f(this.u.u_white, fx.white);
      gl.uniform1i(this.u.u_mask, fx.mask);
      gl.uniform1f(this.u.u_reveal, fx.reveal);
      gl.uniform1f(this.u.u_blur, fx.blur);
      gl.uniform1f(this.u.u_split, fx.split);
      const k = l.chroma;
      gl.uniform1f(this.u.u_key, k ? 1 : 0);
      if (k) {
        const n = parseInt(k.color.slice(1), 16);
        gl.uniform3f(this.u.u_keyc, (n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
        gl.uniform1f(this.u.u_sim, k.similarity);
        gl.uniform1f(this.u.u_smooth, k.smoothness);
        gl.uniform1f(this.u.u_spill, k.spill);
      }
      const bi = l.blend ? BLEND_MODES.indexOf(l.blend) : 0;
      gl.uniform1i(this.u.u_blend, Math.max(0, bi));
      if (bi > 0) this.snapshotBackdrop();
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (l.clipId) rects.push({ clipId: l.clipId, cx: W / 2 + l.transform.x, cy: H / 2 + l.transform.y, w: l.width * fit, h: l.height * fit, rotation: l.transform.rotation });
    }
    return rects;
  }
}
