import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

export const BONE_NAMES=['pelvis','lumbar','chest','head',...['r','l'].flatMap(s=>['arm','forearm','hand','thigh','shin','foot'].map(n=>s+'-'+n))];
interface AthleteAsset {body:T.BufferGeometry[];hair:T.BufferGeometry[];face:T.BufferGeometry[];joints:Record<string,number[]>;}
const assets:AthleteAsset[][]=[[],[]];let atlas:T.Texture;let pending:Promise<void>|undefined;
export function preloadAthletes(){
 if(pending)return pending;
 pending=(async()=>{
  const loader=new GLTFLoader(),base=import.meta.env.BASE_URL+'models/';
  const texture=new T.TextureLoader().loadAsync(base+'player-atlas.png').then(t=>{atlas=t;atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;});
  await Promise.all([texture,...Array.from({length:10},async(_,i)=>{
   const team=Math.floor(i/5),slot=i%5,gltf=await loader.loadAsync(base+`athlete-${team}-${slot}.glb`);gltf.scene.updateMatrixWorld(true);
   let joints:Record<string,number[]>|undefined;const result:AthleteAsset={body:[],hair:[],face:[],joints:{}};
   gltf.scene.traverse(node=>{
    if(node.userData.joints_json)joints=JSON.parse(node.userData.joints_json);
    if(!(node instanceof T.SkinnedMesh))return;
    const part=node.userData.part as 'body'|'hair'|'face',lod=Number(node.userData.lod);if(!part||!Number.isInteger(lod))return;
    const geometry=node.geometry.clone();geometry.applyMatrix4(node.matrixWorld);
    const uv=geometry.getAttribute('uv');for(let v=0;v<uv.count;v++)uv.setY(v,1-uv.getY(v));
    const ids=geometry.getAttribute('skinIndex');
    for(let v=0;v<ids.count;v++)for(let k=0;k<4;k++){const bone=node.skeleton.bones[ids.getComponent(v,k)],mapped=BONE_NAMES.indexOf(bone?.name);if(mapped<0)throw new Error('Osso desconhecido no modelo '+bone?.name);ids.setComponent(v,k,mapped);}
    geometry.clearGroups();geometry.computeBoundingSphere();result[part][lod]=geometry;
    const materials=Array.isArray(node.material)?node.material:[node.material];for(const m of materials)m.dispose();
   });
   if(!joints||!['body','hair','face'].every(p=>(result[p as 'body'].filter(Boolean).length===3)))throw new Error('Modelo incompleto: '+team+'-'+slot);
   result.joints=joints;assets[team][slot]=result;
  })]);
 })();return pending;
}
export function athleteAsset(team:number,slot:number){const a=assets[team][slot];if(!a)throw new Error('Jogadores ainda não carregados');return a;}
const maps:T.Texture[][]=[[],[]];
export function athleteTexture(team:number,slot:number){
 if(!maps[team][slot]){const t=atlas.clone();t.repeat.set(512/2600,512/1040);t.offset.set((slot*520+4)/2600,(1040-team*520-516)/1040);t.needsUpdate=true;maps[team][slot]=t;}
 return maps[team][slot];
}
