"""
Exports the Atlas 3D bone and muscle models from the Z-Anatomy Blender template (scripts/atlas/README.md).

Run with Blender 4.2 (never inside the template's folder, and without its embedded scripts):

  blender -b --disable-autoexec --factory-startup <Startup.blend> --python scripts/atlas/export_blend.py -- \
      scripts/atlas/structures.json <out dir>

For each layer of structures.json it joins the meshes of every structure (per side: "femur@l" is the
body's left, "femur@r" its right; unpaired or "whole" ones keep the bare id), simplifies each to its
triangle budget ("triangles", else the layer's "maxTriangles") with a Decimate modifier and writes <out dir>/<layer>.glb (+Y up, meters, no materials or UVs) and <layer>.json with
the counts. scripts/atlas/optimize.mjs then compresses them into public/atlas.
"""

import json
import os
import re
import sys

import bmesh
import bpy

args = sys.argv[sys.argv.index("--") + 1 :]
mapping_path, out_dir = args[0], args[1]
os.makedirs(out_dir, exist_ok=True)
with open(mapping_path, encoding="utf-8") as f:
    mapping = json.load(f)

# Labels (.i, .j), group titles (.g), text and insertions (.e*, .o*): not anatomy to show.
LABEL = re.compile(r"\.(i|j|t|s|g|e\d*[lr]?|o\d*[lr]?)\d*$")
SIDE = re.compile(r"\.(l|r)$")
# Below this many vertices a mesh is kept as it is (simplifying a small bone only damages it).
MIN_TO_DECIMATE = 600

depsgraph = bpy.context.evaluated_depsgraph_get()
scene = bpy.context.scene
view_layer = bpy.context.view_layer


def split_side(name):
    m = SIDE.search(name)
    return (name[: m.start()], m.group(1)) if m else (name, None)


def collection_objects(name):
    col = bpy.data.collections.get(name)
    if col is None:
        raise SystemExit(f"collection not found: {name}")
    return {o.name for o in col.all_objects}


def joined_mesh(name, sources, max_triangles):
    """One mesh in world space from the evaluated meshes of `sources`, simplified to `max_triangles`."""
    bm = bmesh.new()
    for obj in sources:
        me = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph))
        me.transform(obj.matrix_world)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for layer in list(mesh.uv_layers):
        mesh.uv_layers.remove(layer)
    for attr in [a for a in mesh.attributes if a.name.startswith("Col") or a.domain == "CORNER" and a.data_type == "FLOAT_COLOR"]:
        mesh.attributes.remove(attr)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    triangles = sum(len(p.vertices) - 2 for p in mesh.polygons)
    ratio = min(1.0, max_triangles / max(triangles, 1))
    if ratio < 1 and len(mesh.vertices) >= MIN_TO_DECIMATE:
        mod = obj.modifiers.new("simplify", "DECIMATE")
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
        evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        simple = bpy.data.meshes.new_from_object(evaluated)
        obj.modifiers.clear()
        obj.data = simple
        bpy.data.meshes.remove(mesh)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


for layer_name, layer in mapping["layers"].items():
    system = collection_objects(layer["system"])
    candidates = [
        o
        for o in bpy.data.objects
        if o.type == "MESH" and o.name in system and not LABEL.search(o.name) and len(o.data.vertices) > 30
    ]
    groups = {}
    used = set()
    for sid, rule in layer["structures"].items():
        names = re.compile(rule["names"]) if "names" in rule else None
        exclude = re.compile(rule["exclude"]) if "exclude" in rule else None
        in_cols = set().union(*(collection_objects(c) for c in rule.get("collections", []))) if "collections" in rule else None
        for o in candidates:
            base, side = split_side(o.name)
            if names and not names.search(base):
                continue
            if in_cols is not None and o.name not in in_cols:
                continue
            if exclude and exclude.search(base):
                continue
            # A single structure made of paired parts (the cranium, the spine) stays one node.
            key = f"{sid}@{side}" if side and not rule.get("whole") else sid
            groups.setdefault(key, []).append(o)
            used.add(o.name)
        if not any(k == sid or k.startswith(sid + "@") for k in groups):
            raise SystemExit(f"{layer_name}: no mesh for {sid}")
    if "context" in layer:
        skip = re.compile(layer["context"]["exclude"])
        rest = [o for o in candidates if o.name not in used and not skip.search(split_side(o.name)[0])]
        if rest:
            groups["contexto"] = rest

    def budget(key):
        sid = key.split("@")[0]
        rule = layer["structures"].get(sid) or layer.get("context", {})
        return rule.get("triangles", layer["maxTriangles"])

    made = []
    for key, sources in sorted(groups.items()):
        made.append(joined_mesh(key, sources, budget(key)))

    for o in view_layer.objects:
        o.select_set(False)
    for o in made:
        o.select_set(True)
    path = os.path.join(out_dir, f"{layer_name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_materials="NONE",
        export_texcoords=False,
        export_normals=True,
        export_vertex_color="NONE",
        export_animations=False,
        export_skins=False,
        export_morph=False,
        export_cameras=False,
        export_lights=False,
    )
    stats = {
        o.name: {
            "sources": [s.name for s in groups[o.name]],
            "vertices": len(o.data.vertices),
            "triangles": sum(len(p.vertices) - 2 for p in o.data.polygons),
        }
        for o in made
    }
    with open(os.path.join(out_dir, f"{layer_name}.json"), "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False, indent=1)
    total = sum(s["triangles"] for s in stats.values())
    print(f"[atlas] {layer_name}: {len(made)} nodes, {total} triangles -> {path}")
    for o in made:
        bpy.data.objects.remove(o)
