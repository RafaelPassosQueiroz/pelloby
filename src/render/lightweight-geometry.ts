import * as T from 'three';

/** Agrupa vértices próximos, preservando bordas de materiais, UVs e pesos ósseos. */
export function lightweightGeometry(source:T.BufferGeometry,bodyCell:number,headCell:number){
 const position=source.getAttribute('position'),normal=source.getAttribute('normal'),uv=source.getAttribute('uv'),color=source.getAttribute('color'),skinIndex=source.getAttribute('skinIndex'),skinWeight=source.getAttribute('skinWeight'),sourceIndex=source.getIndex()!;
 const usage=new Uint16Array(position.count);
 for(const group of source.groups)for(let j=group.start;j<group.start+group.count;j++)usage[sourceIndex.getX(j)]|=1<<(group.materialIndex??0);
 interface Cluster {sum:number[];weights:Map<number,number>;count:number;}
 const clusters:Cluster[]=[],lookup=new Map<string,number>(),remap=new Int32Array(position.count),indices:number[]=[],result=new T.BufferGeometry();
 for(const group of source.groups){
  const material=group.materialIndex??0;remap.fill(-1);const start=indices.length;
  const vertex=(id:number)=>{
   if(remap[id]!==-1)return remap[id];
   const x=position.getX(id),y=position.getY(id),z=position.getZ(id),cell=y>1.5?headCell:bodyCell,boundary=(usage[id]&(usage[id]-1))!==0,seam=uv.getX(id)<.08?0:uv.getX(id)>.92?1:2;
   const key=boundary?`${material}:edge:${id}`:`${material}:${Math.round(x/cell)},${Math.round(y/cell)},${Math.round(z/cell)}:${skinIndex.getX(id)}:${seam}`;
   let mapped=lookup.get(key);
   if(mapped===undefined){mapped=clusters.length;lookup.set(key,mapped);clusters.push({sum:new Array<number>(11).fill(0),weights:new Map(),count:0});}
   const c=clusters[mapped];c.count++;const values=[x,y,z,normal.getX(id),normal.getY(id),normal.getZ(id),uv.getX(id),uv.getY(id),color.getX(id),color.getY(id),color.getZ(id)];
   for(let k=0;k<values.length;k++)c.sum[k]+=values[k];
   for(let k=0;k<4;k++){const bone=skinIndex.getComponent(id,k),weight=skinWeight.getComponent(id,k);if(weight>0)c.weights.set(bone,(c.weights.get(bone)??0)+weight);}
   remap[id]=mapped;return mapped;
  };
  for(let j=group.start;j<group.start+group.count;j+=3){const a=vertex(sourceIndex.getX(j)),b=vertex(sourceIndex.getX(j+1)),c=vertex(sourceIndex.getX(j+2));if(a!==b&&a!==c&&b!==c)indices.push(a,b,c);}
  result.addGroup(start,indices.length-start,material);
 }
 const positions:number[]=[],normals:number[]=[],uvs:number[]=[],colors:number[]=[],bones:number[]=[],weights:number[]=[];
 for(const c of clusters){
  const v=c.sum.map(x=>x/c.count),length=Math.hypot(v[3],v[4],v[5])||1;positions.push(v[0],v[1],v[2]);normals.push(v[3]/length,v[4]/length,v[5]/length);uvs.push(v[6],v[7]);colors.push(v[8],v[9],v[10]);
  const influence=[...c.weights.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4),total=influence.reduce((sum,p)=>sum+p[1],0)||1;for(let k=0;k<4;k++){bones.push(influence[k]?.[0]??0);weights.push((influence[k]?.[1]??0)/total);}
 }
 result.setAttribute('position',new T.Float32BufferAttribute(positions,3));result.setAttribute('normal',new T.Float32BufferAttribute(normals,3));result.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));result.setAttribute('color',new T.Float32BufferAttribute(colors,3));result.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));result.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));result.setIndex(indices);
 result.boundingSphere=new T.Sphere(new T.Vector3(0,.95,.05),1.55);return result;
}
