// SPDX-License-Identifier: GPL-3.0-only
/**
 * GLSL of the nebula (WebGL2), drawn by nebula-renderer.ts. One gas density
 * function, written once, feeds both the gas pass and the stars.
 */
const HEAD = '#version 300 es\nprecision highp float;\n';

export const COMMON = `
float hash13(vec3 p3){ p3=fract(p3*.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
float noise(vec3 x){
  vec3 i=floor(x), f=fract(x);
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),
                 mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),
                 mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p,int oct){
  float a=.5,s=0.,n=0.;
  for(int i=0;i<5;i++){
    if(i>=oct) break;
    s+=a*noise(p); n+=a; p=p*2.03+vec3(1.7,9.2,3.1); a*=.5;
  }
  return s/n;
}
// m = punto fijo del gas. Devuelve (densidad cian, densidad rosa, densidad total).
// Es estática (no depende del tiempo) salvo turb/tear, que solo actúan en la explosión.
uniform vec3 uHue;   // which way the gas turns from cyan to pink (xy, in the gas's own axes) and its offset (z)
vec3 gasAt(vec3 m,float turb,float tear,float tm,float mo){   // mo: 0 = círculo apenas ovalado, 1 = estirada hacia los dos lados
  vec2 q=m.xy;
  vec2 w=vec2(fbm(vec3(q*1.1,m.z+3.),4),fbm(vec3(q*1.1+7.7,m.z),4))-.5;
  vec2 qw=q+.62*(.30+.70*mo)*w;
  if(turb>.001) qw+=turb*(vec2(noise(vec3(q*3.,tm*.7)),noise(vec3(q*3.+9.,tm*.7)))-.5);
  vec2 ax=vec2(.83,.56);                                    // eje del choque de dos masas
  float a1=dot(qw,ax), a2=dot(qw,vec2(-ax.y,ax.x));
  float edge=fbm(vec3(qw*1.4+2.,1.3),4)-.5;
  float r=length(vec2(a1*mix(.96,.80,mo),a2*mix(1.04,1.30,mo)));                     // dos lóbulos unidos en un centro
  float env=smoothstep(.98,.34,r+.55*edge)*mix(1.,.72+.28*smoothstep(.0,.30,abs(a1)),mo);                 // silueta propia, orillas irregulares
  if(env<=.002) return vec3(0.);
  float body=fbm(vec3(qw*2.3,m.z*1.5),5);
  float rid=pow(1.-abs(2.*fbm(vec3(qw*5.2+4.,m.z),4)-1.),3.); // filamentos finos
  float fine=.35+1.1*fbm(vec3(qw*9.5,m.z*2.+5.),4);
  float rid2=pow(1.-abs(2.*fbm(vec3(qw*11.+2.,m.z),3)-1.),4.);
  float core=mo*mo*exp(-pow((length(qw)-.15)/.045,2.))*env*(.5+rid)*.6;   // el frente del choque, en el centro
  float d=core*.9+env*(.06+.95*smoothstep(.36,.70,body)*fine+1.0*rid*smoothstep(.25,.6,body)+.55*rid2*smoothstep(.3,.65,body));
  for(int i=0;i<7;i++){                                      // burbujas huecas, paredes brillantes
    float fi=float(i);
    vec2 bc=vec2(hash13(vec3(fi,1.,2.)),hash13(vec3(fi,5.,9.)))*1.3-.65;
    float rad=.07+.15*hash13(vec3(fi,3.,7.));
    float dist=length(qw-bc);
    d=d*(1.-.72*smoothstep(rad,rad-.04,dist))+.45*exp(-pow((dist-rad)/.010,2.))*env*(.4+rid);
  }
  float dl=1.-abs(2.*fbm(vec3(qw*1.25+9.,m.z*.5),4)-1.);    // bandas de polvo
  d*=1.-.94*smoothstep(.895,.975,dl);
  if(tear>.001) d*=smoothstep(tear,tear+.3,fbm(vec3(qw*4.5,tm*.5),3));
  float u=fbm(vec3(qw*.95+vec2(3.,1.),m.z+1.),3)+(dot(qw,uHue.xy)+uHue.z)*mo;
  return vec3(d*smoothstep(.60,.30,u), d*smoothstep(.40,.70,u), d);
}`;

export const VS_QUAD = HEAD + `
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;

export const FS_GAS = HEAD + COMMON + `
uniform vec2 uRes; uniform float uView,uS,uGas,uThr,uQ,uTurb,uTear,uT,uMo;
uniform mat3 uB; uniform mat2 uInv;
out vec4 o;
const vec3 CYAN=vec3(.2471,.8902,.9333), PINK=vec3(.9412,.4196,.8784), WHITE=vec3(.9686,.9765,.9843);
void main(){
  o=vec4(0.);
  if(uGas<.003||uS<.012) return;
  vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y*uView;
  vec2 b2=uB[2].xy;
  vec3 acc=vec3(0.);
  for(int k=0;k<3;k++){
    float z=(float(k)-1.)*.22;
    vec2 mxy=uInv*(p/uS-b2*z);
    vec3 g=gasAt(vec3(mxy,z),uTurb,uTear,uT,uMo);
    float vis=smoothstep(uThr-.05,uThr+.25,g.z);               // el gas se desvanece por partes
    g*=vis;
    float lw=(k==1)?.5:.36;
    float r=length(mxy);
    float col=smoothstep(-.05,.28,uQ-(1.-clamp(r/.9,0.,1.)));   // se tiñe de afuera hacia adentro
    vec3 tinted=CYAN*(1.-exp(-1.0*g.x))+PINK*(1.-exp(-1.0*g.y));
    vec3 white=WHITE*(1.-exp(-1.4*g.z))*1.1;
    acc+=lw*mix(white,tinted,col);
  }
  o=vec4(min(acc*uGas*.72,vec3(.86)),1.);
}`;

export const FS_BLIT = HEAD + `
uniform sampler2D uTex; uniform vec3 uBg; uniform vec2 uRes; uniform float uView,uC,uFlash;
out vec4 o;
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
void main(){
  vec3 col=uBg;
  col+=texture(uTex,gl_FragCoord.xy/uRes).rgb;
  vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y*uView;
  float d2=dot(p,p), px=2./uRes.y*uView;
  vec3 W=vec3(.9686,.9765,.9843);
  col+=W*uC*exp(-d2/(1.7*px*px));                           // estrella diminuta
  col+=W*uFlash*(1.5*exp(-d2/.0030)+.30*exp(-d2/.030));     // destello compacto, sin aro
  col+=(h12(gl_FragCoord.xy)-.5)/255.;
  o=vec4(min(col,vec3(1.)),1.);
}`;

export const VS_STARS = HEAD + COMMON + `
in vec3 aM; in vec4 aR;
uniform mat3 uB; uniform float uS,uAspect,uView,uE,uTime,uDpr;
out vec4 vC;
const vec3 CYAN=vec3(.2471,.8902,.9333), PINK=vec3(.9412,.4196,.8784), WHITE=vec3(.9686,.9765,.9843);
float birth(float r){                                       // 10 % a los 10 s ... 100 % a los 18 s
  if(r<.10) return mix(8.,10.,r/.10);
  if(r<.35) return mix(10.,12.,(r-.10)/.25);
  if(r<.65) return mix(12.,14.,(r-.35)/.30);
  if(r<.90) return mix(14.,16.,(r-.65)/.25);
  return mix(16.,18.,(r-.90)/.10);
}
void main(){
  gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vC=vec4(0.);
  vec3 g=gasAt(aM,0.,0.,0.,1.);
  float dn=g.z;
  if(dn<.10||aR.z>smoothstep(.10,.85,dn)) return;   // más estrellas donde el gas es más denso                                        // solo donde hay gas
  float rank=mix(aR.x,1.-clamp(dn,0.,1.),.45);              // nacen antes donde el gas es más fino
  float age=uTime-birth(rank);
  if(age<0.) return;
  vec3 gc=(CYAN*g.x+PINK*g.y)/max(g.z,.001);
  vec3 col=mix(gc*1.1,WHITE,smoothstep(.4,1.5,age));        // primero del color del gas, luego blancas
  float tw=age<1.5?.5+.5*sin(age*40.+aR.y*30.):.78+.22*sin(uTime*(2.+aR.z*4.)+aR.y*20.);
  float a=smoothstep(0.,.5,age)*tw;
  vec3 pos=uB*aM*uS;                                        // el MISMO movimiento que el gas
  float hk=.6+1.4*(aM.z+.33);                               // las cercanas salen más rápido
  pos.xy*=exp(uE*(hk-1.));
  gl_Position=vec4(pos.xy/vec2(uAspect,1.)/uView,0.,1.);
  float sz=.6+1.0*aR.y+(aR.w>.97?.7:0.);                    // 0.5 a 1.5 px, pocas de 2 px
  gl_PointSize=max(1.,sz*uDpr);
  vC=vec4(col*a*min(1.,sz*uDpr)*1.5,1.);
}`;

export const FS_STARS = HEAD + `
in vec4 vC; out vec4 o;
void main(){ float d=length(gl_PointCoord*2.-1.); o=vec4(vC.rgb*smoothstep(1.,.15,d),1.); }`;
