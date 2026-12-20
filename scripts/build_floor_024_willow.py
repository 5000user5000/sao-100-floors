"""Build the old spreading tree on the duel isle."""
import math
import random
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(24)
tau = math.tau
V = Vector
out = Path(__file__).resolve().parents[1] / "docs/demos/floor-024/willow.glb"


def painted(name, pixels, cutout=False):
    h, w = pixels.shape[:2]
    image = bpy.data.images.new(name, w, h, alpha=cutout)
    image.pixels.foreach_set(pixels.astype(np.float32).ravel())
    image.pack()
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    shader = nodes.get("Principled BSDF")
    mat.node_tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = .92
    if cutout:
        mat.node_tree.links.new(tex.outputs["Alpha"], shader.inputs["Alpha"])
    return mat


y, x = np.mgrid[:512, :512] / 512
groove = np.sin(tau*(38*x + 1.1*np.sin(tau*3*x)+.56*np.sin(tau*(y+2*x)) + .17*np.sin(tau*(3*y-x))))
tone = .78 + .17*groove - .27*(groove < -.8) + .07*np.sin(tau*(77*x+y))
bark = painted("Furrowed bark", np.stack([tone*.51,tone*.41,tone*.30,np.ones_like(x)], -1))

depth = 1 - np.arange(1024)[:, None] / 1023
u = np.arange(512)[None, :] / 511
center = .5 + .12*np.sin(8*depth)
pixels = np.zeros((1024,512,4))
pixels[(abs(u-center)<.005)&(depth<.945)] = (.38,.46,.18,1)
for j in range(44):
    base = .002+j*.0215
    taper = min(1, (1-base)/.25)
    for sign in (-1,1):
        span = rng.uniform(.24,.43)*taper
        t = sign*(u-(.5+.12*math.sin(8*base)))/span
        mid = base + t*span*.46/(4.2*math.tan(math.radians(rng.uniform(25,40))))
        width = .0108*taper*np.sin(math.pi*np.clip(t,0,1))**.55
        mask = (t>0)&(t<1)&(abs(depth-mid)<width)
        shade = rng.uniform(.88,1.08)*(.81+.19*np.clip(t,0,1))*(1-.14*(depth>mid)) + .17*(abs(depth-mid)<width*.10)
        for k,c in enumerate((.62,.77,.29)):
            pixels[:,:,k][mask] = (shade*c)[mask]
        pixels[:,:,3][mask] = 1
tip = (depth>=.925)&(abs(u-center)<.026*np.sin(math.pi*np.clip((depth-.925)/.075,0,1)))
pixels[tip] = (.53,.71,.24,1)
opaque = pixels[:,:,3] > .45
coverage = opaque.mean()
pixels[~opaque,:3] = pixels[opaque,:3].mean(axis=0)
print(f"Opaque leaf coverage {coverage:.2%}")
assert .34 <= coverage <= .42
leaf = painted("Leaf sprays",pixels,True)
leaf.blend_method = 'CLIP'
leaf.alpha_threshold = .45
leaf.use_backface_culling = False
class Batch:
    def __init__(self):
        self.v, self.f, self.uv, self.norm = [], [], [], []

    def face(self, indices, uv):
        self.f.append(indices)
        self.uv.extend(uv)

    def finish(self, mat):
        mesh = bpy.data.meshes.new(mat.name)
        mesh.from_pydata(self.v, [], self.f)
        mesh.update()
        layer = mesh.uv_layers.new()
        layer.data.foreach_set("uv", np.array(self.uv,dtype=np.float32).ravel())
        for p in mesh.polygons:
            p.use_smooth = True
        if self.norm:
            mesh.normals_split_custom_set_from_vertices(self.norm)
        obj = bpy.data.objects.new(mat.name,mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.append(mat)


wood, leaves = Batch(), Batch()


def limb(points, radii, n=9):
    start = len(wood.v)
    s = 0
    for j,(p,r) in enumerate(zip(points,radii)):
        axis = (points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
        side = axis.cross(V((0,1,0))).normalized()
        up = axis.cross(side)
        for i in range(n):
            angle = tau*i/n
            wood.v.append(p+r*(math.cos(angle)*side+math.sin(angle)*up))
        if j:
            end = s+(p-points[j-1]).length/4
            for i in range(n):
                k = start+(j-1)*n
                a,b = k+i,k+(i+1)%n
                wood.face((a,b,b+n,a+n),((i/n,s),((i+1)/n,s),((i+1)/n,end),(i/n,end)))
            s = end

def radial(a):
    return V((math.cos(a),math.sin(a),0))

up = V((0,0,1))
fork = V((.22,-.09,2))
limb([up*0, fork*.18,fork-up*.20,fork,fork+up*.15,fork+up*.24],[.45,.37,.31,.275,.17,.008],14)
for i in range(6):
    d = radial(i*tau/6)
    limb([d*.17+up*.22,d*.38+up*.12,d*.60+up*.04,d*.80-up*.05,d*.88-up*.12],
         [.23,.20,.15,.10,.055],10)

tints = []

def card(start, delta, bow, angle, hanging=True):
    width = rng.uniform(.25,.6) if hanging else .6
    twist = math.radians(rng.uniform(40,120)) if hanging else 0
    tint = .65 if math.hypot(start.x,start.y)<2.4 else 1.0
    k = len(leaves.v)
    for j in range(5):
        t = j/4
        side = radial(angle+t*twist)*(width/2)
        tints.extend([(tint,tint,tint,1)]*2)
        p = start+delta*t+bow*math.sin(math.pi*t)
        leaves.v.extend((p-side,p+side))
        if j:
            a = k+2*j-2
            leaves.face((a,a+1,a+3,a+2),((0,1-t+.25),(1,1-t+.25),(1,1-t),(0,1-t)))

for i in range(3):
    a = i*tau/3
    shoulder = fork+radial(a)*.8+up*2.1
    limb([fork-up*.22+radial(a)*.10,fork+radial(a)*.35+up,shoulder],[.31/math.sqrt(3),.165,.14])
    for j in range(3):
        b = a+(j-1)*.68
        d = radial(b)
        rank = (i*4+j*2)%9
        peak = 6.35+1.56*rank/8
        reach = 2.74+.68*((rank*5)%9)/8
        def point(t):
            return shoulder+d*reach*t+up*((peak-shoulder.z)*math.sin(2.2*t))
        limb([point(k/8) for k in range(9)],[.14*(1-k/9) for k in range(9)],7)
        for k in range(24):
            t = (.40+.60*(k+rng.random())/20 if k<20 else rng.uniform(.16,.40))
            p = point(t)
            offset = radial(b+math.pi/2)*rng.uniform(-.86,.86)+d*rng.uniform(0,.4)
            start = p+offset-up*.22
            limb([p,start],[.027,.009],4)
            drop = start.z-rng.uniform(max(1.5,start.z-5.45),2.6)
            delta = d*.24-up*drop
            angle = b+rng.uniform(.8,2.3)
            card(start,delta,d*.18,angle)
            if k%2==0:
                card(start,delta,d*.18,angle+math.pi/2)
        for k in range(8):
            t = k/8
            start = point(t) + up*.08
            if k == 0:
                start -= radial(a)*.75
            card(start,point(min(1,t+.22))+up*.08-start,up*.025,b+math.pi/2,False)
        for k in range(4+(rank<4)):
            t = .27+.145*k
            start = point(t)+up*.06
            card(start,radial(b+math.pi/2)*1.08-up*.12,up*.04,b,False)

wood.finish(bark)
leaves.finish(leaf)
mesh = bpy.data.objects[leaf.name].data
colors = mesh.color_attributes.new(name='Canopy tint',type='FLOAT_COLOR',domain='POINT')
colors.data.foreach_set('color',np.asarray(tints,dtype=np.float32).ravel())
triangles = sum(len(f)-2 for batch in (wood,leaves) for f in batch.f)
lowest = min(v.z for v in leaves.v)
bpy.ops.export_scene.gltf(filepath=str(out),export_format="GLB",export_yup=True,export_vertex_color="ACTIVE")
size = out.stat().st_size
height = max(v.z for batch in (wood,leaves) for v in batch.v)
print(f"Height {height:.3f} m, 216 strands, 112 crown cards, {triangles} triangles, {size} bytes, lowest leaf {lowest:.3f} m")
assert height <= 8 and triangles <= 12000 and size <= 800000 and 1.5 <= lowest <= 2.6
