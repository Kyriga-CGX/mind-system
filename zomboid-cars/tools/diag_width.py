import bpy, sys
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C
car = sys.argv[sys.argv.index("--")+1]
cfg = C.load_car(car)
ob = [o for o in bpy.data.objects if o.type=='MESH'][0]
me = ob.data
bands = [(0.0,0.15),(0.15,0.35),(0.35,0.60),(0.60,0.90),(0.90,1.20),(1.20,2.0)]
print("CAR", car, "corpo atteso %.3f" % cfg["dims_real"]["width"])
for lo,hi in bands:
    xs = [abs(v.co.x) for v in me.vertices if lo <= v.co.z < hi]
    if not xs:
        print("  z[%.2f-%.2f]  nessun vertice" % (lo,hi)); continue
    xs.sort()
    p50 = xs[len(xs)//2]; p99 = xs[int(len(xs)*0.99)]; mx = xs[-1]
    print("  z[%.2f-%.2f]  n=%6d  |x| mediano %.3f  p99 %.3f  max %.3f" % (lo,hi,len(xs),p50,p99,mx))