"""Les deux yeux de l'image de partage, en 3D.

blender -b --factory-startup -P brand/og.py -- sortie.png [pourcentage] [échantillons]
brand/og.html pose ensuite le logo et le titre ; sa capture en 1200 x 630 donne site/og.jpg.
Mêmes mesures que le logo : 1 unité Blender = 100 unités SVG, centre de l'œil à l'origine.
"""
import math
import sys

import bmesh
import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
OUT = args[0]
SCALE = int(args[1]) if len(args) > 1 else 100
SAMPLES = int(args[2]) if len(args) > 2 else 64

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def rgb(code):
    parts = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts] + [1]


def material(name, color, roughness, coat=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgb(color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Coat Roughness"].default_value = 0.08
    return mat


LAMPE = material("lampe", "#FFC629", 0.9)
NUIT = material("nuit", "#0E2148", 0.35, 0.35)  # les reflets l'éclaircissent jusqu'à #17305C
BLANC = material("blanc", "#FFFFFF", 0.25, 0.4)
PAUPIERE = material("paupiere", "#E29A00", 0.45, 0.2)


def link(obj, mat):
    scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def tube(points, mat):
    """Le trait rond du logo, en tube un peu plus profond que large."""
    curve = bpy.data.curves.new("trait", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = 0.08
    curve.bevel_resolution = 12
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for point, (x, z) in zip(spline.points, points):
        point.co = (x, 0, z, 1)
    obj = link(bpy.data.objects.new("trait", curve), mat)
    obj.scale.y = 1.5
    for x, z in (points[0], points[-1]):  # bouts ronds
        ball((x, 0, z), (0.08, 0.12, 0.08), mat)
    return obj


def ball(center, radii, mat, cut=None):
    """Une boule aplatie. `cut` : ne garde que ce qui est au-dessus de cette hauteur."""
    mesh = bpy.data.meshes.new("boule")
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=64, radius=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * radii[0], v.co.y * radii[1], v.co.z * radii[2]))
    if cut is not None:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        res = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, cut), plane_no=(0, 0, -1), clear_outer=True)
        edges = [e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        bmesh.ops.contextual_create(bm, geom=edges)
    for face in bm.faces:
        face.smooth = len(face.verts) <= 4
    bm.to_mesh(mesh)
    bm.free()
    obj = link(bpy.data.objects.new("boule", mesh), mat)
    obj.location = center
    return obj


def eye(x, lid, gaze):
    """`lid` : hauteur du bord de la paupière, ou None. `gaze` : direction du regard."""
    first = len(scene.collection.objects)
    # L'arc va du bout droit de la barre, par le haut, jusqu'à la queue du « e ».
    start, end = math.radians(-11), math.radians(310)
    arc = [(0.42 * math.cos(a), 0.42 * math.sin(a)) for a in (start + (end - start) * i / 160 for i in range(161))]
    tube(arc, NUIT)
    tube([(-0.41, -0.08), (0.41, -0.08)], NUIT)
    radii = Vector((0.37, 0.27, 0.37))
    ball((0, 0, 0), radii, BLANC, cut=-0.08)
    n = Vector(gaze).normalized()
    spot = Vector((n.x * radii.x, n.y * radii.y, n.z * radii.z))
    pupil = ball(spot * 0.97, (0.135, 0.135, 0.035), NUIT)
    normal = Vector((spot.x / radii.x**2, spot.y / radii.y**2, spot.z / radii.z**2))
    pupil.rotation_euler = normal.to_track_quat("Z", "Y").to_euler()
    if lid is not None:
        ball((0, 0, 0), (0.4, 0.34, 0.4), PAUPIERE, cut=lid)
    for obj in list(scene.collection.objects)[first:]:
        obj.location.x += x


eye(-0.60, 0.11, (0.06, -1, 0.22))
eye(0.60, None, (-0.30, -1, 0.42))

wall = bpy.data.meshes.new("mur")
wall.from_pydata([(-9, 0.45, -6), (9, 0.45, -6), (9, 0.45, 6), (-9, 0.45, 6)], [], [(0, 1, 2, 3)])
link(bpy.data.objects.new("mur", wall), LAMPE)


def area(location, size, energy):
    light = bpy.data.lights.new("lampe", "AREA")
    light.size = size
    light.energy = energy
    obj = bpy.data.objects.new("lampe", light)
    obj.location = location
    obj.rotation_euler = (Vector((0, 0, 0)) - obj.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(obj)


area((-2.6, -3.2, 3.4), 1.8, 100)
area((3.5, -4.5, 1.0), 5.0, 70)
world = bpy.data.worlds.new("monde")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (1, 0.96, 0.88, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
scene.world = world

# Cadrage : les yeux dépassent du bas de l'image, le titre a la moitié du haut.
lens = bpy.data.cameras.new("camera")
lens.type = "PERSP"
lens.lens = 85
lens.sensor_width = 36
WIDTH = 2.62  # largeur visible au niveau des yeux
lens.shift_y = 0.187
camera = bpy.data.objects.new("camera", lens)
camera.location = (0, -WIDTH * 85 / 36, 0.02)
camera.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(camera)
scene.camera = camera

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1200, 630
scene.render.resolution_percentage = SCALE
scene.view_settings.view_transform = "Standard"  # garde le jaune de la marque
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
