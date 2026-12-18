// The graphics, in WebGL 2: the sheet with its two sides, and the shadow it throws on itself and on the page.
import type { Paper } from "./paper"

export interface Scene {
  /** The canvas's box: left, top, width, height, in the layer's px. */
  area: [number, number, number, number]
  /** Canvas px per layer px. */
  k: number
  /** The sheet's size. */
  w: number
  h: number
  dark: boolean
  /** How strong the shadow on the page is, 1 default. */
  shadow: number
  /** A light over the pointer: where, and how high. 0 high is off. */
  lamp: [number, number, number]
}

export interface Stage {
  /** The two pictures, or one of them. */
  load(front: HTMLCanvasElement | null, back: HTMLCanvasElement | null): void
  /** A part of the front that has been written on. */
  patch(part: HTMLCanvasElement, x: number, y: number): void
  cut(paper: Paper): void
  draw(paper: Paper, s: Scene): void
  free(): void
}

const THROW = "const vec2 O=vec2(.2,.42);const float TOP=360.;"

const DEPTH = [
  `in vec3 p;uniform vec4 B;${THROW}void main(){vec2 s=(p.xy+p.z*O-B.xy)/B.zw;gl_Position=vec4(s*2.-1.,1.-2.*clamp(p.z/TOP,0.,1.),1.);}`,
  `out vec4 o;void main(){o=vec4(1);}`,
]

// how much light is kept from a point: look for paper above it, then blur by how far above that paper is
const SHADE = `${THROW}uniform highp sampler2D S;uniform vec4 B;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float high(vec2 q){return (1.-texture(S,(q-B.xy)/B.zw).r)*TOP;}
float shade(vec3 w,float bias,float lo){vec2 s=w.xy+w.z*O;float a=ign(gl_FragCoord.xy)*6.2831853,n=0.,h=0.;
for(int i=0;i<9;i++){float r=sqrt((float(i)+.5)/9.)*34.,t=a+float(i)*2.39996;float z=high(s+vec2(cos(t),sin(t))*r)-w.z;if(z>bias){n++;h+=z;}}
if(n<.5)return 0.;h/=n;float R=clamp(h*.24,lo,46.),k=0.,f=mix(1.,.42,smoothstep(0.,230.,h));if(n>8.5&&R<20.)return f;
for(int i=0;i<18;i++){float r=sqrt((float(i)+.5)/18.)*R,t=a+float(i)*2.39996;if(high(s+vec2(cos(t),sin(t))*r)-w.z>bias)k++;}
return k/18.*f;}`

const FLOOR = [
  `in vec3 p;out vec2 W;uniform vec2 V,U;void main(){W=U+p.xy*V;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,.999,1.);}`,
  `in vec2 W;out vec4 o;uniform vec4 Q;${SHADE}
void main(){float a=ign(gl_FragCoord.xy+7.)*6.2831853,n=0.,c=0.;
// three lights: the lamp's own shadow, the wide dimness round a sheet that lies close, and the dark line where it touches
float k=shade(vec3(W,0.),.5,8.)*.5;
for(int i=0;i<20;i++){float r=sqrt((float(i)+.5)/20.),t=a+float(i)*2.39996;vec2 d=vec2(cos(t),sin(t))*r;n+=step(.6,high(W+vec2(0.,-12.)+d*38.));c+=step(.6,high(W+vec2(0.,-1.5)+d*5.));}
n/=20.;c/=20.;k=1.-(1.-k)*(1.-n*n*.4)*(1.-c*.18);k*=Q.a;o=vec4(Q.rgb*k,k);}`,
]

// seen from a little below, so a standing panel shows its face and a folded stack its edges
const FACE = [
  `in vec3 p;in vec3 n;in vec3 t;uniform vec2 V,U,C;out vec3 N;out vec2 T;out vec3 P;
void main(){N=n;T=t.xy;P=p;float w=(1900.-p.z)/1900.;vec2 s=(vec2(p.x,p.y-p.z*.3)-C)/w+C-U;gl_Position=vec4(s.x/V.x*2.-1.,1.-s.y/V.y*2.,-p.z/2000.,1.);}`,
  `in vec3 N;in vec2 T;in vec3 P;out vec4 o;uniform sampler2D A,E;uniform float D;uniform vec3 G;uniform vec2 Z;${SHADE}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec3 n=normalize(N);bool back=n.z<0.;vec4 c=back?texture(E,T,-.8):texture(A,T,-.8);if(back)n=-n;
float lum=dot(c.rgb,vec3(.333)),gloss=back?clamp((1.-c.a)*5.,0.,1.):0.;vec3 L=normalize(vec3(-.3,-.5,.95));float d=dot(n,L)/L.z-1.;
// matt stock: it dims a little as it turns away and hardly brightens; in the dark it goes deeper
float e=clamp(d,-.95,mix(.4,.035,smoothstep(.1,.8,lum)));c.rgb*=1.+(e<0.?e*mix(.2,.5,D):e);
// seen on its edge the sheet is the colour of its margin, not of the cover printed behind it
if(back)c.rgb=mix(texture(A,vec2(.004)).rgb*mix(.9,1.,D),c.rgb,max(D,smoothstep(.12,.42,n.z)));
// the fibre of the sheet, felt more than seen
vec2 g=T*Z;c.rgb+=(hash(floor(g*1.4))+hash(floor(g*.7+9.))-1.)*.008;
// varnish: it answers the lamp overhead and the pointer passing over it
vec3 I=normalize(vec3(0.,-.29,1.)),H=normalize(L+I);float s=pow(max(dot(n,H),0.),30.)*.5;
if(G.z>0.){vec3 J=normalize(G-P);s+=pow(max(dot(n,normalize(J+I)),0.),60.)*1.1*min(G.z/120.,1.);}
vec2 b=min(g,Z-g);c.rgb*=1.-(1.-smoothstep(0.,1.,min(b.x,b.y)))*mix(.1,-.35,D);c.rgb+=s*(gloss*mix(.2,-.05,D)+(back?.012*(1.-D):0.));
float k=shade(P,3.+3.*(1.-n.z),1.4);c.rgb*=1.-k*mix(back?.2:.12,.46,D);o=vec4(c.rgb,1.);}`,
]

const SM = 1024

export function makeStage(cv: HTMLCanvasElement): Stage | null {
  const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: "high-performance" })
  if (!gl) return null
  const program = (sources: string[]) => {
    const p = gl.createProgram()!
    sources.forEach((src, i) => {
      const o = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!
      gl.shaderSource(o, `#version 300 es\nprecision highp float;\n${src}`)
      gl.compileShader(o)
      gl.attachShader(p, o)
    })
    ;["p", "n", "t"].forEach((a, i) => gl.bindAttribLocation(p, i, a))
    gl.linkProgram(p)
    const u: Record<string, WebGLUniformLocation | null> = {}
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i)!.name
      u[name] = gl.getUniformLocation(p, name)
    }
    return { p, u, ok: !!gl.getProgramParameter(p, gl.LINK_STATUS) }
  }
  const [depth, floor, face] = [DEPTH, FLOOR, FACE].map(program)
  if (!depth.ok || !floor.ok || !face.ok) return null

  const quad = gl.createVertexArray()
  gl.bindVertexArray(quad)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
  const mesh = gl.createVertexArray()
  gl.bindVertexArray(mesh)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())

  // the sheet as the light sees it
  gl.activeTexture(gl.TEXTURE2)
  const map = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, map)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const fb = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)

  const sharp = gl.getExtension("EXT_texture_filter_anisotropic")
  const tex = [0, 1].map((i) => {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8)
    return t
  })
  const use = (i: number) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, tex[i])
  }
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  let count = 0

  return {
    load(front, back) {
      ;[front, back].forEach((c, i) => {
        if (!c) return
        use(i)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
        gl.generateMipmap(gl.TEXTURE_2D)
      })
    },
    patch(part, x, y) {
      use(0)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, part)
      gl.generateMipmap(gl.TEXTURE_2D)
    },
    cut(paper) {
      gl.bindVertexArray(mesh)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, paper.index, gl.STATIC_DRAW)
      count = paper.index.length
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, paper.data.byteLength, gl.DYNAMIC_DRAW)
    },
    draw(paper, s) {
      const [ax, ay, aw, ah] = s.area
      const W = Math.round(aw * s.k)
      const H = Math.round(ah * s.k)
      if (cv.width !== W || cv.height !== H) {
        cv.width = W
        cv.height = H
      }
      const box = paper.ray
      gl.bindVertexArray(mesh)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, paper.data)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.viewport(0, 0, SM, SM)
      gl.enable(gl.DEPTH_TEST)
      gl.disable(gl.BLEND)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.useProgram(depth.p)
      gl.uniform4f(depth.u.B, ...box)
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)

      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, W, H)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      const shared = (u: typeof face.u) => {
        gl.uniform1i(u.S, 2)
        gl.uniform4f(u.B, ...box)
        gl.uniform2f(u.V, aw, ah)
        gl.uniform2f(u.U, ax, ay)
      }
      gl.useProgram(face.p)
      shared(face.u)
      gl.uniform2f(face.u.C, ...paper.eye)
      gl.uniform1i(face.u.A, 0)
      gl.uniform1i(face.u.E, 1)
      gl.uniform1f(face.u.D, s.dark ? 1 : 0)
      gl.uniform3f(face.u.G, ...s.lamp)
      gl.uniform2f(face.u.Z, s.w, s.h)
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)

      // the page's shadow goes last and only where no paper is, so nothing is worked out twice
      gl.enable(gl.BLEND)
      gl.useProgram(floor.p)
      shared(floor.u)
      if (s.dark) gl.uniform4f(floor.u.Q, 0, 0, 0, Math.min(1, 0.6 * s.shadow))
      else gl.uniform4f(floor.u.Q, 16 / 255, 16 / 255, 24 / 255, Math.min(1, 0.26 * s.shadow))
      gl.bindVertexArray(quad)
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(Math.floor((box[0] - ax) * s.k), Math.floor(H - (box[1] - ay + box[3]) * s.k), Math.ceil(box[2] * s.k), Math.ceil(box[3] * s.k))
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.disable(gl.SCISSOR_TEST)
    },
    free() {
      gl.getExtension("WEBGL_lose_context")?.loseContext()
    },
  }
}
