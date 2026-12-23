import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

/** Small, uniform image treatment. No tilt-shift or depth blur that miniaturises the pitch. */
export function createPostProcessing(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera){
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4});const composer=new EffectComposer(renderer,target);composer.addPass(new RenderPass(scene,camera));
 const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},resolution:{value:new T.Vector2(1,1)}},vertexShader:/* glsl */`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,fragmentShader:/* glsl */`
  uniform sampler2D tDiffuse;uniform vec2 resolution;varying vec2 vUv;
  void main(){
   vec2 px=1.0/resolution;vec3 center=texture2D(tDiffuse,vUv).rgb;
   vec3 neighbours=texture2D(tDiffuse,vUv+vec2(px.x,0)).rgb+texture2D(tDiffuse,vUv-vec2(px.x,0)).rgb+texture2D(tDiffuse,vUv+vec2(0,px.y)).rgb+texture2D(tDiffuse,vUv-vec2(0,px.y)).rgb;
   vec3 c=max(center*1.10-neighbours*.025,vec3(0));
   float luminance=dot(c,vec3(.2126,.7152,.0722));c*=mix(vec3(.97,1.0,1.025),vec3(1.015,1.005,.98),smoothstep(.2,1.5,luminance));
   vec2 v=(vUv-.5)*vec2(.9,1.0);c*=1.0-dot(v,v)*.045;
   gl_FragColor=vec4(c,1.0);
  }
 `});composer.addPass(grade);composer.addPass(new OutputPass());
 return {composer,resize:(w:number,h:number,ratio:number)=>{composer.setPixelRatio(ratio);composer.setSize(w,h);grade.uniforms.resolution.value.set(w*ratio,h*ratio);}};
}
