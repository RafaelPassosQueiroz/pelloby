import * as T from 'three';
import {VISUAL as V} from './visual-config.ts';

const pitchFunctions=/* glsl */`
float lawnHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float lawnNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(lawnHash(i),lawnHash(i+vec2(1,0)),f.x),mix(lawnHash(i+vec2(0,1)),lawnHash(i+vec2(1,1)),f.x),f.y);}
float rectangleLine(vec2 p,vec2 center,vec2 halfSize){vec2 d=abs(p-center)-halfSize;return abs(max(d.x,d.y));}
float pitchPaint(vec2 p){
 float d=rectangleLine(p,vec2(0),vec2(20,12.5));
 if(abs(p.y)<12.5)d=min(d,abs(p.x));
 d=min(d,abs(length(p)-3.0));
 for(int s=-1;s<=1;s+=2){float side=float(s);d=min(d,rectangleLine(p,vec2(side*17.0,0),vec2(3,6)));d=min(d,rectangleLine(p,vec2(side*18.9,0),vec2(1.1,3.25)));
  vec2 q=p-vec2(side*14.0,0);if(q.x*side<0.0)d=min(d,abs(length(q)-2.2));
  d=min(d,length(q)-.075);
  for(int k=-1;k<=1;k+=2){vec2 corner=vec2(side*20.0,float(k)*12.5);if(abs(p.x)<20.0&&abs(p.y)<12.5)d=min(d,abs(length(p-corner)-.55));}
 }
 d=min(d,length(p)-.075);return 1.0-smoothstep(.022,.046,d);
}
float lawnWear(vec2 p){return max(exp(-dot((p-vec2(18.4,0))*vec2(.54,.64),(p-vec2(18.4,0))*vec2(.54,.64))),exp(-dot((p+vec2(18.4,0))*vec2(.54,.64),(p+vec2(18.4,0))*vec2(.54,.64))));}
`;
export function createPitch(parent:T.Group){
 const loader=new T.TextureLoader(),prefix=import.meta.env.BASE_URL+'assets/turf/Grass004_1K-JPG_';
 const load=(file:string,color=false)=>{const t=loader.load(prefix+file+'.jpg');t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(44/1.4,29/1.4);t.anisotropy=12;if(color)t.colorSpace=T.SRGBColorSpace;return t;};
 const groundMaterial=new T.MeshStandardMaterial({map:load('Color',true),normalMap:load('NormalGL'),normalScale:new T.Vector2(.38,.38),roughnessMap:load('Roughness'),aoMap:load('AmbientOcclusion'),aoMapIntensity:.35,roughness:1,color:'#c1cbac'});
 groundMaterial.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 vLawn;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLawn=vec2(position.x,-position.y);');
  s.fragmentShader='varying vec2 vLawn;\n'+pitchFunctions+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',/* glsl */`#include <map_fragment>
   float stripe=sin((vLawn.x+20.0)*3.14159265/${V.pitch.stripeWidth.toFixed(1)});
   float macro=lawnNoise(vLawn*.22)*.09+lawnNoise(vLawn*.79)*.035;
   float wear=lawnWear(vLawn)*(0.055+lawnNoise(vLawn*2.7)*.075);
   diffuseColor.rgb*=.94+stripe*.055+macro;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.125,.067),wear);
   float paint=pitchPaint(vLawn)*(0.85+lawnNoise(vLawn*127.0)*.15);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.74,.64),paint*.88);
  `);
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal.x += sin(vLawn.x*0.785398)*.028; normal=normalize(normal);');
 };
 const groundGeometry=new T.PlaneGeometry(44,29);groundGeometry.setAttribute('uv1',groundGeometry.getAttribute('uv').clone());
 const ground=new T.Mesh(groundGeometry,groundMaterial);ground.rotation.x=-Math.PI/2;ground.position.y=-.008;ground.receiveShadow=true;parent.add(ground);
 // Instanced tufts provide a real grass silhouette and catch oblique sunlight.
 const blade=new T.InstancedBufferGeometry();blade.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,-.3,.55,.07,.3,.55,.07,0,1,.17],3));blade.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,.55,1,.55,.5,1],2));blade.setIndex([0,1,2,1,3,2,2,3,4]);blade.computeVertexNormals();
 const count=V.pitch.bladeCount,offsets=new Float32Array(count*4),directions=new Float32Array(count*2);let seed=177;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<count;i++){offsets[i*4]=(random()-.5)*42;offsets[i*4+1]=(random()-.5)*27;offsets[i*4+2]=.65+random()*.65;offsets[i*4+3]=random();const a=random()*Math.PI*2;directions[i*2]=Math.cos(a);directions[i*2+1]=Math.sin(a);}
 blade.setAttribute('lawnOffset',new T.InstancedBufferAttribute(offsets,4));blade.setAttribute('lawnDirection',new T.InstancedBufferAttribute(directions,2));blade.instanceCount=count;blade.boundingSphere=new T.Sphere(new T.Vector3(),28);
 const bladeMaterial=new T.MeshStandardMaterial({color:'#517c37',roughness:.94,side:T.DoubleSide});const clock={value:0};
 bladeMaterial.onBeforeCompile=s=>{
  s.uniforms.lawnTime=clock;s.vertexShader='attribute vec4 lawnOffset;attribute vec2 lawnDirection;uniform float lawnTime;varying vec2 vLawn;varying float vGrassTip;varying float vGrassShade;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=normalize(vec3(lawnDirection.y,0.25,-lawnDirection.x));');
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',/* glsl */`
   #include <begin_vertex>
   float tip=position.y;float wind=sin(lawnTime*1.1+lawnOffset.x*.4+lawnOffset.y*.3)*${V.pitch.windStrength};
   transformed=vec3(position.x*lawnDirection.x*${V.pitch.bladeWidth}+lawnOffset.x+wind*tip,position.y*${V.pitch.bladeHeight}*lawnOffset.z,position.x*lawnDirection.y*${V.pitch.bladeWidth}+lawnOffset.y+position.z*.025);
   vLawn=lawnOffset.xy;vGrassTip=tip;vGrassShade=lawnOffset.w;
  `);
  s.fragmentShader='varying vec2 vLawn;varying float vGrassTip;varying float vGrassShade;\n'+pitchFunctions+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',/* glsl */`
   #include <color_fragment>
   float band=sin((vLawn.x+20.0)*.785398);
   diffuseColor.rgb*=.72+vGrassTip*.38+vGrassShade*.25+band*.04;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.66,.51),pitchPaint(vLawn)*.83);
   diffuseColor.a*=1.0-lawnWear(vLawn)*.22;
  `);
 };
 const blades=new T.Mesh(blade,bladeMaterial);blades.receiveShadow=true;blades.frustumCulled=false;parent.add(blades);
 return {ground,update:(time:number)=>{clock.value=time;}};
}
