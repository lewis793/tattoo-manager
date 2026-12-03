// Draws the bent design with WebGL: one seamless textured mesh (2D canvas clipping leaves faint
// lines where the triangles meet) and much lighter work for a phone. Fades per corner, smoothly.
import type { Pt } from './skinTracker';

const VS = `
attribute vec2 pos; attribute vec2 uv; attribute float a;
uniform vec2 size;
varying vec2 vUv; varying float vA;
void main() {
  vUv = uv; vA = a;
  gl_Position = vec4(pos.x / size.x * 2.0 - 1.0, 1.0 - pos.y / size.y * 2.0, 0.0, 1.0);
}`;
const FS = `
precision mediump float;
uniform sampler2D tex;
varying vec2 vUv; varying float vA;
void main() { gl_FragColor = texture2D(tex, vUv) * vA; }`;

export class MeshGL {
  readonly canvas = document.createElement('canvas');
  private gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private buf: WebGLBuffer;
  private tex: WebGLTexture;

  static create(): MeshGL | null {
    try { return new MeshGL(); } catch { return null; }
  }

  private constructor() {
    const gl = this.canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('no webgl');
    this.gl = gl;
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    this.prog = prog;
    this.buf = gl.createBuffer()!;
    this.tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  /** Renders `img` warped from src (image px) to dst (output px) on a cols x rows grid, at w x h. */
  draw(img: HTMLCanvasElement, src: Pt[], dst: Pt[], alpha: number[], cols: number, rows: number, w: number, h: number) {
    const gl = this.gl;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

    const at = (i: number, j: number) => j * (cols + 1) + i;
    const data = new Float32Array(cols * rows * 6 * 5);
    let o = 0;
    const put = (k: number) => {
      data[o++] = dst[k].x; data[o++] = dst[k].y;
      data[o++] = src[k].x / img.width; data[o++] = src[k].y / img.height;
      data[o++] = alpha[k];
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const tl = at(i, j), tr = at(i + 1, j), bl = at(i, j + 1), br = at(i + 1, j + 1);
      put(tl); put(tr); put(br); put(tl); put(br); put(bl);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    const attr = (name: string, n: number, off: number) => {
      const l = gl.getAttribLocation(this.prog, name);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, n, gl.FLOAT, false, 20, off);
    };
    attr('pos', 2, 0); attr('uv', 2, 8); attr('a', 1, 16);
    gl.uniform2f(gl.getUniformLocation(this.prog, 'size'), w, h);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, cols * rows * 6);
  }
}
