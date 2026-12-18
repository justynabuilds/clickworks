// GLSL for the two fire layers. Kept as strings so the engine stays DOM-free.

export const FULLSCREEN_VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"

/**
 * The page burn. The front is the same sum of waves as the clip in engine.ts (WAVES), so the charred band always sits on the hole's edge.
 * uMode 0: burning to dark: scorch ahead, a charred band, embers and a glow spilling inward.
 * uMode 1: light coming back: the dark thins out in a soft feathered edge.
 * uAsh is the dark page colour, so the char melts into whatever the site's dark theme uses.
 */
export const BURN_FS = `precision highp float;
uniform vec2 uRes; uniform float uDpr; uniform vec2 uO; uniform float uR, uAmp, uTime, uMode;
uniform float uK[7]; uniform float uP[7]; uniform float uS[7]; uniform vec3 uAsh;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vnoise(p);p=p*2.03+vec2(17.1,9.7);a*=.5;}return v;}
float front(float a){float n=0.,w=0.;for(int j=0;j<7;j++){float wt=1./(float(j)+1.4);n+=sin(a*uK[j]+uP[j]+uTime*uS[j])*wt;w+=wt;}return max(0.,uR+uAmp*n/w);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  vec2 d=p-uO; float a=atan(d.y,d.x); if(a<0.) a+=6.2831853;
  float s=length(d)-front(a);
  float big=fbm(p*.018+vec2(uTime*.05,0.));
  float fine=fbm(p*.11+vec2(0.,-uTime*.6));
  vec4 c=vec4(0.);
  if(uMode<.5){
    float sd=s+(big-.5)*14.+(fine-.5)*6.;
    float reach=30.+56.*big;
    float sc=pow(smoothstep(reach,0.,sd),1.4)*step(0.,sd);
    sc*=.6+.4*fbm(p*.045+11.);
    vec3 brown=mix(vec3(.78,.55,.27),vec3(.36,.19,.07),smoothstep(reach*.55,0.,sd));
    float sa=sc*.72;
    c=vec4(brown*sa,sa);
    float ch=smoothstep(10.,1.5,sd)*smoothstep(-26.,-14.,sd);
    float inner=smoothstep(-14.,-30.,sd);
    vec3 charC=mix(vec3(.075,.06,.052),uAsh,inner);
    float ca=max(ch,0.)*.97;
    c=vec4(charC*ca,ca)+c*(1.-ca);
    float band=exp(-abs(sd-1.)/2.)+.35*exp(-abs(sd+3.)/5.);
    float hot=.25+1.4*pow(fine,2.2)+.6*pow(big,3.);
    float e=band*hot;
    vec3 emb=mix(vec3(1.,.36,.06),vec3(1.,.83,.5),clamp(e-.6,0.,1.));
    c.rgb+=emb*e*.95;
    float speck=smoothstep(.82,.95,vnoise(p*.42+vec2(uTime*1.7,-uTime*1.1)))*smoothstep(-22.,-4.,sd)*smoothstep(8.,0.,sd);
    c.rgb+=vec3(1.,.5,.12)*speck*1.1;
    float spill=exp(sd/22.)*step(sd,0.)*.16*(.5+fine);
    c.rgb+=vec3(1.,.45,.12)*spill;
  } else {
    float k=smoothstep(-66.+(big-.5)*36.,-1.5,s)*step(s,4.);
    k=k*k*(3.-2.*k);
    c=vec4(uAsh*k,k);
  }
  gl_FragColor=c;
}`

/**
 * The fire inside the switch, in the switch's own 116 x 54 design space with 40px of room either side and 150px above.
 * Flames rise from an ember bed, cooling with height; they may leave the track only while uSurge is up.
 */
export const FIRE_FS = `precision highp float;
uniform float uT, uI, uSurge, uEmber, uDpr;
float h21(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),u.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vn(p);p=p*2.02+vec2(3.1,1.7);a*=.5;}return v;}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uDpr-40., gl_FragCoord.y/uDpr);
  float t=uT, y=max(p.y-4.,0.);
  vec2 w=vec2(fbm(vec2(p.x*.045, y*.035-t*1.25)), fbm(vec2(p.x*.05+7.3, y*.04-t*1.55)));
  float x2=p.x+(w.x-.5)*(6.+y*.22);
  float h=(12.+74.*uI)*(.5+.75*fbm(vec2(x2*.032, t*.42)));
  float f=1.-y/h;
  float brk=fbm(vec2(x2*.085, y*.055-t*2.3));
  // above the switch the tongues are broad and whole, so a light page doesn't show through them as white flecks,
  // and they lean in and narrow as they climb
  float out1=smoothstep(26.,56.,p.y)*uSurge, up=clamp((p.y-54.)/80.,0.,1.);
  brk=mix(brk,fbm(vec2(x2*.07+3., y*.022-t*1.5))*.75+vn(vec2(x2*.11,y*.04-t*2.6))*.25,out1);
  f=f*1.05-(brk-.4)*mix(1.25,1.45,out1)*(1.-f*.2)-(w.y-.5)*.3;
  f*=smoothstep(3.,16.,p.x)*smoothstep(113.,100.,p.x);
  float lean=abs(p.x-58.+(w.x-.5)*14.*up);
  f-=out1*(1.-smoothstep(0.,1.,(47.-up*26.-lean)/(12.+10.*up)))*.9;
  float i=clamp(f,0.,1.);
  float temp=i*(1.-.45*smoothstep(4.,40.,y))*(.82+.18*smoothstep(0.,6.,y))+.06*smoothstep(10.,0.,y)*i;
  temp*=mix(.62,1.,smoothstep(.15,.9,uI));
  vec3 col=mix(vec3(.45,.04,.01),vec3(.95,.28,.03),smoothstep(.04,.3,temp));
  col=mix(col,vec3(1.,.55,.1),smoothstep(.3,.58,temp));
  col=mix(col,vec3(1.,.8,.38),smoothstep(.6,.85,temp));
  col=mix(col,vec3(1.,.96,.82),smoothstep(.9,1.05,temp));
  // in the open the flame is yellow in its core and burns out to orange and red at its edges and tips
  float core=i*(1.2-.75*up);
  vec3 open=mix(vec3(.9,.2,.02),vec3(1.,.42,.04),smoothstep(.02,.22,core));
  open=mix(open,vec3(1.,.66,.14),smoothstep(.18,.42,core));
  open=mix(open,vec3(1.,.86,.45),smoothstep(.42,.75,core));
  col=mix(col,open,out1);
  float a=mix(smoothstep(.0,.28,i)*(.55+.45*smoothstep(0.,.5,i)),smoothstep(.0,.16,i)*.96,out1);
  float bed=smoothstep(11.,1.,p.y)*smoothstep(2.,12.,p.x)*smoothstep(114.,104.,p.x);
  float coal=pow(fbm(vec2(p.x*.22+t*.05, p.y*.3-t*.15)),1.6);
  float eg=bed*(.35+1.1*coal*(.8+.2*sin(t*3.+p.x*.3)))*uEmber;
  vec3 ec=mix(vec3(.36,.04,.01),vec3(.95,.3,.04),clamp(eg*.85,0.,1.));
  float ea=clamp(eg,0.,1.);
  vec4 c=vec4(col*a,a); c=c+vec4(ec*ea,ea)*(1.-c.a);
  vec2 q=abs(p-vec2(58.,27.))-vec2(31.,0.); float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-27.;
  float inside=smoothstep(.8,-.8,sd);
  float escape=smoothstep(52.,54.,p.y)*uSurge*smoothstep(6.,14.,p.x)*smoothstep(110.,102.,p.x);
  gl_FragColor=c*max(inside,escape);
}`
