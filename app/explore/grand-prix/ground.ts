import { BufferAttribute, BufferGeometry, DoubleSide, Float32BufferAttribute, ShaderMaterial, type IUniform, type Texture } from "three";
import { LAMPS, type Light } from "../_city/daylight";
import { mirrorRig, soft, type Mirrored } from "../_city/rig";
import { common, vertex as painted } from "../_city/shading";

export { mirrorRig, type Mirrored };

// `track` holds metres from the centre line, metres along it, rubber laid
// down on the racing line, and light from the lamps above.
const vertex = `
attribute vec4 paint;attribute vec4 track;
varying vec3 pigment;varying vec3 spot;varying vec4 road;
void main(){
  pigment=pow(paint.rgb,vec3(2.2));road=track;
  spot=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);
}`;
const lit = `
float formOf(vec3 n){float ndl=dot(n,sunDir);return smoothstep(-.03,.2,ndl)*(.66+.34*clamp(ndl*1.25,0.,1.));}`;
const fragment = `
varying vec3 pigment;varying vec3 spot;varying vec4 road;
uniform sampler2D mirror;uniform mat4 mirrorMat;uniform float mirrorOn;uniform float plane;
uniform vec4 lamps[${LAMPS}];uniform vec3 lamp;
${common}${lit}
void main(){
  vec3 v=spot-cameraPosition;float d=length(v);v/=d;
  vec3 n=normalize(cross(dFdx(spot),dFdy(spot)));
  if(dot(n,v)>0.)n=-n;
  vec4 g=texture2D(grain,spot.xz*.031),f=texture2D(grain,spot.zx*.29);
  float near=1.-smoothstep(12.,75.,d);
  vec3 base=pigment;
  #ifdef TARMAC
    float streak=texture2D(grain,vec2(road.x*.23,road.y*.0042)).b;
    base*=.8+.4*g.r+(f.a-.5)*.5*near+(streak-.5)*.42;
    base*=1.-road.z*.52;
    float joint=abs(fract(road.y/34.+.5)-.5)*34.;
    base*=1.-.3*smoothstep(.09,.03,joint)*near;
    float pool=smoothstep(.47,.6,g.b*.62+g.r*.38);
    base*=mix(1.,.56-.14*pool,wet);
  #else
    base=mix(base*vec3(.7,.8,.62),base*vec3(1.16,1.09,.84),smoothstep(.3,.72,g.r+(f.g-.5)*.4*near));
    base*=1.+(f.a-.5)*.3*near;
  #endif
  float form=formOf(n),cover=form>.003?shadowAt(spot,n):0.;
  vec3 c=base*(key*form*cover+mix(skyLow,skyTop,n.y*.5+.5)+lamp*road.w*1.15);
  #ifdef TARMAC
    vec3 r=reflect(v,vec3(0.,1.,0.));
    float fres=pow(1.-max(0.,-v.y),4.5),shine=mix(.24,mix(.4,1.,pool),wet);
    vec3 image=skyColor(r);
    if(mirrorOn>.5){
      vec4 m=mirrorMat*vec4(spot.x,plane,spot.z,1.);
      vec2 uv=m.xy/m.w+(f.rg-.5)*mix(.035,.012,pool);
      vec3 still=(texture2D(mirror,uv).rgb*2.+texture2D(mirror,uv+vec2(0.,.014)).rgb+texture2D(mirror,uv-vec2(0.,.014)).rgb)*.25;
      image=mix(image,still,exp(-abs(spot.y-plane)*.5));
    }
    c=mix(c,image,shine*(.08+.8*fres));
    c+=key*pow(max(dot(r,sunDir),0.),26.)*cover*(.25+.6*f.a)*(.5+wet);
    for(int i=0;i<${LAMPS};i++){
      vec4 l=lamps[i];if(l.w<=0.)break;
      vec3 to=l.xyz-spot;float far=length(to);
      c+=lamp*l.w*pow(max(dot(r,to/far),0.),mix(18.,70.,pool))*shine*1.1*smoothstep(46.,8.,far);
    }
  #endif
  gl_FragColor=emit(fogged(c,spot),1.);
}`;

export function surfaceMaterial(light: Light & Mirrored, plane: IUniform<number>, tarmac: boolean, fine: boolean) {
  return new ShaderMaterial({ uniforms: { ...light, plane }, side: DoubleSide, vertexShader: vertex, fragmentShader: fragment,
    defines: { ...soft(fine), ...tarmac ? { TARMAC: 1 } : {} } });
}

export function surface(pos: number[], paint: number[], track: number[], index: number[]) {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("paint", new BufferAttribute(new Uint8Array(paint), 4, true));
  geo.setAttribute("track", new Float32BufferAttribute(track, 4));
  geo.setIndex(index);
  return geo;
}

// Lights, flames and lanterns ignore the sun and feed the bloom.
export function glowMaterial(light: Light, power: IUniform<number>) {
  return new ShaderMaterial({ uniforms: { ...light, power }, side: DoubleSide, vertexShader: painted, fragmentShader: `
varying vec3 pigment;varying vec3 spot;varying float mark;uniform float power;
${common}
void main(){gl_FragColor=emit(fogged(pigment*power,spot),1.);}` });
}

export function ghostMaterial(light: Light) {
  return new ShaderMaterial({ uniforms: light, transparent: true, depthWrite: false, vertexShader: painted, fragmentShader: `
varying vec3 pigment;varying vec3 spot;varying float mark;
${common}
void main(){
  vec3 n=normalize(cross(dFdx(spot),dFdy(spot))),v=normalize(spot-cameraPosition);
  gl_FragColor=emit(vec3(.12,.72,.95)*(.55+1.4*pow(1.-abs(dot(n,v)),2.)),.42);
}` });
}

// Printed boards keep their lettering readable in shade and after dark.
export function printMaterial(light: Light, map: Texture, fine: boolean) {
  return new ShaderMaterial({ uniforms: { ...light, map: { value: map } }, defines: soft(fine), side: DoubleSide, vertexShader: `
varying vec3 spot;varying vec2 uv0;
void main(){uv0=uv;spot=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}`, fragmentShader: `
varying vec3 spot;varying vec2 uv0;uniform sampler2D map;
${common}${lit}
void main(){
  vec3 n=normalize(cross(dFdx(spot),dFdy(spot)));
  if(dot(n,spot-cameraPosition)>0.)n=-n;
  vec3 base=texture2D(map,uv0).rgb;
  float form=formOf(n);
  vec3 c=base*(key*form*(form>.003?shadowAt(spot,n):0.)+skyTop*1.1+(1.-sun)*.75);
  gl_FragColor=emit(fogged(c,spot),1.);
}` });
}
