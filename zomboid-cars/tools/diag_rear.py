import sys, bpy
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C
ob = [o for o in bpy.data.objects if o.type=="MESH"][0]
names = [m.name if m else "?" for m in ob.data.materials]
print("materiali:", names)
rear = [p for p in ob.data.polygons if p.center.y < -1.85]
print("facce con y<-1.85: %d" % len(rear))
for p in sorted(rear, key=lambda q: -q.center.z)[:22]:
    print("  y=%+.3f z=%.3f x=%+.3f  area=%.4f  mat=%s" % (
        p.center.y, p.center.z, p.center.x, p.area, names[p.material_index] if p.material_index < len(names) else "?"))