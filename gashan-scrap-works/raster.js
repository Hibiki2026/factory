"use strict";
// Depth-buffered canvas renderer for browsers without a WebGL context.
class CanvasRaster {
  constructor(ctx) {
    this.ctx = ctx;
    this.revision = 0;
    this.key = '';
    this.mapSize = 700;
    this.shadow = new Float32Array(this.mapSize*this.mapSize)
  }
  reset(data) {
    this.revision++;
    this.shadow.fill(-100);
    const n = this.mapSize, scale = n/28, project = (x, y, z) => [(x*sunR[0]+y*sunR[1]+z*sunR[2])*scale+n/2, (-x*sunU[0]-y*sunU[1]-z*sunU[2])*scale+n/2, x*sun[0]+y*sun[1]+z*sun[2]];
    this.paint(data, n, n, project, this.shadow, null, null)
  }
  paint(data, width, height, project, zbuf, px, lightCoordinates) {
    for (let i = 0; i<data.length; i += 27) {
      const x0 = data[i], y0 = data[i+1], z0 = data[i+2], x1 = data[i+9], y1 = data[i+10], z1 = data[i+11], x2 = data[i+18], y2 = data[i+19], z2 = data[i+20];
      const a = project(x0, y0, z0), b = project(x1, y1, z1), c = project(x2, y2, z2);
      const abx = b[0]-a[0], aby = b[1]-a[1], acx = c[0]-a[0], acy = c[1]-a[1], det = abx*acy-aby*acx;
      if (det >= -.0001)
        continue;
      const left = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), right = Math.min(width-1, Math.ceil(Math.max(a[0], b[0], c[0]))), top = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), bottom = Math.min(height-1, Math.ceil(Math.max(a[1], b[1], c[1])));
      if (left>right || top>bottom)
        continue;
      const bu = acy/det, bv = -acx/det, cu = -aby/det, cv = abx/det, dzB = b[2]-a[2], dzC = c[2]-a[2], startB = ((left+.5-a[0])*acy-(top+.5-a[1])*acx)/det, startC = (abx*(top+.5-a[1])-aby*(left+.5-a[0]))/det;
      let lit = 0, shade = 0, la, lb, lc;
      const n = this.mapSize;
      if (px) {
        const diffuse = Math.max(0, data[i+3]*sun[0]+data[i+4]*sun[1]+data[i+5]*sun[2]);
        const pack = (r, g, b) => ((255<<24)|(b<<16)|(g<<8)|r)>>>0;
        lit = pack(Math.min(255, data[i+6]*(.73+.34*diffuse)*255)|0, Math.min(255, data[i+7]*(.77+.29*diffuse)*255)|0, Math.min(255, data[i+8]*(.78+.23*diffuse)*255)|0);
        shade = pack(data[i+6]*.67*255|0, data[i+7]*.725*255|0, data[i+8]*.745*255|0);
        if (diffuse>.02) {
          la = lightCoordinates(x0, y0, z0);
          lb = lightCoordinates(x1, y1, z1);
          lc = lightCoordinates(x2, y2, z2);
          for (let k = 0; k<3; k++) {
            lb[k] -= la[k];
            lc[k] -= la[k]
          }
        }
      }
      for (let y = top, B = startB, C = startC; y <= bottom; y++, B += bv, C += cv) {
        let bb = B, cc = C;
        for (let x = left, idx = y*width+left; x <= right; x++, idx++, bb += bu, cc += cu) {
          if (bb<-.0001 || cc<-.0001 || bb+cc>1.0001)
            continue;
          const d = a[2]+dzB*bb+dzC*cc;
          if (d<zbuf[idx])
            continue;
          zbuf[idx] = d;
          if (!px)
            continue;
          let col = lit;
          if (la) {
            const lx = (la[0]+lb[0]*bb+lc[0]*cc)|0, ly = (la[1]+lb[1]*bb+lc[1]*cc)|0, ld = la[2]+lb[2]*bb+lc[2]*cc;
            if (lx >= 0 && ly >= 0 && lx<n && ly<n && this.shadow[ly*n+lx]>ld+.058)
              col = shade
          }
          px[idx] = col
        }
      }
    }
  }
  draw(fixed, live) {
    const ctx = this.ctx, w = ctx.canvas.width, h = ctx.canvas.height, s = camera.scale*w/camera.width, cam = [camera.x, camera.y, camera.z], r = camera.right, u = camera.up, v = camera.view, ox = camera.cx*w/camera.width-dot(cam, r)*s, oy = camera.cy*h/camera.height+dot(cam, u)*s, od = -dot(cam, v), proj = (x, y, z) => [ox+(x*r[0]+y*r[1]+z*r[2])*s, oy-(x*u[0]+y*u[1]+z*u[2])*s, od+x*v[0]+y*v[1]+z*v[2]], n = this.mapSize, ls = n/28, light = (x, y, z) => [(x*sunR[0]+y*sunR[1]+z*sunR[2])*ls+n/2, (-x*sunU[0]-y*sunU[1]-z*sunU[2])*ls+n/2, x*sun[0]+y*sun[1]+z*sun[2]];
    const key = [w, h, this.revision, camera.x.toFixed(3), camera.z.toFixed(3), camera.yaw, camera.pitch, s].join('|');
    if (!this.frame || this.frame.width !== w || this.frame.height !== h) {
      this.frame = ctx.createImageData(w, h);
      this.color = new Uint32Array(this.frame.data.buffer);
      this.base = new Uint32Array(w*h);
      this.depth = new Float32Array(w*h);
      this.staticDepth = new Float32Array(w*h)
    }
    if (key !== this.key) {
      this.key = key;
      this.base.fill(0xff899c91);
      this.staticDepth.fill(-100);
      this.paint(fixed, w, h, proj, this.staticDepth, this.base, light)
    }
    this.depth.set(this.staticDepth);
    this.color.set(this.base);
    this.paint(live, w, h, proj, this.depth, this.color, light);
    ctx.putImageData(this.frame, 0, 0)
  }
}
