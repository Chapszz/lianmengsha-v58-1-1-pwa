// Orthographic software renderer for browsers without GPU acceleration.
// It shares the scene graph, geometry and animations of the WebGL renderer.
import { Matrix3, SphereGeometry, Vector3 } from "./three.js";
export function software(canvas) {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) throw Error("2D canvas unavailable");
  const ss = 2,
    w = 1600 * ss,
    h = 900 * ss;
  canvas.width = w;
  canvas.height = h;
  const image = ctx.createImageData(w, h),
    color = new Uint32Array(image.data.buffer),
    depth = new Float32Array(w * h);
  const sphere = new SphereGeometry(1, 18, 13),
    nm = new Matrix3(),
    n = new Vector3(),
    v = new Float32Array(12000);
  let last = -Infinity;
  function mesh(obj) {
    if (!obj.isMesh) return;
    let geo = obj.geometry.type === "SphereGeometry" ? sphere : obj.geometry;
    let coords = geo.attributes.position.array,
      norm = geo.attributes.normal.array,
      ix = geo.index?.array;
    const m = obj.matrixWorld.elements,
      mat = obj.material,
      hex = mat.color.getHex();
    const red = hex >> 16,
      green = (hex >> 8) & 255,
      blue = hex & 255,
      opacity = Math.round(mat.opacity * 255) << 24,
      em = mat.emissiveIntensity || 0;
    nm.getNormalMatrix(obj.matrixWorld);
    for (let k = 0, i = 0; k < coords.length; k += 3, i += 5) {
      const x = coords[k],
        y = coords[k + 1],
        z = coords[k + 2];
      v[i] = ss * (800 + m[0] * x + m[4] * y + m[8] * z + m[12]);
      v[i + 1] = ss * (450 - m[1] * x - m[5] * y - m[9] * z - m[13]);
      v[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      n.fromArray(norm, k).applyMatrix3(nm).normalize();
      const a = Math.max(0, -n.x * 0.46 + n.y * 0.72 + n.z * 0.52),
        rim = Math.max(0, n.x * 0.78 + n.y * 0.54 - n.z * 0.32),
        spec = Math.max(0, -n.x * 0.25 + n.y * 0.44 + n.z * 0.86);
      v[i + 3] = 0.54 + 0.13 * n.y + 0.61 * a + 0.3 * rim + 0.59 * em;
      v[i + 4] =
        Math.pow(spec, 19) * (mat.metalness > 0.1 ? 102 : 46) +
        Math.pow(rim, 4) * 100 +
        4;
    }
    for (let j = 0, len = ix?.length || coords.length / 3; j < len; j += 3) {
      const i = (ix ? ix[j] : j) * 5,
        b = (ix ? ix[j + 1] : j + 1) * 5,
        c = (ix ? ix[j + 2] : j + 2) * 5;
      const x = v[i],
        y = v[i + 1],
        x1 = v[b],
        y1 = v[b + 1],
        x2 = v[c],
        y2 = v[c + 1],
        dx = x1 - x,
        dy = y1 - y,
        ex = x2 - x,
        ey = y2 - y;
      let det = dx * ey - dy * ex;
      if (det > -0.00001) continue;
      const left = Math.max(0, Math.ceil(Math.min(x, x1, x2))),
        right = Math.min(w - 1, Math.floor(Math.max(x, x1, x2))),
        top = Math.max(0, Math.ceil(Math.min(y, y1, y2))),
        bottom = Math.min(h - 1, Math.floor(Math.max(y, y1, y2)));
      const u = ey / det,
        r = -ex / det,
        s = -dy / det,
        t = dx / det;
      for (let yy = top; yy <= bottom; yy++) {
        let f = (left - x) * u + (yy - y) * r,
          l = (left - x) * s + (yy - y) * t,
          p = yy * w + left;
        for (let xx = left; xx <= right; xx++, f += u, l += s, p++) {
          if (f < -0.0001 || l < -0.0001 || l + f > 1.0001) continue;
          let a = 1 - f - l,
            z = a * v[i + 2] + f * v[b + 2] + l * v[c + 2];
          if (z < depth[p]) continue;
          depth[p] = z;
          let light = a * v[i + 3] + f * v[b + 3] + l * v[c + 3],
            shine = a * v[i + 4] + f * v[b + 4] + l * v[c + 4];
          color[p] =
            opacity |
            (Math.min(255, (0.18 + 0.79 * light) * blue + shine * 1.13) << 16) |
            (Math.min(255, (0.05 + 0.94 * light) * green + shine) << 8) |
            Math.min(255, light * red + shine * 0.86);
        }
      }
    }
  }
  // Only clear and upload the live region of the board when supersampling.
  const start = 50 * ss,
    rows = 654 * ss;
  return {
    domElement: canvas,
    render(scene) {
      const now = performance.now();
      if (now - last < 32) return;
      last = now;
      color.fill(0, start * w, (start + rows) * w);
      depth.fill(-500, start * w, (start + rows) * w);
      scene.updateMatrixWorld();
      scene.traverseVisible(mesh);
      ctx.putImageData(image, 0, 0, 0, start, w, rows);
    },
  };
}
