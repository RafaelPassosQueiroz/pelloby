"""Offline Blender authoring: CC0 human source + original Pelloby surfaces.
Run: blender --background --python tools/author-athletes.py
"""
import bpy, json, math, gzip
from pathlib import Path
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'assets/authored/athlete-source.json.gz'
OUT=ROOT/'public/models'
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
models=json.loads(gzip.decompress(SOURCE.read_bytes()).decode('utf8'))
image=bpy.data.images.load(str(OUT/'player-atlas.png'));image.pack()
report=[]
def coord(p):return (p[0],-p[2],p[1])
def parent_name(name):
 if name=='pelvis':return None
 if name=='lumbar':return 'pelvis'
 if name=='chest':return 'lumbar'
 if name=='head':return 'chest'
 side=name[:1]
 return {'arm':'chest','forearm':side+'-arm','hand':side+'-forearm','thigh':'pelvis','shin':side+'-thigh','foot':side+'-shin'}[name[2:]]
def joint_name(name):
 return {'lumbar':'spine-3','chest':'spine-1','head':'neck'}.get(name,name.replace('-arm','-shoulder').replace('-forearm','-elbow').replace('-thigh','-upper-leg').replace('-shin','-knee').replace('-foot','-ankle'))
def make_mesh(name,data,model,part):
 a=data['attributes'];p=a['position']['array'];ids=data['indices'];offset=model['joints']['neck'] if part!='body' else [0,0,0]
 vertices=[coord([p[i+k]+offset[k] for k in range(3)]) for i in range(0,len(p),3)]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(vertices,[],[ids[i:i+3] for i in range(0,len(ids),3)]);mesh.update()
 ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob)
 mesh.uv_layers.new(name='SurfaceUV');mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER')
 # Creating a CustomData layer can invalidate earlier RNA references.
 uv=mesh.uv_layers['SurfaceUV'];colors=mesh.color_attributes['Color']
 for poly in mesh.polygons:
  poly.use_smooth=True
  for li in poly.loop_indices:
   vi=mesh.loops[li].vertex_index
   uv.data[li].uv=a['uv']['array'][vi*2:vi*2+2] if 'uv' in a else (.5,.5)
   colors.data[li].color=(*a['color']['array'][vi*3:vi*3+3],1)
 for bone in model['boneNames']:ob.vertex_groups.new(name=bone)
 for i in range(len(vertices)):
  if part=='body':
   for k in range(4):
    w=a['skinWeight']['array'][i*4+k]
    if w>0:ob.vertex_groups[a['skinIndex']['array'][i*4+k]].add([i],w,'REPLACE')
  else:ob.vertex_groups['head'].add([i],1,'REPLACE')
 return ob
def smooth_group(ob,indices,factor,iterations):
 if not indices:return
 group=ob.vertex_groups.new(name='AuthorSmooth');group.add(indices,1,'REPLACE')
 mod=ob.modifiers.new('Tailored surface relaxation','SMOOTH');mod.factor=factor;mod.iterations=iterations;mod.vertex_group=group.name
 group_name=group.name;bpy.context.view_layer.objects.active=ob;bpy.ops.object.modifier_apply(modifier=mod.name);ob.vertex_groups.remove(ob.vertex_groups[group_name])
def material(model,part):
 m=bpy.data.materials.new(f"{model['team']}-{model['slot']}-{part}");m.use_nodes=True
 nodes=m.node_tree.nodes;links=m.node_tree.links;p=nodes.get('Principled BSDF');p.inputs['Roughness'].default_value=.85
 attr=nodes.new('ShaderNodeVertexColor');attr.layer_name='Color'
 if part!='body':links.new(attr.outputs['Color'],p.inputs['Base Color']);return m
 tex=nodes.new('ShaderNodeTexImage');tex.image=image
 uv=nodes.new('ShaderNodeUVMap');uv.uv_map='SurfaceUV';mapping=nodes.new('ShaderNodeMapping')
 mapping.inputs['Scale'].default_value=(512/2600,512/1040,1)
 mapping.inputs['Location'].default_value=((model['slot']*520+4)/2600,(1040-model['team']*520-516)/1040,0)
 links.new(uv.outputs['UV'],mapping.inputs['Vector']);links.new(mapping.outputs['Vector'],tex.inputs['Vector'])
 mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;links.new(tex.outputs['Color'],mix.inputs[1]);links.new(attr.outputs['Color'],mix.inputs[2]);links.new(mix.outputs[0],p.inputs['Base Color']);return m

for model in models:
 team,slot=model['team'],model['slot'];prefix=f'{team}_{slot}'
 col=bpy.data.collections.new('Athlete '+model['name']);bpy.context.scene.collection.children.link(col)
 root=bpy.data.objects.new('PellobyAthlete_'+prefix,None);col.objects.link(root)
 root['joints_json']=json.dumps(model['joints']);root['bone_names_json']=json.dumps(model['boneNames']);root['athlete']=model['name'];root['height']=model['height'];root['license']='CC0 human source; original Pelloby adaptations'
 arm_data=bpy.data.armatures.new('Skeleton_'+prefix);arm=bpy.data.objects.new('Rig_'+prefix,arm_data);col.objects.link(arm);arm.parent=root
 bpy.context.view_layer.objects.active=arm;arm.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
 for name in model['boneNames']:
  bone=arm_data.edit_bones.new(name);bone.head=coord(model['joints'][joint_name(name)]);bone.tail=bone.head+Vector((0,0,.08));parent=parent_name(name)
  if parent:bone.parent=arm_data.edit_bones[parent]
 bpy.ops.object.mode_set(mode='OBJECT');arm.select_set(False)
 meshes=[];counts={}
 for part in ['body','hair','face']:
  original=make_mesh(f'{part}_author_{prefix}',model[part],model,part)
  for c in list(original.users_collection):c.objects.unlink(original)
  col.objects.link(original);original.parent=root
  original.data.materials.append(material(model,part))
  if part=='body':
   # Preserve clothing borders and facial openings while relaxing the interior surface.
   cloth=set();boundary=set();edge_counts={}
   ids=model[part]['indices']
   for group in model[part]['groups']:
    if group['materialIndex'] not in [1,2,5]:continue
    for n in range(group['start'],group['start']+group['count'],3):
     tri=ids[n:n+3];cloth.update(tri)
     for j in range(3):key=tuple(sorted((tri[j],tri[(j+1)%3])));edge_counts[key]=edge_counts.get(key,0)+1
   for e,n in edge_counts.items():
    if n==1:boundary.update(e)
   smooth_group(original,list(cloth-boundary),.32,3)
   head=[];p=model[part]['attributes']['position']['array']
   for i in range(len(p)//3):
    x,y,z=p[i*3:i*3+3]
    if y>1.57 and not(z>.115 and abs(x)<.065 and (abs(y-1.687)<.023 or abs(y-1.625)<.018)):head.append(i)
   smooth_group(original,head,.16,2)
  budgets={'body':[11200,4500,1800],'hair':[1000,550,260],'face':[400,220,120]}[part]
  counts[part]=[]
  for lod,budget in enumerate(budgets):
   ob=original.copy();ob.data=original.data.copy();col.objects.link(ob);ob.name=f'{part}_LOD{lod}_{prefix}';ob.parent=root
   triangles=sum(len(p.vertices)-2 for p in ob.data.polygons)
   if triangles>budget:
    dec=ob.modifiers.new('Gameplay LOD','DECIMATE');dec.ratio=budget/triangles;dec.use_collapse_triangulate=True;bpy.context.view_layer.objects.active=ob;bpy.ops.object.modifier_apply(modifier=dec.name)
   # Collapse corner interpolation noise into point attributes to avoid exporting
   # a new vertex for almost every triangle corner.
   uv=ob.data.uv_layers.active
   totals=[[0.,0.,0] for _ in ob.data.vertices]
   for li,loop in enumerate(ob.data.loops):
    t=totals[loop.vertex_index];t[0]+=uv.data[li].uv.x;t[1]+=uv.data[li].uv.y;t[2]+=1
   for li,loop in enumerate(ob.data.loops):
    t=totals[loop.vertex_index];uv.data[li].uv=(t[0]/t[2],t[1]/t[2])
   old=ob.data.color_attributes['Color'];rgba=[[0.,0.,0.,0.,0] for _ in ob.data.vertices]
   for li,loop in enumerate(ob.data.loops):
    c=old.data[li].color;t=rgba[loop.vertex_index]
    for k in range(4):t[k]+=c[k]
    t[4]+=1
   ob.data.color_attributes.remove(old);point=ob.data.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
   for i,t in enumerate(rgba):point.data[i].color=tuple(t[k]/max(1,t[4]) for k in range(4))
   ob.data.color_attributes.active_color=point
   for polygon in ob.data.polygons:polygon.use_smooth=True
   ob.parent=arm
   mod=ob.modifiers.new('Independent athlete pose','ARMATURE');mod.object=arm
   ob['part']=part;ob['lod']=lod;ob.hide_render=lod!=0
   meshes.append(ob);counts[part].append(sum(len(p.vertices)-2 for p in ob.data.polygons))
  bpy.data.objects.remove(original,do_unlink=True)
 bpy.ops.object.select_all(action='DESELECT');root.select_set(True);arm.select_set(True)
 for ob in meshes:ob.hide_set(False);ob.select_set(True)
 bpy.context.view_layer.objects.active=arm
 bpy.ops.export_scene.gltf(filepath=str(OUT/f'athlete-{team}-{slot}.glb'),export_format='GLB',use_selection=True,export_materials='NONE',export_extras=True,export_animations=False,export_yup=True,export_skins=True,export_all_influences=False,export_active_vertex_color_when_no_material=True,export_normals=True,export_texcoords=True)
 for ob in meshes:ob.hide_set(ob['lod']!=0)
 # Spread the source models for comfortable editing; GLBs above remain at the origin.
 root.location=(slot*.9,team*1.5,0)
 report.append({'team':team,'slot':slot,'name':model['name'],'triangles':counts})
 print('AUTHORED',model['name'],counts,flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/authored/pelloby-athletes.blend'),compress=True)
(OUT/'manifest.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print('AUTHORING COMPLETE',flush=True)
