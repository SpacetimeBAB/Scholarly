// Draws the mist: three layers of lit, slowly rolling cloud at different depths, in white and pale Scholarly blue.
// The cursor parts it (nearer layers most) and shifts the layers against each other. Arriving, the clouds come closer;
// clearing, they swell past the student (nearest first) as if descending through them to the ground.
export const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

export const FRAGMENT = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 res,mouse,vel;uniform float time,arrive,part,clearing;
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
const mat2 turn=mat2(1.6,1.2,-1.2,1.6);
float puffs(vec2 p){float v=.5*noise(p);p=turn*p;v+=.26*noise(p);p=turn*p;v+=.14*noise(p);p=turn*p;return v+.07*noise(p);}
float shape(vec2 p){float v=.54*noise(p);p=turn*p;v+=.28*noise(p);p=turn*p;return v+.15*noise(p);} // cheaper, for the light
void main(){
 float aspect=res.x/res.y;
 vec2 uv=gl_FragCoord.xy/res.y;
 vec2 m=mouse/res.y;
 vec2 tilt=part*(m-vec2(.5*aspect,.5));                        // where the student is "looking from"
 vec2 d=uv-m;float near=exp(-dot(d,d)*24.)*part;                // how close this pixel is to the cursor
 vec2 away=normalize(d+1e-4)*near;
 float t=time*.035;
 vec2 warp=vec2(noise(uv*1.6+t),noise(uv*1.6-t+4.3))-.5;        // shared swirl, so the layers roll like liquid
 vec3 white=vec3(1.),shade=vec3(.70,.84,.97),sky=vec3(.90,.95,.995);  // sky blues, kept clear of purple
 vec3 col=sky;float a=.55;
 for(int i=0;i<3;i++){
  float z=float(i)*.5;                                          // 0 far, 1 near
  float zoom=(1.+(1.-arrive)*(.6+1.2*z))/(1.+clearing*(.6+z)+clearing*clearing*(1.+3.*z)); // above 1 clouds look far, below 1 close
  vec2 mid=vec2(.5*aspect,.5);
  vec2 p=(mid+(uv-mid)*zoom+tilt*(.02+.07*z)-away*(.05+.14*z)-vel*near*.4)*(3.4-z*1.5)+warp*(.55-z*.2)
   +vec2(t*(.6+z),t*(.25-z*.4))+float(i)*7.3;
  float h=puffs(p);
  float dense=smoothstep(.44,.58,h);
  float lit=clamp((h-shape(p+vec2(-.22,.28)))*5.+.55,0.,1.);   // thinner toward the light means this side is lit
  col=mix(col,shade,smoothstep(.40,.56,shape(p+vec2(-.30,.38)))*(1.-dense)*(.25+.35*z)*(1.-near)); // soft shadow cast on the layers behind
  vec3 cloud=mix(mix(shade,sky,z*.25),white,lit);
  float cover=dense*(.72+.2*z)*(1.-near*(.25+.45*z));
  cover*=1.-smoothstep(.40+(1.-z)*.2,.70+(1.-z)*.2,clearing); // the nearest layer is passed first
  col=mix(col,cloud,cover);
  a+=(1.-a)*cover*.75;
 }
 a*=1.-near*.45;
 float edge=noise(uv*3.+warp*3.)*.6+noise(uv*7.)*.3;           // ragged edge while clearing
 a*=1.-.5*smoothstep(.25,.75,clearing);                        // thinning, so the ground shows while still descending
 float wave=smoothstep(.35,.95,clearing)*2.8-length(uv-vec2(.5*aspect,.5))*.9-edge*.9;
 a*=1.-smoothstep(0.,.7,wave);
 gl_FragColor=vec4(col*a,a);
}`;
