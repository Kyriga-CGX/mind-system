import bpy
props = [p.identifier for p in bpy.types.EXPORT_SCENE_OT_fbx.bl_rna.properties]
interesting = [p for p in props if any(k in p.lower() for k in ("format","ascii","binary","scale","axis","smooth","triangle","apply"))]
print("opzioni rilevanti:", interesting)
for p in bpy.types.EXPORT_SCENE_OT_fbx.bl_rna.properties:
    if "format" in p.identifier.lower():
        items = getattr(p, "enum_items", None)
        print(p.identifier, "->", [i.identifier for i in items] if items else "non enum")