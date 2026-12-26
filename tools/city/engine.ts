import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

// Three's renderer carries the shaders of every material it knows, a headset and a second way to make shadows. The city paints with its own shaders and uses none of it, so it gets the same renderer without them.
const root="node_modules/three/src/",out="app/explore/_city/engine.js";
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
  const {outputFiles}=await build({stdin:{contents:'export * from "./WebGLRenderer.js";export * from "./WebGLCubeRenderTarget.js";',resolveDir:root+"renderers"},bundle:true,write:false,format:"esm",target:"es2022",minify:true,legalComments:"none",
    banner:{js:"// Made by tools/city/engine.ts from Three.js, MIT licence, Copyright 2010-2026 Three.js Authors.\n/* eslint-disable */"},
    plugins:[{name:"engine",setup(b){
      // Everything the rest of Three also uses stays there, so the two agree on what a mesh is.
      b.onResolve({filter:/^\./},({path,resolveDir})=>{
        const inside=new URL(path,"file:///"+resolveDir.replaceAll("\\","/")+"/").pathname,at=inside.slice(inside.indexOf("/three/src/")+11);
        if(!instead[at]&&!/^renderers\/(webgl\/|webxr\/|shaders\/|WebGL(CubeRenderTarget|Renderer)\.js)/.test(at))return {path:"../../../node_modules/three/build/three.core.js",external:true};
      });
      b.onLoad({filter:/three/},({path})=>{const at=path.replaceAll("\\","/").split("/three/src/")[1];return instead[at]===undefined?undefined:{contents:instead[at],resolveDir:path.replace(/[\\/][^\\/]+$/,"")}});
    }}]});
  const text=outputFiles[0].text;if(!existsSync(out)||readFileSync(out,"utf8")!==text)writeFileSync(out,text);return text;
}
