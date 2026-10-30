import bpy, sys, os, json
qa_dir = r"C:\Users\Kyrig\.config\opencode\mind\skills\mind-game-design\references\vendor\blender-agent-skills\blender-asset-qa\scripts"
sys.path.insert(0, qa_dir)
argv = sys.argv[sys.argv.index("--")+1:]
src = argv[0]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o.name for o in bpy.data.objects if o.type=='MESH']
import qa_check
res = qa_check.run(objects=objs, profile="game", max_tris=15000)
def trim(lst, n=8):
    return [str(x)[:180] for x in lst[:n]] + (["... +%d" % (len(lst)-n)] if len(lst)>n else [])
print("QA_PASS", res.get("pass"))
print("QA_ERRORS_N", len(res.get("errors", [])))
for e in trim(res.get("errors", []), 12): print("  E:", e)
print("QA_WARN_N", len(res.get("warnings", [])))
for w in trim(res.get("warnings", []), 12): print("  W:", w)
for name, m in res.get("objects", {}).items():
    print("OBJ", name, json.dumps({k: v for k, v in m.items() if not isinstance(v, (list, dict))}, default=str)[:600])
