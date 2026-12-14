import { DEFAULT_FILTER, type Filter, type Transform } from '../types';

export interface Layer {
  source: TexImageSource;
  key: object; // identity for texture caching (the element)
  width: number;
  height: number;
  transform: Transform;
  filter?: Filter;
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
uniform sampler2D u_tex;
uniform float u_opacity, u_bright, u_contrast, u_sat, u_temp;
out vec4 outColor;
void main() {
  vec4 c = texture(u_tex, v_uv);
  vec3 rgb = c.rgb + u_bright;
  rgb = (rgb - 0.5) * u_contrast + 0.5;
  float l = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  rgb = mix(vec3(l), rgb, u_sat);
  rgb += vec3(0.12, 0.03, -0.12) * u_temp;
  outColor = vec4(clamp(rgb, 0.0, 1.0), c.a * u_opacity);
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
      ['u_res', 'u_center', 'u_size', 'u_rot', 'u_tex', 'u_opacity', 'u_bright', 'u_contrast', 'u_sat', 'u_temp'].map((n) => [n, gl.getUniformLocation(p, n)!]),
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
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (l.clipId) rects.push({ clipId: l.clipId, cx: W / 2 + l.transform.x, cy: H / 2 + l.transform.y, w: l.width * fit, h: l.height * fit, rotation: l.transform.rotation });
    }
    return rects;
  }
}
