// The crumple: a real sheet of paper, worked out as a mesh that buckles, keeps its creases and can't pass through
// itself, drawn with WebGL over the page. It takes a picture of the note (its own words, colours and buttons),
// squeezes it twice into a ball, lets go, and the ball drops to the bottom of the window and rolls off the nearest side.
// The squeeze is worked out ahead in idle moments, so pressing a button only plays it back. No dependencies.

export interface CrumpleOptions {
  /** 1 is real time. */
  speed?: number
  sound?: boolean
  /** Stacking order of the see-through canvas it plays on. */
  zIndex?: number
  /** Called once the first frame is drawn over the note, so the note itself can hide. */
  onCover?: () => void
  onDone?: () => void
}

/** The light and shade of the creases, to lay over the paper, with the size to draw it at in CSS px. */
export interface Creases {
  url: string
  width: number
  height: number
}

const TICK = 1 / 120
const SUB = 4
// the hand holds on this long, in seconds, and the paper springs back for a moment after
const HOLD = 0.66
const LAST = Math.ceil(HOLD / TICK) + 48
// three sheets that crumple well, used in turn
const SEEDS = [11, 4, 23]
// how deep the creases are in the ball, and how much of them stays once it is smoothed out
const DEEP = 0.5
const REST = 0.2
// creases are laid out on a page this many times as tall as it is wide, so a note that grows shows more of them
const TALL = 1.8

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (a: number, b: number, x: number) => {
  x = clamp((x - a) / (b - a))
  return x * x * (3 - 2 * x)
}
const rng = (s: number) => () => {
  s |= 0
  s = (s + 0x6d2b79f5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

type Sheet = ReturnType<typeof makeSheet>

function makeSheet(W: number, H: number, seed: number) {
  const R = rng(seed),
    cell = Math.max(8.6, Math.sqrt((W * H) / 1100)),
    nx = Math.round(W / cell) + 1,
    ny = Math.round(H / cell) + 1,
    n = nx * ny
  const p = new Float32Array(n * 3),
    q = new Float32Array(n * 3),
    uv = new Float32Array(n * 2)
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i,
        ex = i == 0 || i == nx - 1,
        ey = j == 0 || j == ny - 1
      const u = (i + (ex ? 0 : (R() - 0.5) * 0.62)) / (nx - 1),
        v = (j + (ey ? 0 : (R() - 0.5) * 0.62)) / (ny - 1)
      uv[k * 2] = u
      uv[k * 2 + 1] = v
      p[k * 3] = (u - 0.5) * W
      p[k * 3 + 1] = (v - 0.5) * H
    }
  q.set(p)
  const C: number[] = [],
    add = (a: number, b: number, s: number, pl: number) => {
      const dx = p[a * 3] - p[b * 3],
        dy = p[a * 3 + 1] - p[b * 3 + 1]
      C.push(a, b, Math.hypot(dx, dy), s, pl)
    }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i
      if (i < nx - 1) add(k, k + 1, 1, 0)
      if (j < ny - 1) add(k, k + nx, 1, 0)
      if (i < nx - 1 && j < ny - 1) {
        const d = R() < 0.5
        if (d) {
          add(k, k + nx + 1, 1, 0)
          add(k + 1, k + nx, 0.22, 1)
        } else {
          add(k + 1, k + nx, 1, 0)
          add(k, k + nx + 1, 0.22, 1)
        }
      }
      if (i < nx - 2) add(k, k + 2, 0.2, 1)
      if (j < ny - 2) add(k, k + 2 * nx, 0.2, 1)
      if (i < nx - 3) add(k, k + 3, 0.05, 1)
      if (j < ny - 3) add(k, k + 3 * nx, 0.05, 1)
    }
  const m = C.length / 5,
    ca = new Uint16Array(m),
    cb = new Uint16Array(m),
    cl = new Float32Array(m),
    cs = new Float32Array(m),
    cp = new Uint8Array(m),
    c0 = new Float32Array(m)
  for (let i = 0; i < m; i++) {
    ca[i] = C[i * 5]
    cb[i] = C[i * 5 + 1]
    c0[i] = cl[i] = C[i * 5 + 2]
    cs[i] = C[i * 5 + 3]
    cp[i] = C[i * 5 + 4]
  }
  const ord = Uint32Array.from({ length: m }, (_, i) => i)
  for (let i = m - 1; i > 0; i--) {
    const j = (R() * (i + 1)) | 0,
      t = ord[i]
    ord[i] = ord[j]
    ord[j] = t
  }
  const ph = Array.from({ length: 9 }, () => R() * 6.283),
    R0 = Math.hypot(W, H) / 2,
    ball = Math.sqrt(W * H) * 0.192
  const dent2 = (x: number, y: number) =>
    Math.sin(x * 0.052 + y * 0.021 + ph[4]) + Math.sin(y * 0.061 - x * 0.033 + ph[5]) + 0.8 * Math.sin(x * 0.093 + ph[6]) * Math.sin(y * 0.087 + ph[7])
  const HS = 4099,
    head = new Int32Array(HS),
    nxt = new Int32Array(n),
    D = cell * 0.86
  const fx = nx * 2 - 1,
    fy = ny * 2 - 1,
    fn = fx * fy,
    fp = new Float32Array(fn * 3),
    fnor = new Float32Array(fn * 3),
    fuv = new Float32Array(fn * 2),
    fi: number[] = []
  for (let j = 0; j < fy - 1; j++)
    for (let i = 0; i < fx - 1; i++) {
      const k = j * fx + i
      if ((i ^ j) & 1) fi.push(k, k + 1, k + fx, k + 1, k + fx + 1, k + fx)
      else fi.push(k, k + 1, k + fx + 1, k, k + fx + 1, k + fx)
    }

  // Catmull-Rom halves, along the rows and then down the columns

  const fine = (src: Float32Array, dst: Float32Array, c: number) => {
    const at = (i: number, j: number, o: number) => src[(j * nx + i) * c + o]
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        for (let o = 0; o < c; o++) {
          const d = (j * 2 * fx + i * 2) * c + o
          dst[d] = at(i, j, o)
          if (i < nx - 1) dst[d + c] = (at(i, j, o) + at(i + 1, j, o)) * 0.5625 - (at(Math.max(0, i - 1), j, o) + at(Math.min(nx - 1, i + 2), j, o)) * 0.0625
        }
    const w = fx * c
    for (let j = 0; j < ny - 1; j++) {
      const a = Math.max(0, j - 1) * 2 * w,
        b = j * 2 * w,
        e = (j + 1) * 2 * w,
        f = Math.min(ny - 1, j + 2) * 2 * w,
        d = (j * 2 + 1) * w
      for (let i = 0; i < w; i++) dst[d + i] = (dst[b + i] + dst[e + i]) * 0.5625 - (dst[a + i] + dst[f + i]) * 0.0625
    }
  }
  fine(uv, fuv, 2)
  const self = { uv: fuv, idx: new Uint16Array(fi), p, nor: fnor, fp, ball, t: 0, amt: 0, rad: R0, T: HOLD, step: () => {}, shape: (_: Float32Array) => {} }
  const hash = (x: number, y: number, z: number) => ((((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) % HS) + HS) % HS

  // two squeezes of one hand, then it lets go and the paper springs back a little

  const close = (t: number) => 0.62 * ease(0, 0.3, t) + 0.38 * ease(0.36, 0.6, t)
  self.step = () => {
    const dt = TICK / SUB
    for (let s = 0; s < SUB; s++) {
      self.t += dt
      const t = self.t,
        c = close(t),
        held = t < self.T,
        rad = mix(R0 * 1.02, ball, c) * (held ? 1 : 1 + 0.16 * ease(self.T, self.T + 0.35, t)),
        damp = held ? 0.965 : 0.93
      const was = self.rad,
        give = held && t > 0.02 ? clamp((was - rad) / was, 0, 0.02) * 0.62 : 0
      self.rad = rad
      self.amt = c
      const push = held ? (1 - ease(0, 0.22, t)) * dt * dt * 4200 : 0,
        tw = held ? Math.sin(clamp(t / 0.6) * 3.14) * dt * 0.14 : 0
      for (let i = 0; i < n; i++) {
        const a = i * 3,
          x = p[a],
          y = p[a + 1],
          z = p[a + 2],
          u = x / R0,
          v = y / R0
        let vx = (x - q[a]) * damp,
          vy = (y - q[a + 1]) * damp,
          vz = (z - q[a + 2]) * damp
        const g = 1 - give
        q[a] = x * g
        q[a + 1] = y * g
        q[a + 2] = z * g

        // the palm bows it: edges away from you, so the print stays outside, with a few random dents

        const dent = Math.sin(u * 5.1 + v * 2.3 + ph[0]) + Math.sin(v * 6.7 - u * 3.1 + ph[1]) + 0.8 * Math.sin(u * 9.3 + ph[2]) * Math.sin(v * 8.1 + ph[3])
        vz += push * (0.9 - 2.8 * (u * u + v * v) + 0.9 * dent) + give * dent2(x, y) * 5.2
        vx += -y * tw * c
        vy += x * tw * c
        p[a] = x * g + vx
        p[a + 1] = y * g + vy
        p[a + 2] = z * g + vz
      }
      for (let k = 0; k < m; k++) {
        const i = ord[k],
          a = ca[i] * 3,
          b = cb[i] * 3
        let dx = p[b] - p[a],
          dy = p[b + 1] - p[a + 1],
          dz = p[b + 2] - p[a + 2]
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4,
          l = cl[i]
        if (cp[i]) {
          if (d >= l && l >= c0[i] * 0.999) continue
          const st = (d - l) / c0[i]
          if (st < -0.1 || st > 0.1) cl[i] = Math.max(c0[i] * 0.16, Math.min(c0[i], l + (d - l) * 0.16))
        }
        const f = ((d - l) / d) * 0.5 * cs[i]
        dx *= f
        dy *= f
        dz *= f
        p[a] += dx
        p[a + 1] += dy
        p[a + 2] += dz
        p[b] -= dx
        p[b + 1] -= dy
        p[b + 2] -= dz
      }
      if (s & 1 && c > 0.18) {
        head.fill(-1)
        for (let i = 0; i < n; i++) {
          const a = i * 3,
            h = hash(Math.floor(p[a] / D), Math.floor(p[a + 1] / D), Math.floor(p[a + 2] / D))
          nxt[i] = head[h]
          head[h] = i
        }
        for (let i = 0; i < n; i++) {
          const a = i * 3,
            X = Math.floor(p[a] / D),
            Y = Math.floor(p[a + 1] / D),
            Z = Math.floor(p[a + 2] / D),
            ci = i % nx,
            ri = (i / nx) | 0
          for (let gx = -1; gx < 2; gx++)
            for (let gy = -1; gy < 2; gy++)
              for (let gz = -1; gz < 2; gz++)
                for (let j = head[hash(X + gx, Y + gy, Z + gz)]; j >= 0; j = nxt[j]) {
                  if (j <= i) continue
                  if (Math.abs((j % nx) - ci) < 2 && Math.abs(((j / nx) | 0) - ri) < 2) continue
                  const b = j * 3
                  let dx = p[b] - p[a],
                    dy = p[b + 1] - p[a + 1],
                    dz = p[b + 2] - p[a + 2]
                  const d2 = dx * dx + dy * dy + dz * dz
                  if (d2 >= D * D || d2 < 1e-6) continue
                  const d = Math.sqrt(d2),
                    f = ((d - D) / d) * 0.36
                  dx *= f
                  dy *= f
                  dz *= f
                  p[a] += dx
                  p[a + 1] += dy
                  p[a + 2] += dz
                  p[b] -= dx
                  p[b + 1] -= dy
                  p[b + 2] -= dz
                }
        }
      }

      // the hand: a closing, slightly uneven grip

      for (let i = 0; i < n; i++) {
        const a = i * 3,
          x = p[a],
          y = p[a + 1],
          z = p[a + 2],
          r = Math.sqrt(x * x + y * y + z * z) || 1,
          g = rad * (1 + 0.1 * c * Math.sin((3 * x) / r + ph[5]) * Math.cos((2.6 * y) / r + ph[6]) + 0.07 * c * Math.sin((5 * z) / r + ph[7]))
        if (r > g) {
          const f = 1 - (1 - g / r) * 0.5
          p[a] = x * f
          p[a + 1] = y * f
          p[a + 2] = z * f
        }
      }
    }
    let mx = 0,
      my = 0,
      mz = 0
    for (let i = 0; i < n; i++) {
      mx += p[i * 3]
      my += p[i * 3 + 1]
      mz += p[i * 3 + 2]
    }
    const k = 0.04 / n
    mx *= k
    my *= k
    mz *= k
    for (let i = 0; i < n; i++) {
      const a = i * 3
      p[a] -= mx
      p[a + 1] -= my
      p[a + 2] -= mz
      q[a] -= mx
      q[a + 1] -= my
      q[a + 2] -= mz
    }
  }
  self.shape = (src) => {
    fine(src, fp, 3)
    const nor = fnor,
      P = fp
    nor.fill(0)
    const I = self.idx
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3,
        b = I[i + 1] * 3,
        c = I[i + 2] * 3,
        ux = P[b] - P[a],
        uy = P[b + 1] - P[a + 1],
        uz = P[b + 2] - P[a + 2],
        vx = P[c] - P[a],
        vy = P[c + 1] - P[a + 1],
        vz = P[c + 2] - P[a + 2],
        x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx
      nor[a] += x
      nor[a + 1] += y
      nor[a + 2] += z
      nor[b] += x
      nor[b + 1] += y
      nor[b + 2] += z
      nor[c] += x
      nor[c + 1] += y
      nor[c + 2] += z
    }
  }
  return self
}

// ---------- drawing ----------

const HEAD = "#version 300 es\nprecision highp float;"
// the light comes from the top left
const LIGHT = `const vec3 L=vec3(-.40,-.66,.636);`
const PLACE = `uniform mat3 uR;uniform vec3 uC;uniform vec2 uV;in vec3 aP;in vec3 aN;in vec2 aU;vec3 world(){return uR*aP+uC;}
vec3 lightS(vec3 w){vec3 X=normalize(cross(vec3(0.,1.,0.),L)),Y=cross(L,X);vec3 d=w-uC;return vec3(dot(d,X),dot(d,Y),dot(d,L));}`

interface Pose {
  rot: Float32Array
  x: number
  y: number
  ext: number
  amt: number
  crease: number
  ball: number
  shadow: number
  lift: number
  paper: number[]
}

const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

function makeStage() {
  const cv = document.createElement("canvas")
  cv.setAttribute("aria-hidden", "true")
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:none"
  const gl = cv.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true })!
  if (!gl) return null
  const prog = (v: string, f: string) => {
    const P = gl.createProgram()!
    for (const [t, s] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ] as const) {
      const o = gl.createShader(t)!
      gl.shaderSource(o, HEAD + s)
      gl.compileShader(o)
      gl.attachShader(P, o)
    }
    ;["aP", "aN", "aU"].forEach((n, i) => gl.bindAttribLocation(P, i, n))
    gl.linkProgram(P)
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P) ?? "shader")
    const u: Record<string, WebGLUniformLocation | null> = {}
    for (let i = 0; i < gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i++) {
      const a = gl.getActiveUniform(P, i)!
      u[a.name] = gl.getUniformLocation(P, a.name)
    }
    return { P, u }
  }
  type Prog = ReturnType<typeof prog>
  const main = prog(
    LIGHT +
      PLACE +
      `uniform float uE;out vec3 vN,vW,vS,vL;out vec2 vU;void main(){vec3 w=world();vN=uR*aN;vW=w;vU=aU;vL=aP;vS=lightS(w)/uE;float k=1600./(1600.-w.z);vec2 s=(w.xy-uV*.5)*k;gl_Position=vec4(s.x/uV.x*2.,-s.y/uV.y*2.,-w.z/2400.,1.);}`,
    LIGHT +
      `in vec3 vN,vW,vS,vL;in vec2 vU;uniform sampler2D uT,uD;uniform highp sampler2DShadow uZ;uniform vec3 uPaper;uniform float uA,uK,uB,uE,uDark,uRad,uPow;uniform vec2 uSize,uDom;out vec4 o;
 float wrap(vec3 n){float d=dot(n,L);return .44+.56*clamp(d*.72+.28,0.,1.);}
 void main(){vec2 rq=abs(vU-.5)*uSize-uSize*.5+uRad;if(uRad>.5){vec2 q=max(rq,0.)/uRad;if(pow(pow(q.x,uPow)+pow(q.y,uPow),1./uPow)>1.)discard;}vec3 dx=dFdx(vW),dy=dFdy(vW),f=normalize(cross(dx,dy));vec3 n=normalize(vN);if(dot(f,n)<0.)f=-f;n=normalize(mix(n,f,.12*uA+.0001));
  bool back=n.z<0.;if(back)n=-n;
  vec2 ux=dFdx(vU),uy=dFdy(vU);float det=ux.x*uy.y-ux.y*uy.x;vec3 T=normalize((dx*uy.y-dy*ux.y)*sign(det)+1e-6),B=normalize((dy*ux.x-dx*uy.x)*sign(det)+1e-6);
  vec3 cr=texture(uD,vU*uSize/uDom).rgb;vec2 d=(cr.rg-.5)*2.;n=normalize(n+(T*d.x+B*d.y)*uK);
  float s=0.;for(int i=-2;i<3;i++)for(int j=-2;j<3;j++)s+=texture(uZ,vec3(vS.xy*.5+.5+vec2(i,j)*.0024,.5-vS.z*.5-.018));s/=25.;
  float lit=wrap(n);float sh=mix(1.,mix(uDark>.5?.74:.86,1.,s),uA);float ao=mix(1.,mix(uDark>.5?.72:.84,1.,smoothstep(.35,.95,length(vL)/uB)),uA);
  float flatL=wrap(vec3(0.,0.,1.));float k=lit/flatL;k=uDark>.5?pow(k,1.35):(k>1.?1.+(k-1.)*.25:pow(k,.92));k*=sh*ao;k*=uDark>.5?1.+cr.b*.26*uK:1.-cr.b*.11*uK;
  // white paper stays white: the more it's crumpled, the more light its folds pass to each other
  if(uDark<.5)k=mix(k,1.,.42*uA);
  vec4 t=texture(uT,vU);vec3 c=back?uPaper*.985:t.rgb;if(back)c=mix(c,t.rgb,.05);if(uDark<.5)c=pow(c,vec3(1.+.9*clamp(1.-k,0.,1.)));
  c*=mix(vec3(k),vec3(pow(k,1.06),pow(k,1.03),pow(k,.97)),.8);o=vec4(min(c,1.),1.);}`,
  )
  const depth = prog(LIGHT + PLACE + `uniform float uE;void main(){vec3 s=lightS(world())/uE;gl_Position=vec4(s.xy,-s.z,1.);}`, `void main(){}`)
  const sil = prog(
    LIGHT + PLACE + `uniform float uE;void main(){vec3 d=uR*aP;vec2 s=(d.xy-L.xy*d.z*.35)/uE;gl_Position=vec4(s.x,s.y,0.,1.);}`,
    `out vec4 o;void main(){o=vec4(1.);}`,
  )
  const quadV = `in vec3 aP;uniform vec2 uV;uniform vec4 uQ;out vec2 vU;void main(){vU=aP.xy*.5+.5;vec2 s=uQ.xy+aP.xy*uQ.zw;gl_Position=vec4(s.x/uV.x*2.-1.,1.-s.y/uV.y*2.,.9,1.);}`
  const shad = prog(
    quadV,
    `in vec2 vU;uniform sampler2D uS;uniform float uO,uBl;uniform vec2 uOff;uniform vec3 uTint;out vec4 o;
 float b(vec2 c,float r,float l){float a=0.;for(int i=0;i<20;i++){float t=float(i)+.5,g=t*2.39996;a+=textureLod(uS,c+vec2(cos(g),sin(g))*sqrt(t/20.)*r,l).r;}return a/20.;}
 void main(){float a=.10*b(vU-uOff*.2,.008,.5)+.22*b(vU-uOff,uBl,3.5);vec2 e=smoothstep(vec2(0.),vec2(.1),vU)*smoothstep(vec2(0.),vec2(.1),1.-vU);a*=uO*e.x*e.y;o=vec4(uTint*a,a);}`,
  )
  // Creases: long straight folds that start and stop, drawn once into a texture of slopes (rg) and ridges (b).
  const crease = prog(
    `in vec3 aP;out vec2 vU;void main(){vU=aP.xy*.5+.5;gl_Position=vec4(aP.xy,0.,1.);}`,
    `in vec2 vU;uniform vec2 uS;out vec4 o;
 vec2 h(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
 float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i).x,h(i+vec2(1.,0.)).x,f.x),mix(h(i+vec2(0.,1.)).x,h(i+vec2(1.,1.)).x,f.x),f.y);}
 void main(){vec2 p=(vU-.5)*uS,g=vec2(0.);float R=length(uS)*.5,rid=0.;
  for(int i=0;i<74;i++){float k=float(i);vec2 q=h(vec2(k,3.7)),e=h(vec2(k,9.1));float a=q.x*6.2832;vec2 n=vec2(cos(a),sin(a));
   float big=i<24?1.:.5;vec2 w=vec2(ns(p/46.+k),ns(p/46.+k+31.))-.5;float d=dot(p+w*7.,n)-(q.y*2.-1.)*R*.92;
   float m=smoothstep(.34,.62,ns(vec2(dot(p,vec2(-n.y,n.x))/(i<24?120.:52.)+k*7.,k)));float s=d/sqrt(d*d+1.1);
   g+=n*s*m*(e.x>.5?1.:-1.)*big*.2*exp(-abs(d)/(i<24?64.:26.));rid=max(rid,m*(i<24?1.:.6)*exp(-d*d/(i<24?1.1:.7)));}
  o=vec4(clamp(g,-1.,1.)*.5+.5,rid,1.);}`,
  )
  // The same creases on a flat sheet: only their light and shade, see-through, to lay over the note's own paper.
  const flat = prog(
    `in vec3 aP;out vec2 vU;void main(){vU=vec2(aP.x,-aP.y)*.5+.5;gl_Position=vec4(aP.xy,0.,1.);}`,
    LIGHT +
      `in vec2 vU;uniform sampler2D uD;uniform float uK,uDark,uLum;out vec4 o;
 float wrap(vec3 n){float d=dot(n,L);return .44+.56*clamp(d*.72+.28,0.,1.);}
 void main(){vec3 cr=texture(uD,vU).rgb;vec2 d=(cr.rg-.5)*2.;vec3 n=normalize(vec3(d*uK,1.));
  float k=wrap(n)/wrap(vec3(0.,0.,1.));k=uDark>.5?pow(k,1.35):(k>1.?1.+(k-1.)*.25:pow(k,.92));k*=uDark>.5?1.+cr.b*.26*uK:1.-cr.b*.11*uK;
  if(k>1.){float a=clamp((k-1.)*uLum/max(.02,1.-uLum),0.,1.);o=vec4(a*step(uLum,.98));}else{float a=1.-k;o=vec4(vec3(.03,.035,.07)*a,a);}}`,
  )

  const buf = () => gl.createBuffer()!
  const vP = buf(),
    vN = buf(),
    vU = buf(),
    vI = buf(),
    vQ = buf()
  gl.bindBuffer(gl.ARRAY_BUFFER, vQ)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW)
  const tex = (w: number, h: number, i: number, f: number, t: number, min: number) => {
    const x = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, x)
    gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null)
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, min],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v)
    return x
  }
  const rgba = (w: number, h: number) => tex(w, h, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR)
  const fbo = (at: number, t: WebGLTexture) => {
    const f = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, t, 0)
    return f
  }
  const ZS = 1024,
    SS = 256,
    DW = 1024,
    DH = 1536
  const zt = tex(ZS, ZS, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  const zf = fbo(gl.DEPTH_ATTACHMENT, zt)
  gl.drawBuffers([gl.NONE])
  const st = rgba(SS, SS),
    sf = fbo(gl.COLOR_ATTACHMENT0, st)
  const dt = rgba(DW, DH),
    df = fbo(gl.COLOR_ATTACHMENT0, dt)
  const pt = rgba(1, 1)
  const an = gl.getExtension("EXT_texture_filter_anisotropic")
  if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8)
  const attr = (b: WebGLBuffer, i: number, s: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, s, gl.FLOAT, false, 0, 0)
  }
  const bare = () => {
    gl.disableVertexAttribArray(1)
    gl.disableVertexAttribArray(2)
  }
  const quad = () => {
    bare()
    attr(vQ, 0, 3)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  const bind = (list: [WebGLTexture, WebGLUniformLocation | null][]) => {
    list.forEach(([t, u], i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.uniform1i(u, i)
    })
    gl.activeTexture(gl.TEXTURE0)
  }
  let count = 0
  let size = [1, 1],
    dom = [1, 1]
  const stage = {
    cv,
    lost: () => gl.isContextLost(),
    /** The window without its scrollbars, which is what the canvas covers. */
    width: () => cv.clientWidth || document.documentElement.clientWidth,
    height: () => cv.clientHeight || innerHeight,
    open(z: number) {
      if (!cv.isConnected) document.body.append(cv)
      cv.style.zIndex = String(z)
      cv.style.display = "block"
      const d = Math.min(2, devicePixelRatio || 1)
      cv.width = Math.round(stage.width() * d)
      cv.height = Math.round(stage.height() * d)
    },
    /** Off the page and down to one pixel, so nothing is held while nothing plays. */
    shut() {
      cv.remove()
      cv.width = cv.height = 1
    },
    load(S: Sheet, w: number, h: number, picture: HTMLCanvasElement) {
      size = [w, h]
      gl.bindBuffer(gl.ARRAY_BUFFER, vU)
      gl.bufferData(gl.ARRAY_BUFFER, S.uv, gl.STATIC_DRAW)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, vI)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, S.idx, gl.STATIC_DRAW)
      count = S.idx.length
      gl.bindTexture(gl.TEXTURE_2D, pt)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
      gl.generateMipmap(gl.TEXTURE_2D)
    },
    crease(w: number) {
      if (dom[0] === w) return
      dom = [w, w * TALL]
      gl.bindFramebuffer(gl.FRAMEBUFFER, df)
      gl.viewport(0, 0, DW, DH)
      gl.disable(gl.DEPTH_TEST)
      gl.disable(gl.BLEND)
      gl.useProgram(crease.P)
      gl.uniform2f(crease.u.uS, dom[0], dom[1])
      quad()
      gl.bindTexture(gl.TEXTURE_2D, dt)
      gl.generateMipmap(gl.TEXTURE_2D)
    },
    /** The creases alone, as a see-through picture. */
    flat(paper: number[]) {
      const d = Math.min(2, devicePixelRatio || 1)
      cv.width = Math.round(dom[0] * d)
      cv.height = Math.round(dom[1] * d)
      stage.clear()
      gl.viewport(0, 0, cv.width, cv.height)
      gl.disable(gl.DEPTH_TEST)
      gl.disable(gl.BLEND)
      gl.useProgram(flat.P)
      bind([[dt, flat.u.uD]])
      gl.uniform1f(flat.u.uK, REST)
      gl.uniform1f(flat.u.uLum, lum(paper))
      gl.uniform1f(flat.u.uDark, lum(paper) < 0.4 ? 1 : 0)
      quad()
      const out = document.createElement("canvas")
      out.width = cv.width
      out.height = cv.height
      out.getContext("2d")!.drawImage(cv, 0, 0)
      return out
    },
    clear() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    },
    draw(S: Sheet, points: Float32Array, o: Pose) {
      const vw = stage.width(),
        vh = stage.height(),
        dark = lum(o.paper) < 0.4
      S.shape(points)
      gl.bindBuffer(gl.ARRAY_BUFFER, vP)
      gl.bufferData(gl.ARRAY_BUFFER, S.fp, gl.DYNAMIC_DRAW)
      gl.bindBuffer(gl.ARRAY_BUFFER, vN)
      gl.bufferData(gl.ARRAY_BUFFER, S.nor, gl.DYNAMIC_DRAW)
      const set = (g: Prog) => {
        gl.useProgram(g.P)
        attr(vP, 0, 3)
        if (g === main) {
          attr(vN, 1, 3)
          attr(vU, 2, 2)
        } else bare()
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, vI)
        gl.uniformMatrix3fv(g.u.uR, false, o.rot)
        if (g.u.uC) gl.uniform3f(g.u.uC, o.x, o.y, 0)
        if (g.u.uV) gl.uniform2f(g.u.uV, vw, vh)
        if (g.u.uE) gl.uniform1f(g.u.uE, o.ext)
      }
      const tris = () => gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
      // what the light sees, for the shadows paper casts on itself
      gl.disable(gl.BLEND)
      gl.enable(gl.DEPTH_TEST)
      gl.bindFramebuffer(gl.FRAMEBUFFER, zf)
      gl.viewport(0, 0, ZS, ZS)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      set(depth)
      tris()
      // its outline, blurred into the shadow on the page
      gl.disable(gl.DEPTH_TEST)
      gl.bindFramebuffer(gl.FRAMEBUFFER, sf)
      gl.viewport(0, 0, SS, SS)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      set(sil)
      tris()
      gl.bindTexture(gl.TEXTURE_2D, st)
      gl.generateMipmap(gl.TEXTURE_2D)
      stage.clear()
      gl.viewport(0, 0, cv.width, cv.height)
      if (o.shadow > 0) {
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.useProgram(shad.P)
        bind([[st, shad.u.uS]])
        gl.uniform2f(shad.u.uV, vw, vh)
        gl.uniform4f(shad.u.uQ, o.x, o.y, o.ext, o.ext)
        // on a light page the shadow falls straight down, so none of it shows above the ball
        if (dark) gl.uniform2f(shad.u.uOff, (o.lift * 0.25) / o.ext, (11 + o.lift * 0.5) / o.ext / 2)
        else gl.uniform2f(shad.u.uOff, 0, (12 + o.lift * 0.75) / o.ext / 2)
        gl.uniform1f(shad.u.uBl, (9 + o.lift * 0.32) / o.ext)
        gl.uniform1f(shad.u.uO, o.shadow * (dark ? 1.9 : 1))
        gl.uniform3f(shad.u.uTint, dark ? 0 : 0.08, dark ? 0 : 0.085, dark ? 0 : 0.115)
        quad()
        gl.disable(gl.BLEND)
      }
      gl.enable(gl.DEPTH_TEST)
      set(main)
      bind([
        [pt, main.u.uT],
        [dt, main.u.uD],
        [zt, main.u.uZ],
      ])
      gl.uniform3f(main.u.uPaper, o.paper[0], o.paper[1], o.paper[2])
      gl.uniform1f(main.u.uA, o.amt)
      gl.uniform1f(main.u.uK, o.crease)
      gl.uniform1f(main.u.uB, o.ball)
      gl.uniform1f(main.u.uDark, dark ? 1 : 0)
      gl.uniform1f(main.u.uRad, radius)
      gl.uniform1f(main.u.uPow, smooth ? 4 : 2)
      gl.uniform2f(main.u.uSize, size[0], size[1])
      gl.uniform2f(main.u.uDom, dom[0], dom[1])
      tris()
    },
    free() {
      stage.shut()
      gl.getExtension("WEBGL_lose_context")?.loseContext()
    },
  }
  let radius = 0
  let smooth = false
  return Object.assign(stage, { round: (r: number, s: boolean) => void ((radius = r), (smooth = s)) })
}

// ---------- the note as a picture ----------

let dot: CanvasRenderingContext2D | null = null
/** Any CSS colour as 0 to 1 red, green and blue. */
function rgb(color: string) {
  dot ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  if (!dot) return [1, 1, 1]
  dot.clearRect(0, 0, 1, 1)
  dot.fillStyle = color
  dot.fillRect(0, 0, 1, 1)
  return [...dot.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255)
}

/** How much bigger the note is drawn than it was laid out, inside a scaled parent. */
const scaleOf = (node: HTMLElement) => node.getBoundingClientRect().width / (node.offsetWidth || 1)

/** Whether a box has smooth corners (corner-shape: squircle), not round ones. */
const smoothed = (s: CSSStyleDeclaration) => /squircle|superellipse\(2\)/.test(s.getPropertyValue("corner-shape") || s.getPropertyValue("corner-top-left-shape"))

/** A box with its corners as the browser draws them: a squircle is |x|^4 + |y|^4 = 1. */
function corners(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number, smooth: boolean) {
  r = Math.min(r, w / 2, h / 2)
  if (!smooth || r < 1) return x.roundRect(l, t, w, h, r)
  for (const [cx, cy, from] of [[l + w - r, t + r, -1], [l + w - r, t + h - r, 0], [l + r, t + h - r, 1], [l + r, t + r, 2]]) {
    for (let i = 0; i <= 12; i++) {
      const a = ((from + i / 12) * Math.PI) / 2
      const [c, s] = [Math.cos(a), Math.sin(a)]
      x.lineTo(cx + r * Math.sign(c) * Math.sqrt(Math.abs(c)), cy + r * Math.sign(s) * Math.sqrt(Math.abs(s)))
    }
  }
  x.closePath()
}

/** The note's paper, buttons, boxes, icons and words, each drawn where the browser put it. */
function picture(node: HTMLElement) {
  node.setAttribute("data-still", "")
  // a button halfway to ink, or words halfway out, go to where they were heading
  for (const a of node.getAnimations({ subtree: true })) if (a instanceof CSSTransition) a.finish()
  const b = node.getBoundingClientRect()
  const z = scaleOf(node)
  const k = Math.min(3, 2048 / b.height)
  const c = document.createElement("canvas")
  c.width = Math.round(b.width * k)
  c.height = Math.round(b.height * k)
  const x = c.getContext("2d")!
  x.scale(k * z, k * z)
  x.fillStyle = getComputedStyle(node).backgroundColor
  x.fillRect(0, 0, b.width / z, b.height / z)
  const at = (r: DOMRect) => [(r.x - b.x) / z, (r.y - b.y) / z, r.width / z, r.height / z] as const
  // left out: whatever is folded away inside the note right now
  const shut = (el: Element) => {
    const at = el.closest("[inert]")
    return !!at && at !== node && node.contains(at)
  }
  const gone = (el: Element) => shut(el) || !!el.closest("[aria-hidden=true]")
  for (const el of node.querySelectorAll("button,input")) {
    if (gone(el)) continue
    const s = getComputedStyle(el)
    const line = parseFloat(s.borderTopWidth) || 0
    const [l, t, w, h] = at(el.getBoundingClientRect())
    x.globalAlpha = +s.opacity
    x.beginPath()
    corners(x, l + line / 2, t + line / 2, w - line, h - line, Math.max(0, parseFloat(s.borderTopLeftRadius) - line / 2 || 0), smoothed(s))
    x.fillStyle = s.backgroundColor
    x.fill()
    if (line) {
      x.lineWidth = line
      x.strokeStyle = s.borderTopColor
      x.stroke()
    }
  }
  for (const el of node.querySelectorAll("svg")) {
    const s = getComputedStyle(el)
    if (shut(el) || +s.opacity < 0.5) continue
    const [l, t, w, h] = at(el.getBoundingClientRect())
    const box = el.viewBox.baseVal
    x.save()
    x.translate(l + w / 2, t + h / 2)
    x.rotate(((parseFloat(s.rotate) || 0) * Math.PI) / 180)
    x.scale(w / box.width, h / box.height)
    x.translate(-box.width / 2, -box.height / 2)
    x.fillStyle = s.color
    x.globalAlpha = 1
    for (const p of el.querySelectorAll("path")) x.fill(new Path2D(p.getAttribute("d") ?? ""), "evenodd")
    x.restore()
  }
  const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  x.globalAlpha = 1
  x.textBaseline = "alphabetic"
  for (let t = walk.nextNode() as Text | null; t; t = walk.nextNode() as Text | null) {
    const el = t.parentElement
    if (!el || el.tagName === "STYLE" || gone(el)) continue
    const s = getComputedStyle(el)
    x.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
    if ("letterSpacing" in x) x.letterSpacing = s.letterSpacing === "normal" ? "0px" : s.letterSpacing
    x.fillStyle = s.color
    const m = x.measureText("x")
    const up = m.fontBoundingBoxAscent,
      down = m.fontBoundingBoxDescent
    let line = "",
      top: number | null = null,
      left = 0,
      high = 0
    const put = () => {
      const words = line.trimEnd()
      if (!words || top === null) return
      const base = top + (high - up - down) / 2 + up
      x.fillText(words, left, base)
      if (s.textDecorationLine.includes("underline")) {
        x.globalAlpha = 0.3
        x.fillRect(left, base + 3, x.measureText(words).width, 1)
        x.globalAlpha = 1
      }
    }
    for (const part of t.data.matchAll(/\S+\s*/g)) {
      range.setStart(t, part.index)
      range.setEnd(t, part.index + part[0].trimEnd().length)
      const r = range.getClientRects()[0]
      if (!r) continue
      const [l, y, , h] = at(r)
      if (top === null || Math.abs(y - top) > 4) {
        put()
        line = ""
        top = y
        left = l
        high = h
      }
      line += part[0]
    }
    put()
  }
  node.removeAttribute("data-still")
  return c
}

// ---------- sound: dry paper, in small grains that follow the hand ----------

let ac: AudioContext | null = null
let bus: GainNode | null = null
let noise: AudioBuffer | null = null
/** Wakes the sound up. Call it as the button goes down, so nothing waits when it is let go. */
export function wakePaper() {
  try {
    ac ??= new AudioContext()
    if (ac.state === "suspended") void ac.resume().catch(() => {})
    if (!bus) {
      bus = ac.createGain()
      bus.gain.value = 0.5
      bus.connect(ac.destination)
      noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate)
      const d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    return ac
  } catch {
    return null
  }
}
function grain(at: number, freq: number, len: number, level: number, q = 1.4) {
  if (!ac || !bus) return
  const s = ac.createBufferSource(),
    b = ac.createBiquadFilter(),
    g = ac.createGain()
  s.buffer = noise
  b.type = "bandpass"
  b.frequency.value = freq
  b.Q.value = q
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(level, at + 0.0015)
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  s.connect(b).connect(g).connect(bus)
  s.start(at, Math.random() * 0.4, len + 0.02)
}
function crinkle(len: number, level = 1) {
  const c = wakePaper()
  if (!c) return
  const t = c.currentTime + 0.01
  for (let i = 0; i < 120; i++) {
    const u = Math.random()
    if (Math.random() > Math.exp(-(((u - 0.24) / 0.16) ** 2)) + 0.8 * Math.exp(-(((u - 0.74) / 0.14) ** 2))) continue
    grain(t + u * len, 1400 + Math.random() ** 1.6 * 5200, 0.006 + Math.random() * 0.03, level * (0.02 + Math.random() ** 3 * 0.16), 0.8 + Math.random() * 2)
  }
}
function tap(level: number) {
  const c = wakePaper()
  if (!c) return
  for (let i = 0; i < 5; i++) grain(c.currentTime + i * 0.004 * Math.random(), 500 + Math.random() * 1800, 0.03 + Math.random() * 0.03, level * 0.12)
}
/** A pencil tick, for the boxes. */
export function tickPaper(on: boolean) {
  const c = wakePaper()
  if (!c) return
  for (let i = 0; i < 4; i++) grain(c.currentTime + i * 0.006, (on ? 2600 : 1900) + Math.random() * 900, 0.018, 0.07, 1.2)
}

// ---------- the story ----------

const turn = (a: number, b: number) => {
  const c = Math.cos(a),
    s = Math.sin(a),
    d = Math.cos(b),
    e = Math.sin(b)
  return new Float32Array([c * d, s * d, -e, -s, c, 0, c * e, s * e, d])
}

export class Crumple {
  private stage: ReturnType<typeof makeStage> | undefined
  private sheet: Sheet | null = null
  private key = ""
  private seed = 0
  private frames: Float32Array[] = []
  private info: [number, number][] = []
  private creases: Creases | null = null
  private raf = 0
  private playing = false
  private creased = false
  private creaseKey = ""
  private dead = false

  /** The graphics, made on first use. Null where WebGL 2 is missing or was taken away. */
  private get gfx() {
    if (this.stage === undefined) {
      try {
        this.stage = makeStage()
      } catch {
        this.stage = null
      }
    }
    return this.stage && !this.stage.lost() ? this.stage : null
  }

  private cut(node: HTMLElement) {
    const b = node.getBoundingClientRect()
    const key = `${b.width.toFixed(1)}x${b.height.toFixed(1)}/${this.seed}`
    if (this.sheet && this.key === key) return
    this.sheet = makeSheet(b.width, b.height, SEEDS[this.seed % SEEDS.length])
    this.key = key
    this.frames = [this.sheet.p.slice()]
    this.info = [[this.sheet.rad, 0]]
    this.gfx?.crease(b.width)
  }

  private next() {
    const S = this.sheet!
    S.step()
    this.frames.push(S.p.slice())
    this.info.push([S.rad, S.amt])
  }

  /** Works the crumple out for the note as it stands now, a few steps in each idle moment. */
  ahead(node: HTMLElement) {
    if (this.playing || !node.offsetWidth || !this.gfx) return
    const was = this.sheet
    this.cut(node)
    if (was === this.sheet) return
    const mine = this.sheet
    const idle = (f: (left: () => number) => void) =>
      typeof requestIdleCallback === "function" ? requestIdleCallback((d) => f(() => d.timeRemaining()), { timeout: 1200 }) : setTimeout(() => f(() => 6), 30)
    const go = (left: () => number) => {
      if (this.dead || this.playing || this.sheet !== mine) return
      const t = performance.now()
      do this.next()
      while (this.frames.length < LAST && performance.now() - t < Math.min(12, left()))
      if (this.frames.length < LAST) idle(go)
      else if (node.isConnected) this.warm(node)
    }
    idle(go)
  }

  /** One unseen drawing, so the first real one doesn't wait for the graphics, and the creases as a picture. */
  private warm(node: HTMLElement) {
    const gfx = this.gfx
    if (!gfx) return
    const b = node.getBoundingClientRect()
    const paper = rgb(getComputedStyle(node).backgroundColor)
    gfx.load(this.sheet!, b.width, b.height, picture(node))
    gfx.cv.width = gfx.cv.height = 64
    gfx.draw(this.sheet!, this.frames[0], this.pose(b.x, b.y, 0, 0, this.sheet!.rad, paper))
    const z = scaleOf(node)
    const key = `${b.width.toFixed(1)} ${paper.join()}`
    if (key === this.creaseKey) return gfx.shut()
    this.creaseKey = key
    gfx.flat(paper).toBlob((blob) => {
      if (!blob || this.dead) return
      if (this.creases) URL.revokeObjectURL(this.creases.url)
      this.creases = { url: URL.createObjectURL(blob), width: b.width / z, height: (b.width * TALL) / z }
    })
    gfx.shut()
  }

  private pose(x: number, y: number, a: number, amt: number, rad: number, paper: number[]): Pose {
    const ball = this.sheet!.ball
    return {
      rot: turn(a, a * 0.35),
      x,
      y,
      ext: Math.max(rad * 1.45, ball * 2.4),
      amt,
      crease: mix(this.creased ? REST : 0, DEEP, amt),
      ball: ball * 1.1,
      shadow: 1,
      lift: 26,
      paper,
    }
  }

  private start(node: HTMLElement, o: CrumpleOptions) {
    const gfx = this.gfx!
    const b = node.getBoundingClientRect()
    const cut = getComputedStyle(node)
    gfx.round(Math.min((parseFloat(cut.borderTopLeftRadius) || 0) * scaleOf(node), b.height / 2), smoothed(cut))
    gfx.open(o.zIndex ?? 1000)
    gfx.load(this.sheet!, b.width, b.height, picture(node))
    this.playing = true
    return { gfx, cx: b.x + b.width / 2, cy: b.y + b.height / 2, b, paper: rgb(getComputedStyle(node).backgroundColor) }
  }

  /** Crumples the note and rolls it off. False when it can't, so the caller can fade instead. */
  leave(node: HTMLElement, o: CrumpleOptions = {}) {
    if (this.playing || !this.gfx) return false
    this.cut(node)
    const { gfx, cx, cy, paper } = this.start(node, o)
    const S = this.sheet!
    const dir = cx < gfx.width() / 2 - 1 ? -1 : 1
    let k = 0,
      t = 0,
      x = cx,
      y = cy,
      vx = 0,
      vy = 0,
      a = 0,
      w = 0,
      bob = 0,
      loose = false
    let [rad, amt] = this.info[0]
    // one step of the whole thing, at 120 steps a second
    const tick = () => {
      t += TICK
      if (k < LAST - 1) {
        k++
        while (this.frames.length <= k) this.next()
        ;[rad, amt] = this.info[k]
      }
      if (!loose) {
        const u = ease(0.08, HOLD, t)
        y = cy - 26 * u
        x = cx + dir * 6 * u
        a = dir * 0.28 * u
        if (t >= HOLD) {
          loose = true
          vy = -430
          vx = dir * 210
          w = dir * 3.4
        }
        return false
      }
      const floor = gfx.height() - rad * 0.97
      vy += 2900 * TICK
      y += vy * TICK
      x += vx * TICK
      a += w * TICK
      if (y > floor && vy > 0) {
        if (vy > 90) {
          if (o.sound) tap(clamp(vy / 900))
          vy *= -0.34
          vx += dir * 70
        } else vy = 0
        w = mix(w, vx / S.ball, 0.7)
      }
      y = Math.min(y, floor)
      if (y >= floor - 0.5) {
        vx = mix(vx, dir * 460, 0.02)
        w = mix(w, vx / S.ball, 0.2)
        // it isn't quite round, so it lopes as it rolls
        bob = Math.abs(Math.sin(a * 1.5)) * -2.2
      } else bob = 0
      return x < -S.ball * 1.6 || x > gfx.width() + S.ball * 1.6
    }
    const show = () => gfx.draw(S, this.frames[k], { ...this.pose(x, y + bob, a, amt, rad, paper), shadow: ease(0, 0.14, t), lift: 26 * ease(0, 0.5, t) })
    show()
    o.onCover?.()
    if (o.sound) crinkle(HOLD / (o.speed || 1))
    let last = performance.now(),
      owed = 0
    const frame = (now: number) => {
      owed += Math.min(0.034, (now - last) / 1000) * (o.speed || 1)
      last = now
      let out = false
      while (owed >= TICK && !out) {
        owed -= TICK
        out = tick()
      }
      if (!out) {
        show()
        this.raf = requestAnimationFrame(frame)
        return
      }
      gfx.shut()
      this.playing = false
      o.onDone?.()
    }
    this.raf = requestAnimationFrame(frame)
    return true
  }

  /**
   * Rolls the ball back in and smooths it out over the note, which waits hidden in its place. Only after a leave, at the
   * same size. Returns false when it can't; onDone gets the creases to leave on the paper.
   */
  back(node: HTMLElement, o: Omit<CrumpleOptions, "onDone"> & { onDone?: (creases: Creases | null) => void } = {}) {
    if (this.playing || !this.gfx || !this.sheet || this.frames.length < LAST) return false
    const r = node.getBoundingClientRect()
    if (this.key !== `${r.width.toFixed(1)}x${r.height.toFixed(1)}/${this.seed}`) return false
    const { gfx, cx, cy, b, paper } = this.start(node, o as CrumpleOptions)
    const S = this.sheet
    const held = Math.round(HOLD / TICK)
    const ball = this.frames[LAST - 1]
    const points = new Float32Array(ball.length)
    const floor = gfx.height() - this.info[LAST - 1][0] * 0.97
    const from = cx < gfx.width() / 2 - 1 ? -S.ball * 1.6 : gfx.width() + S.ball * 1.6
    const roll = 0.42,
      open = 0.56
    const t0 = performance.now()
    let heard = false,
      near = false
    const frame = (now: number) => {
      const s = (Math.max(0, now - t0) / 1000) * (o.speed || 1)
      const r = clamp(s / roll)
      const u = clamp((s - roll * 0.72) / open)
      const e = 1 - (1 - u) ** 3
      const at = (1 - e) * held
      const i = Math.min(held - 1, at | 0)
      const A = this.frames[i],
        B = this.frames[i + 1]
      const first = ease(0, 0.12, u)
      if (u > 0 && !heard) {
        heard = true
        if (o.sound) crinkle(0.45, 0.7)
      }
      for (let j = 0; j < points.length; j++) points[j] = mix(ball[j], A[j] + (B[j] - A[j]) * (at - i), first)
      const lift = ease(0, 0.62, u)
      const x = mix(from, cx, 1 - (1 - r) ** 2)
      const y = mix(floor, cy, lift) - Math.sin(lift * Math.PI) * 18
      const amt = 1 - ease(0.1, 0.95, u)
      gfx.draw(S, points, {
        ...this.pose(x, y, mix((x - cx) / S.ball, 0, first), amt, mix(S.ball, Math.hypot(b.width, b.height) / 2, e), paper),
        crease: mix(REST, DEEP, amt),
        shadow: 1 - ease(0.72, 1, u),
        lift: 26 * (1 - ease(0.5, 1, u)),
      })
      if (u > 0.7 && !near) {
        near = true
        o.onCover?.()
      }
      if (u < 1) {
        this.raf = requestAnimationFrame(frame)
        return
      }
      this.playing = false
      this.creased = !!this.creases
      this.seed++
      o.onDone?.(this.creases)
      // the note paints under it first, then the drawing goes
      requestAnimationFrame(() => {
        if (!this.playing) gfx.shut()
      })
    }
    this.raf = requestAnimationFrame(frame)
    return true
  }

  free() {
    this.dead = true
    cancelAnimationFrame(this.raf)
    if (this.creases) URL.revokeObjectURL(this.creases.url)
    this.stage?.free()
  }
}
