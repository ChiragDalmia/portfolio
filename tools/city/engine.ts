import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "esbuild";

// Three's renderer carries the shaders of every material it knows, a headset and a second way to make shadows. The city paints with its own shaders and uses none of it, so it gets the same renderer without them, with only the parts of the core it names.
const root="node_modules/three/src/",core=realpathSync("node_modules/three/build/three.core.js"),home="app/explore/_city",out=home+"/engine.js";
const instead:Record<string,string>={
  "renderers/shaders/ShaderChunk.js":'import part from "./ShaderChunk/colorspace_pars_fragment.glsl.js";export const ShaderChunk={colorspace_pars_fragment:part};',
  "renderers/shaders/ShaderLib.js":"export const ShaderLib={};",
  "renderers/shaders/DFGLUTData.js":"export const getDFGLUT=()=>null;",
  "extras/BackgroundBlurGenerator.js":"export class BackgroundBlurGenerator{}",
  "renderers/webgl/WebGLEnvironments.js":"export function WebGLEnvironments(){return {get:()=>null,dispose(){}}}",
  "renderers/webgl/WebGLMaterials.js":"export function WebGLMaterials(){return {refreshFogUniforms(){},refreshMaterialUniforms(_,m){m.uniformsNeedUpdate=false}}}",
  "renderers/webgl/WebGLShadowMap.js":"export function WebGLShadowMap(){Object.assign(this,{enabled:false,autoUpdate:false,needsUpdate:false,type:0,render(){}})}",
  "renderers/webgl/WebGLOutput.js":"export class WebGLOutput{}",
  "renderers/webxr/WebXRManager.js":"export class WebXRManager{enabled=false;isPresenting=false;addEventListener(){}removeEventListener(){}setAnimationLoop(){}getEnvironmentBlendMode(){}dispose(){}}",
};
export async function engine(){
  const has=new Set(readFileSync(core,"utf8").match(/export \{([^}]*)\}/)![1].split(",").map(n=>n.trim().split(" as ").pop()!));
  const named=new Set(readdirSync(home).filter(n=>/(?<!\.d)\.ts$/.test(n)).flatMap(n=>[...readFileSync(home+"/"+n,"utf8").matchAll(/\bT\.([A-Z]\w*)/g)].map(m=>m[1])).filter(n=>has.has(n)));
  const {outputFiles}=await build({stdin:{contents:`export {${[...named].sort()}} from "three";export * from "./${root}renderers/WebGLRenderer.js";export * from "./${root}renderers/WebGLCubeRenderTarget.js";export * from "./app/explore/cinema.ts";export * from "./app/explore/particles.ts";`,resolveDir:"."},bundle:true,write:false,format:"esm",target:"es2022",minify:true,legalComments:"none",
    banner:{js:"// Made by tools/city/engine.ts from Three.js, MIT licence, Copyright 2010-2026 Three.js Authors.\n/* eslint-disable */"},
    plugins:[{name:"engine",setup(b){
      // Everything else comes from the one core, so all the parts agree on what a mesh is.
      b.onResolve({filter:/^three$/},()=>({path:core}));
      b.onResolve({filter:/^\./},({path,resolveDir})=>{
        const [,at]=resolve(resolveDir,path).replaceAll("\\","/").split("/three/src/");
        if(at&&!instead[at]&&!/^renderers\/(webgl\/|webxr\/|shaders\/|WebGL(CubeRenderTarget|Renderer)\.js)/.test(at))return {path:core};
      });
      b.onLoad({filter:/three/},({path})=>{const at=path.replaceAll("\\","/").split("/three/src/")[1];return instead[at]===undefined?undefined:{contents:instead[at],resolveDir:path.replace(/[\\/][^\\/]+$/,"")}});
    }}]});
  const text=outputFiles[0].text;if(!existsSync(out)||readFileSync(out,"utf8")!==text)writeFileSync(out,text);return text;
}
