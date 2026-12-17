// A THREE-like namespace made from the page's own bundled three.js (r170, minified). No second copy of three.js is loaded.
// The page bundle holds the classes below (tools/make-lab1.py finds them by name and hands them over as window.__L1G.C). The few
// others a feature may need are derived from instances of those, or written here. Add to this file when a feature needs more.
export function makeTHREE(C) {
  const T = { ...C };
  T.Vector3 = new C.LineCurve3().v1.constructor;
  T.Vector2 = new C.LatheGeometry().parameters.points[0].constructor;
  T.Color = new C.MeshBasicMaterial().color.constructor;
  T.Float32BufferAttribute = new C.BoxGeometry().attributes.position.constructor;
  T.BufferAttribute = Object.getPrototypeOf(T.Float32BufferAttribute);
  T.Quaternion = new C.Object3D().quaternion.constructor;
  T.Matrix4 = new C.Object3D().matrix.constructor;
  T.Euler = new C.Object3D().rotation.constructor;
  T.AdditiveBlending = 2;
  // made only when a feature first asks (item 7, bounced light): the plain picture buffer, the picture class, and a 3D picture (the bundle
  // has the class but the page does not hand it over; the renderer only looks at the isData3DTexture mark and the image's depth)
  const lazy = (n, f) => Object.defineProperty(T, n, { configurable: true, enumerable: true, get() { const v = f(); Object.defineProperty(T, n, { value: v, enumerable: true }); return v; } });
  lazy('WebGLRenderTarget', () => Object.getPrototypeOf(C.WebGLCubeRenderTarget));
  lazy('Texture', () => new T.WebGLRenderTarget(1, 1).texture.constructor);
  lazy('Data3DTexture', () => class extends T.Texture {
    constructor(data = null, width = 1, height = 1, depth = 1) {
      super(null);
      this.isData3DTexture = true; this.image = { data, width, height, depth };
      this.magFilter = 1003; this.minFilter = 1003; this.wrapR = 1001; this.generateMipmaps = false; this.flipY = false; this.unpackAlignment = 1;
    }
  });
  // the page's bundle has no PolyhedronGeometry; the octahedron is the only one the gun needs. Flat-shaded, unit radius, like three's.
  T.OctahedronGeometry = class extends C.BufferGeometry {
    constructor(r = 1) {
      super();
      const v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      const f = [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 2, 5], [1, 5, 3], [1, 3, 4], [1, 4, 2]];
      const p = [], n = [];
      for (const t of f) {
        const a = t.map(i => v[i]), nx = a[0][0] + a[1][0] + a[2][0], ny = a[0][1] + a[1][1] + a[2][1], nz = a[0][2] + a[1][2] + a[2][2];
        const l = Math.hypot(nx, ny, nz);
        for (const q of a) { p.push(q[0] * r, q[1] * r, q[2] * r); n.push(nx / l, ny / l, nz / l); }
      }
      this.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      this.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    }
  };
  return T;
}
