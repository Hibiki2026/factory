"use strict";
const V = (x = 0, y = 0, z = 0) => [x, y, z], add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], mul = (a, n) => [a[0]*n, a[1]*n, a[2]*n], dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], unit = a => mul(a, 1/(Math.hypot(...a) || 1)), mix = (a, b, t) => a+(b-a)*t, clamp = (a, l, h) => Math.max(l, Math.min(h, a));
const ID = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], colorCache = new Map();
function rgb(hex) {
  if (!colorCache.has(hex))
    colorCache.set(hex, [1, 3, 5].map(i => parseInt(hex.slice(i, i+2), 16)/255));
  return colorCache.get(hex)
}
function basis(axis) {
  const y = unit(axis), x = unit(cross(y, Math.abs(y[2])<.86 ? [0, 0, 1]: [1, 0, 0]));
  return [x, y, cross(x, y)]
}
function yawMat(a) {
  return [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]]
}
function transform(m, p) {
  return [m[0][0]*p[0]+m[1][0]*p[1]+m[2][0]*p[2], m[0][1]*p[0]+m[1][1]*p[1]+m[2][1]*p[2], m[0][2]*p[0]+m[1][2]*p[1]+m[2][2]*p[2]]
}
class Mesh {
  constructor() {
    this.data = []
  }
  tri(a, b, c, col) {
    const n = unit(cross(sub(b, a), sub(c, a))), t = rgb(col);
    for (const p of [a, b, c])
      this.data.push(...p, ...n, ...t)
  }
  quad(a, b, c, d, col) {
    this.tri(a, b, c, col);
    this.tri(a, c, d, col)
  }
  box(p, size, col, m = ID) {
    const v = [];
    for (let i = 0; i<8; i++)
      v.push(add(p, transform(m, [size[0]*(i&1 ? .5: -.5), size[1]*(i&2 ? .5: -.5), size[2]*(i&4 ? .5: -.5)])));
    for (const f of [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]])
      this.quad(...f.map(i => v[i]), col)
  }
  tube(a, b, r, col, sides = 10, r2 = r) {
    const m = basis(sub(b, a)), s = [], t = [];
    for (let i = 0; i<sides; i++) {
      const angle = i/sides*Math.PI*2, v = add(mul(m[0], Math.cos(angle)), mul(m[2], Math.sin(angle)));
      s.push(add(a, mul(v, r)));
      t.push(add(b, mul(v, r2)))
    }
    for (let i = 0; i<sides; i++) {
      const j = (i+1)%sides;
      this.quad(s[i], t[i], t[j], s[j], col);
      this.tri(a, s[i], s[j], col);
      this.tri(b, t[j], t[i], col)
    }
  }
  beam(a, b, w, h, col) {
    this.box(mul(add(a, b), .5), [w, Math.hypot(...sub(b, a)), h], col, basis(sub(b, a)))
  }
}
const camera = {
  x: 0,
  y: .24,
  z: 0,
  yaw: .39,
  pitch: .78,
  zoom: 1,
  width: 1,
  height: 1,
  scale: 1,
  cx: 0,
  cy: 0,
  update(w, h) {
    this.width = w;
    this.height = h;
    this.cx = w*.50;
    this.cy = h*(w/h<.85 ? .54: .54);
    this.scale = Math.min(w/(w/h<.85 ? 8.6: 12.8), h/(w/h<.85 ? 8.7: 6.7))*this.zoom;
    this.right = [Math.cos(this.yaw), 0, -Math.sin(this.yaw)];
    this.forward = [Math.sin(this.yaw), 0, Math.cos(this.yaw)];
    this.view = add(mul(this.forward, Math.cos(this.pitch)), [0, Math.sin(this.pitch), 0]);
    this.up = unit(cross(this.view, this.right))
  },
  screen(p) {
    const d = sub(p, [this.x, this.y, this.z]);
    return [this.cx+dot(d, this.right)*this.scale, this.cy-dot(d, this.up)*this.scale, dot(d, this.view)]
  },
  plane(px, py, height) {
    const x = (px-this.cx)/this.scale, y = (this.cy-py)/this.scale, along = ((height-this.y)*Math.cos(this.pitch)-y)/Math.sin(this.pitch);
    return add([this.x, height, this.z], add(mul(this.right, x), mul(this.forward, along)))
  },
  matrix() {
    const center = [this.x, this.y, this.z], r = this.right, u = this.up, f = this.view, sx = 2*this.scale/this.width, sy = 2*this.scale/this.height;
    return new Float32Array([r[0]*sx, u[0]*sy, -f[0]/36, 0, r[1]*sx, u[1]*sy, -f[1]/36, 0, r[2]*sx, u[2]*sy, -f[2]/36, 0, 2*this.cx/this.width-1-dot(center, r)*sx, 1-2*this.cy/this.height-dot(center, u)*sy, dot(center, f)/36, 1])
  }
};
const sun = unit([-.65, 1, .44]), sunR = unit(cross([0, 1, 0], sun)), sunU = cross(sun, sunR);
const lightMatrix = new Float32Array([sunR[0]/23, sunU[0]/23, -sun[0]/24, 0, sunR[1]/23, sunU[1]/23, -sun[1]/24, 0, sunR[2]/23, sunU[2]/23, -sun[2]/24, 0, 0, 0, 0, 1]);
class Renderer {
  constructor(cv) {
    this.cv = cv;
    const gl = this.gl = cv.getContext("webgl", {alpha: false, antialias: true, powerPreference: "high-performance"});
    if (!gl) {
      this.ctx = cv.getContext("2d");
      this.raster = new CanvasRaster(this.ctx);
      return
    }
    const vs = 'attribute vec3 pos,normal,clr; uniform mat4 vp,lv; varying vec3 n,c,shadowPos,worldPos;void main(){gl_Position=vp*vec4(pos,1.);n=normal;c=clr;worldPos=pos;shadowPos=(lv*vec4(pos,1.)).xyz*.5+.5;}';
    const fs = 'precision highp float;varying vec3 n,c,shadowPos,worldPos;uniform sampler2D sm;uniform vec3 sun;uniform float pixel;float shadow(vec2 d){vec4 v=texture2D(sm,shadowPos.xy+d*pixel);float depth=v.r+v.g/255.;return step(shadowPos.z-.0013,depth);}void main(){float s=1.;if(shadowPos.x>0.&&shadowPos.x<1.&&shadowPos.y>0.&&shadowPos.y<1.){s=.25*(shadow(vec2(-.75,-.75))+shadow(vec2(.75,-.75))+shadow(vec2(.75,.75))+shadow(vec2(-.75,.75)));}float diffuse=max(dot(normalize(n),sun),0.);vec3 light=vec3(.65,.71,.72)+vec3(.37,.32,.25)*diffuse*(.32+.68*s);float grain=fract(sin(dot(floor(worldPos*110.),vec3(11.3,21.73,6.61)))*7345.3);gl_FragColor=vec4(c*light*(.988+.021*grain),1.);}';
    this.main = this.program(vs, fs);
    this.depth = this.program('attribute vec3 pos;uniform mat4 vp;void main(){gl_Position=vp*vec4(pos,1.);}', 'precision highp float;void main(){float y=fract(gl_FragCoord.z*255.);gl_FragColor=vec4(gl_FragCoord.z-y/255.,y,0.,1.);}');
    this.fixed = gl.createBuffer();
    this.live = gl.createBuffer();
    this.shadowSize = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const s = this.shadowSize;
    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, s, s, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    this.fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
    const db = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, db);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, s, s);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, db);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL)
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s)
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(p));
    const prop = {p};
    for (const n of ['vp', 'lv', 'sun', 'sm', 'pixel'])
      prop[n] = gl.getUniformLocation(p, n);
    for (const n of ['pos', 'normal', 'clr'])
      prop[n] = gl.getAttribLocation(p, n);
    return prop
  }
  setFixed(m) {
    this.staticData = new Float32Array(m.data);
    this.fixedN = m.data.length/9;
    if (this.raster)
      this.raster.reset(this.staticData);
    if (this.gl) {
      const g = this.gl;
      g.bindBuffer(g.ARRAY_BUFFER, this.fixed);
      g.bufferData(g.ARRAY_BUFFER, this.staticData, g.STATIC_DRAW)
    }
  }
  pass(pr, vp, arr) {
    const gl = this.gl;
    gl.useProgram(pr.p);
    gl.uniformMatrix4fv(pr.vp, false, vp);
    if (pr === this.main) {
      gl.uniformMatrix4fv(pr.lv, false, lightMatrix);
      gl.uniform3fv(pr.sun, sun);
      gl.uniform1f(pr.pixel, 1/this.shadowSize);
      gl.uniform1i(pr.sm, 0)
    }
    for (const [buf, num] of arr) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      for (const [i, k] of [pr.pos, pr.normal, pr.clr].entries())
        if (k >= 0) {
          gl.enableVertexAttribArray(k);
          gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 36, i*12)
        }
      gl.drawArrays(gl.TRIANGLES, 0, num)
    }
    for (const k of [pr.pos, pr.normal, pr.clr])
      if (k >= 0)
        gl.disableVertexAttribArray(k)
  }
  draw(m) {
    const cv = this.cv, ratio = this.gl ? Math.min(devicePixelRatio || 1, 1.7): Math.min(1, 920/cv.clientWidth), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w*ratio) || cv.height !== Math.round(h*ratio)) {
      cv.width = Math.round(w*ratio);
      cv.height = Math.round(h*ratio)
    }
    if (!this.gl) {
      this.raster.draw(this.staticData, m.data);
      return
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.live);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.data), gl.DYNAMIC_DRAW);
    const arr = [[this.fixed, this.fixedN], [this.live, m.data.length/9]];
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    this.pass(this.depth, lightMatrix, arr);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(.43, .55, .52, 1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    this.pass(this.main, camera.matrix(), arr)
  }
}
