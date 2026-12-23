// Asset conversion only. Source: MakeHuman HM08 base mesh, CC0 1.0.
import {readFileSync,writeFileSync} from 'node:fs';
const raw=readFileSync('assets/source/makehuman-base.obj','utf8');
const vertices=[],uvs=[],groups={};let group='body';
for(const line of raw.split(/\r?\n/)){
 const a=line.trim().split(/\s+/);
 if(a[0]==='v')vertices.push(a.slice(1,4).map(Number));
 if(a[0]==='vt')uvs.push(a.slice(1,3).map(Number));
 if(a[0]==='g'){group=a[1];groups[group]??=[];}
 if(a[0]==='f'){groups[group]??=[];groups[group].push(a.slice(1).map(p=>p.split('/').map(x=>Number(x)-1)));}
}
function target(path){const deltas=new Map();for(const line of readFileSync(path,'utf8').split(/\r?\n/)){if(line.startsWith('#')||!line.trim())continue;const a=line.trim().split(/\s+/).map(Number);if(a.length===4)deltas.set(a[0],a.slice(1));}return deltas;}
const avg=target('assets/source/male-average.target'),muscle=target('assets/source/male-athletic.target'),europe=target('assets/source/face-european.target'),africa=target('assets/source/face-african.target');
const ethnicDelta=vertices.map((_,i)=>[0,1,2].map(a=>(africa.get(i)?.[a]??0)-(europe.get(i)?.[a]??0)));
for(let i=0;i<vertices.length;i++)for(let a=0;a<3;a++)vertices[i][a]+=(avg.get(i)?.[a]??0)*.4+(muscle.get(i)?.[a]??0)*.6+(europe.get(i)?.[a]??0);
const bodyIndices=new Set(groups.body.flat().map(p=>p[0]));
const bounds=[0,1,2].map(axis=>[Math.min(...[...bodyIndices].map(i=>vertices[i][axis])),Math.max(...[...bodyIndices].map(i=>vertices[i][axis]))]);
const scale=1.8/(bounds[1][1]-bounds[1][0]),floor=bounds[1][0];
const transform=([x,y,z])=>[+(x*scale).toFixed(6),+((y-floor)*scale).toFixed(6),+(z*scale).toFixed(6)];
const joints={};for(const [name,faces] of Object.entries(groups)){if(!name.startsWith('joint-'))continue;const ids=[...new Set(faces.flat().map(p=>p[0]))];joints[name.slice(6)]=transform([0,1,2].map(axis=>ids.reduce((sum,i)=>sum+vertices[i][axis],0)/ids.length));}
// Preserve UV seams while sharing all other vertices.
const positions=[],texcoords=[],indices=[],ancestry=[],lookup=new Map();
for(const face of groups.body){const faceIds=[];for(const [v,vt] of face){const key=v+'/'+vt;let i=lookup.get(key);if(i===undefined){i=positions.length/3;lookup.set(key,i);positions.push(...transform(vertices[v]));ancestry.push(...ethnicDelta[v].map(x=>+(x*scale).toFixed(6)));texcoords.push(...uvs[vt]);}faceIds.push(i);}for(let j=1;j<faceIds.length-1;j++)indices.push(faceIds[0],faceIds[j],faceIds[j+1]);}
writeFileSync('assets/athlete-base.json',JSON.stringify({license:'CC0-1.0',source:'MakeHuman HM08, athletic male with facial morphs',height:1.8,positions,uvs:texcoords,indices,joints,ancestry}));
console.log(JSON.stringify({sourceVertices:vertices.length,bodyVertices:positions.length/3,triangles:indices.length/3,bounds,joints:Object.fromEntries(Object.entries(joints).filter(([k])=>/pelvis|spine|neck|head|shoulder|elbow|hand$|ankle$|knee|upper-leg|eye$/.test(k)))},null,2));
