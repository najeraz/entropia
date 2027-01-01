// SPDX-License-Identifier: GPL-3.0-only
/**
 * GLSL of the logo animation: cyan and pink gas flows through the word and
 * refracts in its facets. The gas and the refraction are read from the
 * textures of brand/ (gas, velocity, reference), so none of it is drawn by hand.
 * Scene coordinates are 1344 x 756, those of the reference image.
 */
export const BRAND_FS = `#version 300 es
precision highp float;
uniform sampler2D gas,vel,ref;uniform vec2 res;uniform float claro,T,head,entra,va,S,cola;uniform vec3 bg;out vec4 o;
float h(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+19.)*.15;}
vec2 V(vec2 p,float k){vec2 u=vec2(p.x/1344.,(clamp(p.y,3.,753.)/756.+k)*.5);return (texture(vel,u).xy*255.-128.)/32.;}
float D(vec2 p,float k,float lod){float y=(p.y-(k<.5?100.:340.))/356.;if(p.x<2.||y<.003||y>.997)return 0.;
 float mg=exp2(lod)/534.;y=clamp(y,mg,1.-mg);float s=textureLod(gas,vec2(p.x/1344.,(y+k)*.5),lod).r;return s*s;}
vec3 ramp(float t,float k){t=clamp(t,0.,1.)*5.;vec3 c[6];
 if(k<.5)c=vec3[6](vec3(0),vec3(4,34,52),vec3(10,96,122),vec3(30,190,214),vec3(150,240,248),vec3(255));
 else c=vec3[6](vec3(0),vec3(46,8,38),vec3(122,18,84),vec3(222,52,140),vec3(255,160,206),vec3(255));
 int i=int(min(floor(t),4.));return mix(c[i],c[i+1],t-float(i))/255.;}
// polvo llevado por la corriente: se sigue la linea de flujo hacia atras
float lleva(vec2 p,float k,float d,float lod){float s=d/7.;for(int i=0;i<7;i++){vec2 v=V(p,k);v.x=max(v.x,.25);vec2 m=V(p-v*s*.5,k);m.x=max(m.x,.25);p-=m*s;}return D(p,k,lod);}
float lu(vec3 c){return dot(c,vec3(.3,.45,.25));}
vec3 F3(vec2 z,float k,float lod){if(z.x<1.||z.x>1343.||z.y<1.||z.y>755.)return vec3(0);float mg=exp2(lod);return textureLod(ref,vec2(z.x/1344.,(clamp(z.y,mg,756.-mg)/756.+k)*.5),lod).rgb;}
vec3 capa(vec2 p,float k){
 float yc=k<.5?266.:520.,xn=k<.5?545.:805.;
 if(k<.5?p.y>456.:p.y<330.)return vec3(0);
 vec3 L=vec3(0);float brote=smoothstep(0.,.95,T-(k<.5?1.0:1.25));   // la refraccion empieza cuando el gas llega
 // salida: la fuente se corta y la cola sigue hacia adelante, se deshilacha y se disuelve
 float px=p.x+(fb(vec2((p.x-S)/120.,(p.y-yc)/40.+k*13.))-.5)*340.;
 float lod=(1.-smoothstep(cola-60.,cola+520.,px))*4.2,queda=smoothstep(cola-40.,cola+430.,px)*(1.-smoothstep(.72,1.,va));
 if(queda<=0.)return L;
 // facetas: nacen en el nodo, se abren hacia afuera y siguen creciendo
 vec2 N=vec2(xn,k<.5?250.:520.),r=p-N;float R=length(r);
 float e=mix(.55,1.,1.-pow(1.-brote,3.))+.30*va*va+.012*T*brote;
 vec2 z=N+(r-vec2(110.*va*va,0))/e;z+=(vec2(n(r/46.+vec2(-T*1.1,k*7.)),n(r/46.+vec2(9.,T*.9)))-.5)*7.;
 float abre=brote>0.?1.-smoothstep(-90.,90.,R-mix(-90.,900.,brote)):0.;
 vec3 c=F3(z,k,lod);
 // cada faceta desvia el gas que tiene detras: las hebras se quiebran en sus filos
 vec2 des=abre<=0.?vec2(0):vec2(lu(F3(z+vec2(7,0),k,2.))-lu(F3(z-vec2(7,0),k,2.)),lu(F3(z+vec2(0,7),k,2.))-lu(F3(z-vec2(0,7),k,2.)))*abre;
 // el gas ondula mientras avanza
 vec2 q=p-des*58./(1.+4.*length(des));float a=smoothstep(60.,420.,p.x);
 q.y+=a*((n(vec2((p.x-S)/95.,k*9.+p.y/70.))-.5)*20.+(n(vec2((p.x-S)/34.,k*5.+p.y/26.))-.5)*7.);
 q.x+=a*(n(vec2((p.x-S)/60.,p.y/22.+k*3.))-.5)*14.;
 const float CU=200.;float f=fract(S/CU),g=fract(S/CU+.5),w=abs(1.-2.*f);
 float s=mix(lleva(q,k,(f-.5)*CU,lod),lleva(q,k,(g-.5)*CU,lod),w);
 // grumos que viajan con la corriente
 float gr=fb(vec2((p.x-S)/105.,(q.y-yc)/30.+k*40.))*.65+fb(vec2((p.x-S*1.25)/38.,(q.y-yc)/11.+k*17.))*.35;
 gr=mix(gr,.5,.65*smoothstep(0.,.4,va));   // al acelerar, menos contraste: que no parpadee
 float bs=D(p,k,5.);s*=clamp(.62/(bs+.4),.74,1.12)*(.40+1.35*smoothstep(.18,.82,gr));   // el brillo va en los grumos que avanzan, no en un punto fijo
 // frente de entrada, deshilachado
 float bor=(fb(vec2((p.x-S)/70.,(p.y-yc)/16.+k*8.))-.5)*230.-abs(p.y-yc)*1.6;
 float F=mix(-260.,1420.,entra);s*=1.-smoothstep(F-150.,F+40.,p.x-bor);
 L=ramp(s*queda,k);
 // el gas que llega al nodo sale por las facetas: hebras que corren hacia afuera por cada una
 if(abre>0.&&(lu(c)>.003||dot(r/vec2(400.,150.),r/vec2(400.,150.))<1.)){
  // las hebras siguen el rumbo de la corriente y se abren desde antes del nodo (no radian del centro)
  vec2 h2=p-N+vec2(300.,0);float R2=length(h2),an=atan(h2.y,max(h2.x,1.)),w=smoothstep(-90.,130.,r.x);
  float rr=R2-S*1.05,tw=(fb(vec2(rr/170.,an*3.+k*31.))-.5)*.34;
  float heb=smoothstep(.25,.78,fb(vec2(rr/190.,(an+tw)*11.+k*11.))*.68+fb(vec2(rr/75.,(an+tw)*27.+k*5.))*.32);
  float cen=fb((p-vec2(S,(p.y-N.y)*.35))/vec2(120.,55.)+k*20.);
  c*=mix(.62+.72*cen,.58+.85*heb,w)*abre*queda;
  L+=ramp(clamp(lu(c)*(.15+1.2*heb*heb*w),0.,.75),k)*.6;   // polvo encendido dentro de la faceta
  L=1.-(1.-min(L,1.))*(1.-min(c,1.));
  // resplandor comun donde el gas se vuelve refraccion
  vec2 g=r/vec2(170.,62.);L=1.-(1.-L)*(1.-ramp(exp(-dot(g,g))*(.3+.6*cen)*.42,k)*abre*queda);
 }
 return L;}
vec3 tinta(vec3 L,vec3 b){float m=max(L.r,max(L.g,L.b)),q=min(L.r,min(L.g,L.b));if(m<.004)return vec3(1);
 vec3 h=mix(L/m,b,smoothstep(.25,.8,q/m));h=mix(h,b,.35);return mix(vec3(1),h,1.-exp(-2.1*pow(m,1.15)));}
void main(){vec2 u=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/res;vec3 A,B;
 if(head<.5){vec2 p=u*vec2(1344,756);A=capa(p,0.);B=capa(p,1.);}
 else{float x=(u.x*300.-12.)*763./82.+300.,y=(u.y*55.-32.)*120./82.+39.;
  A=y<27.?capa(vec2(x,y<11.5?mix(60.,266.,(y-1.)/10.5):mix(266.,450.,(y-11.5)/15.5)),0.):vec3(0);
  B=y>31.?capa(vec2(x,y<45.5?mix(330.,520.,(y-31.)/14.5):mix(520.,715.,(y-45.5)/12.5)),1.):vec3(0);
  float m=smoothstep(0.,3.,y)*(1.-smoothstep(54.,58.,y))*1.1;A*=m;B*=m;}
 vec3 L=1.-(1.-min(A,1.))*(1.-min(B,1.));vec3 c=claro<.5?1.-(1.-L)*(1.-bg):bg*tinta(min(A,1.),vec3(0.,.60,.74))*tinta(min(B,1.),vec3(.88,.10,.50));
 o=vec4(c+(h(gl_FragCoord.xy)-.5)/255.*step(.002,L.g+L.r),1);}`;

export const BRAND_VS = `#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}`;
