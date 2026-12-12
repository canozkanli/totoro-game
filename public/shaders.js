// All colours here are mixed in the illustration's sRGB palette.
(() => {
  'use strict'
  const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 colour;
layout(location=3) in vec3 material;
uniform vec4 model[3];
uniform vec3 eye,right,up,forward;
uniform vec4 lens;
uniform float clock;
out vec3 world,N,paint;
out vec2 uv;
flat out int kind;
vec3 transform(vec4 p) {
  return vec3(dot(model[0],p),dot(model[1],p),dot(model[2],p));
}
void main(){
  kind=int(material.x+0.5);
  paint=colour;
  uv=material.yz;
  N=transform(vec4(normal,0.));
  world=transform(vec4(position,1.));
  if(kind==14) {
    world=forward+right*position.x/lens.x+up*position.y/lens.y;
    gl_Position=vec4(position.xy,.999999,1.);
    return;
  }
  if(kind>=4 && kind<=8) {
    float lift=kind==8 ? uv.y : 1.-uv.y;
    float wind=sin(1.75*clock+world.x*.72+world.z*.48)+.38*sin(2.65*clock+world.z*1.58);
    world.x+=wind*lift*(kind<6?.066:.027);
  }
  if(kind==13) {
    float size=length(transform(vec4(normal,0.)));
    world+=(right*uv.x + up*uv.y)*size;
  }
  vec3 rel=world-eye;
  float depth=dot(rel,forward);
  gl_Position=vec4(dot(rel,right)*lens.x,dot(rel,up)*lens.y,depth*1.00175-.1201,depth);
}`
  const fragment=`#version 300 es
precision highp float;
precision highp int;
in vec3 world,N,paint;
in vec2 uv;
flat in int kind;
uniform vec3 eye,mei,totoro;
uniform vec4 lens;
uniform float clock;
uniform sampler2D earth,leaves,sky;
out vec4 pixel;
const vec3 sun=vec3(-.48,.78,-.4);
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  p3+=dot(p3,p3.yzx+19.19);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 id=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(id),hash(id+vec2(1,0)),f.x),mix(hash(id+vec2(0,1)),hash(id+1.),f.x),f.y);
}
vec2 tile(vec2 st){return 1.-abs(fract(st*.5)*2.-1.);}
vec3 tex(vec2 st,vec2 quadrant) {
  vec2 xy=quadrant*.5+.007+.486*tile(st);
  return textureGrad(earth,xy,dFdx(st)*.49,dFdy(st)*.49).rgb;
}
float shade(vec2 p){
  float v=noise(.67*p)+.42*noise(2.75*p)+.25*noise(6.81*p);
  return smoothstep(.62,.69,v)+.27*smoothstep(.88,.94,v);
}
float shadow(vec2 p,vec2 s) {
  float root=1.-smoothstep(.5,1.1,length(p/s));
  float castShadow=1.-smoothstep(.61,1.,length((p-.44*s)/(s*1.38)));
  return .32*root+.31*castShadow;
}
vec3 grade(vec3 col,float dusk,float night) {
  vec3 gold=col*vec3(1.16,.84,.72)+vec3(.058,.009,.023);
  vec3 blue=col*vec3(.285,.394,.609)+vec3(.007,.026,.074);
  return mix(mix(col,gold,dusk),blue,night);
}
void main(){
  float dusk=lens.z,night=lens.w;
  if(kind==14) {
    vec3 ray=normalize(world);
    vec2 st=vec2(.5+atan(ray.x,ray.z)*.345,.728-asin(ray.y)*.97);
    vec3 c=texture(sky,vec2(tile(st).x,clamp(st.y,.005,.994))).rgb;
    c=mix(c,c*vec3(1.26,.78,.62)+vec3(.19,.01,.1),dusk);
    vec3 moon=normalize(vec3(-.22,.255,1.));
    float d=length(ray-moon);
    vec2 sp=st*vec2(290.,110.);
    float stars=step(.951,hash(floor(sp)))*(1.-smoothstep(.02,.125,length(fract(sp)-.5)));
    vec3 darkSky=c*vec3(.12,.195,.37)+vec3(.006,.037,.112);
    darkSky+=vec3(.74,.88,.98)*(stars*smoothstep(.018,.14,ray.y)+.39*exp(-d*13.)+1.-smoothstep(.038,.042,d));
    pixel=vec4(mix(c,darkSky,night),1.);
    return;
  }
  float dist=length(eye-world);
  if(kind==13){
    float b=max(0.,1.-length(uv));
    pixel=vec4(paint,b*b*(1.-smoothstep(5.,17.,dist)));
    return;
  }
  // Clear a corridor between Mei and the lens when orbiting through foliage.
  if (kind<9 && kind!=1 && length(world.xz-eye.xz)<length(mei.xz-eye.xz)-.14) {
    vec2 through=mei.xz-eye.xz;
    float k=sat(dot(world.xz-eye.xz,through)/max(dot(through,through),.01));
    vec3 aim=mei+vec3(0.,.62,0.);
    if(length(world-mix(eye,aim,k))<.96) discard;
  }
  // During an orbit, cut a soft window through any part of Totoro that
  // is directly between the camera and Mei. Keep the rest of his silhouette.
  if((kind==10 || kind==11) && distance(world.xz,totoro.xz)<distance(world.xz,mei.xz)){
    vec3 ray=mei+vec3(0.,.63,0.)-eye;
    float k=dot(world-eye,ray)/max(dot(ray,ray),.01);
    if(k<.92) {
      float d=length(world-eye-k*ray);
      if(d<.48+.22*k+.12*hash(floor(gl_FragCoord.xy))) discard;
    }
  }
  vec3 n=normalize(N);
  vec3 viewer=(eye-world)/max(.001,dist);
  float diffuse=dot(n,sun);
  float facing=abs(dot(n,viewer));
  vec3 c=paint;
  vec2 xz=world.xz;
  float glow=0.;
  if(kind==1){
    vec2 st=xz*.24;
    float edge=uv.x+.53*(noise(xz*2.5)-.5)+.31*(noise(xz*9.)-.5)+.82*(noise(xz*.74)-.5);
    vec3 dirt=tex(st,vec2(1,0))*vec3(1.02,1.045,1.07);
    vec3 grass=tex(st*1.36,vec2(0,1))*vec3(.93,1.,1.17);
    grass*=mix(vec3(.69,.83,.87),vec3(1.),smoothstep(.15,.75,noise(xz*.66)));
    dirt=mix(dirt,dirt*vec3(.92,.84,.69),smoothstep(-1.62,.24,edge));
    c=mix(dirt,grass,smoothstep(-.23,.21,edge));
    c*=.9+.14*diffuse;
    float leafLight=shade(xz+vec2(.11*sin(.52*clock),.042*cos(.7*clock)));
    c=mix(c*vec3(.61,.75,.88)+vec3(.038,.032,.026),c*vec3(1.1,1.08,1.02),leafLight*.81);
    c=mix(vec3(.11,.23,.205),c,smoothstep(-.35,.045,world.y+.13*noise(xz*4.)));
  } else if(kind==2) {
    c*=tex(uv*vec2(1.4,.253),vec2(0,0))*(.68+.37*diffuse);
    c=mix(c,vec3(.13,.27,.14),.55*(1.-smoothstep(.32,1.8,world.y+.53*noise(xz*3.14))));
  } else if(kind==3) {
    vec2 st=(xz+vec2(.39,.7)*world.y)*.72;
    c*=tex(st,vec2(1,1))*1.38;
    c=mix(c,tex(st,vec2(0,1))*.76,smoothstep(.54,.81,n.y*.68+.55*noise(st*5.)));
    c*=.84+.36*diffuse;
  } else if(kind>=4 && kind<=7) {
    vec2 cell=vec2((kind==5||kind==7)?.5:0.,kind>5?.5:0.);
    vec4 frond=texture(leaves,cell+.005+uv*.49);
    if(frond.a<.54 || dist<.87) discard;
    c*=frond.rgb;
    if(kind<6) c*=vec3(.86,.95,.99)*(.88+.27*noise(xz*.41));
  } else if(kind==9) {
    vec2 s=xz*vec2(.73,3.76);
    float ripple=noise(s+vec2(clock*.34,clock*.51))+.38*noise(s*2.-clock*.64);
    c=mix(vec3(.05,.39,.43),vec3(.43,.845,.83),ripple*.68);
    c+=smoothstep(1.1,1.14,ripple)*.46;
    c+=vec3(.14,.13,.13)*(1.-abs(viewer.y));
  } else if(kind==15) {
    c*=.78+.36*tex(vec2(uv.y,uv.x)*vec2(.22,1.67),vec2(0,0));
    c*=.72+.27*smoothstep(.0,.035,min(uv.y,1.-uv.y));
  } else if(kind==10) {
    float bright=.58+.28*smoothstep(-.28,-.15,diffuse)+.17*smoothstep(.34,.41,diffuse);
    c=paint*bright+vec3(.034,.029,.041);
    c+=vec3(.081,.05,.008)*smoothstep(.65,.91,diffuse);
    c+=vec3(.085,.092,.066)*(1.-smoothstep(.12,.35,facing));
    c=mix(c*vec3(.54,.49,.45),c,smoothstep(.025,.136,facing));
  } else if(kind==12){
    c*=.93+diffuse*.23;
    glow=.91;
  } else if(kind!=11) {
    c*=.79+.18*diffuse+.135*smoothstep(.28,.35,diffuse);
  }
  if((kind<=1 || kind==15) && dist<14.) {
    float contact=shadow(xz-mei.xz,vec2(.315,.193))*(1.-smoothstep(.04,.43,abs(world.y-mei.y)));
    contact+=shadow(xz-totoro.xz,vec2(.945,.66))*(1.-smoothstep(.04,.49,abs(world.y-totoro.y)));
    c*=1.-min(.82,contact)*vec3(1.,.967,.88);
  }
  float hero=(kind==10||kind==11)?1.:0.;
  c=mix(grade(c,dusk,night),c,glow+.38*hero*night);
  vec3 haze=grade(vec3(.682,.856,.844),dusk,night);
  float fog=1.-exp(-.00119*pow(max(0.,dist-3.8),2.));
  c=mix(c,haze,fog*.98);
  // Sunbeams catching the haze between branches.
  float band=world.x+world.y*.51+world.z*.023;
  float shafts=pow(.5+.5*sin(band*1.73+.05*clock),14.)+.27*pow(.5+.5*sin(band*4.6-.08*clock),4.);
  c+=vec3(1.,.89,.48)*.085*shafts*sat(dist*.14)*(1.-night)*(1.-hero);
  pixel=vec4(c,1.);
}`
  const api={vertex,fragment}
  if(typeof module!=='undefined') module.exports=api
  else window.GroveShaders=api
})()
