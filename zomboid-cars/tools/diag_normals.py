import sys, bpy, bmesh
ob = [o for o in bpy.data.objects if o.type=='MESH'][0]
bm = bmesh.new(); bm.from_mesh(ob.data)
vol = bm.calc_volume(signed=True)
bm.normal_update()
flip = sum(1 for f in bm.faces if f.normal.z < -0.5)
print("volume con segno: %.4f m3" % vol)
print("facce con normale verso il basso (attese solo sottoscocca): %d su %d" % (flip, len(bm.faces)))
# quanti vertici sopra 1.25 (tetto)
top = sum(1 for v in bm.verts if v.co.z > 1.25)
print("vertici del tetto (z>1.25): %d" % top)
bm.free()