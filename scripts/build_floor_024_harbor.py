"""Build the lake city's painted timberwork using flat-shaded vertex colours."""
from pathlib import Path
import math
import random
import sys
import bpy

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "scripts"))
from floor_024_kit import export

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
rng = random.Random(24)
verts, faces, colors = [], [], []
wood, brass, teal, red, stone = '654335', 'c89953', '316669', '934735', '878378'


def loft(x, z, levels, color, sides=4, angle=math.pi/4):
    base = len(verts)
    for y, rx, rz in levels:
        for i in range(sides):
            a = angle + i * math.tau / sides
            verts.append((x + rx * math.cos(a), -z - rz * math.sin(a), y))
    for j in range(len(levels)-1):
        for i in range(sides):
            k = base + sides*j
            n = (i+1) % sides
            faces.append((k+n,k+i,k+i+sides,k+n+sides))
            colors.append(color)
    end = len(verts)-1
    faces.append(tuple(end-i for i in range(sides)))
    colors.append(color)


def beam(x,y,z,w,h,d,c):
    a,b = w/math.sqrt(2),d/math.sqrt(2)
    loft(x,z,[(y-h/2,a,b),(y+h/2-.015,a,b),(y+h/2,a*.96,b*.96)],c)


def finish(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    attr = mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
    for poly,c in zip(mesh.polygons, colors):
        shade = rng.uniform(.87,1.04)
        rgb = [min(1,int(c[i:i+2],16)/255*shade) for i in (0,2,4)]
        for idx in poly.loop_indices:
            attr.data[idx].color_srgb = (*rgb,1)
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    verts.clear()
    faces.clear()
    colors.clear()


def post(x,z,h):
    beam(x,h/2,z,.19,h,.19,wood)
    for y in (.16,h-.13):
        beam(x,y,z,.205,.07,.205,brass)
    loft(x,z,[(h,.17,.17),(h+.06,.17,.17),(h+.14,.07,.07)],teal)


post(0,0,1)
for y,c in ((.42,teal),(.88,wood)):
    beam(2,y,0,4,.095,.09,c)
finish('Rail')
for y,r,c in [(0,.14,brass),(.05,.12,'ffd593'),(.32,.18,teal)]:
    loft(0,0,[(y,r,r),(y+.05,r,r),(y+(.26 if y==.05 else .11),r*.62,r*.62)],c,8)
finish('Lamp')
post(0,0,4.55)
finish('Beacon')
for z in (-2.25,2.25):
    post(0,z,3.82)
for y in (2.28,3.60):
    beam(0,y,0,.18,.13,4.72,teal)
finish('Frame')
for x in (-1.04,1.04):
    beam(x,0,0,.055,1.12,.055,brass)
finish('Hangers')
for z in (-2.15,2.15):
    post(0,z,1.32)
for i in range(21):
    z=(i-10)*.2
    beam(0,.77+.08*z*z,z,.045,.058,.22,brass)
beam(0,.85,0,.11,.48,1.24,red)
beam(-.06,.85,0,.03,.09,.76,'e1be86')
finish('Gate')
for x in (-.92,.92):
    for z in (-.47,.47):
        beam(x,.94,z,.055,1.18,.055,wood)
for i in range(9):
    beam((i-4)*.24,1.54,0,.242,.09,1.29,teal if i%3 else 'dec699')
    for z in (-.64,.64):
        beam((i-4)*.24,1.48,z,.24,.12,.04,teal if i%3 else 'dec699')
finish('Awning')
for i in range(3):
    x,z = [(0,0),(.74,.16),(.35,-.59)][i]
    loft(x,z,[(0,.26,.26),(.13,.32,.32),(.45,.36,.36),(.83,.31,.31),(.89,.29,.29)],wood,12)
    for y,r in ((.18,.334),(.70,.335)):
        loft(x,z,[(y,r,r),(y+.055,r,r)],brass,12)
finish('Casks')
for x in (-1.25,1.25):
    post(x,0,2.12)
beam(0,1.96,0,2.84,.12,.16,wood)
for i in range(9):
    x = (i-4)*.25
    length = rng.uniform(.42,.68)
    beam(x,1.8,0,.028,.31,.028,brass)
    loft(x,0,[(1.65-length,.021,.025),(1.53-length/2,.095,.046),
              (1.61,.045,.033),(1.67,.07,.031)],'b1a991',8)
finish('FishRack')
for x in (-1.5,0,1.5):
    beam(x,.27,0,1.46,.54,.28,stone)
    beam(x,.56,0,1.51,.10,.34,'b6a58a')
for x in (-2.22,2.22):
    post(x,0,.78)
finish('Parapet')
for i in range(25):
    x,z=rng.uniform(-2.4,2.4),rng.uniform(-.48,.48)
    h=rng.uniform(.24,.88)
    loft(x,z,[(-.25,.24,.32),(.12,.22,.27),(.22,.13,.14)],stone,6,rng.random())
    loft(x,z,[(.13,.035,.04),(h,.015,.02),(h+.12,.031,.035),(h+.20,.018,.02)],'798253',5)
finish('Shore')
for i in range(68):
    x,z = rng.uniform(-76,76),rng.uniform(-37,37)
    h=31*math.exp(-((x+12)/52)**2-(z/31)**2)+rng.uniform(2,8)
    r=rng.uniform(6,15)
    loft(x,z,[(-4,r,r),(h*.46,r*.9,r*.77),(h,r*.45,r*.4)],rng.choice(['6d7470','737976','838983']),7,rng.random())
    for j in range(3):
        dx,dz=rng.uniform(-2,2),rng.uniform(-2,2)
        loft(x+dx,z+dz,[(h,2,2),(h+2,2.7,2.7),(h+rng.uniform(6,11),.1,.1)],rng.choice(['405c50','526857','374e47']),7)
finish('Headland')
export(root / 'docs/demos/floor-024/harbor.glb')
