import bpy, sys
a=sys.argv[sys.argv.index('--')+1:]; src,out,target=a[0],a[1],int(a[2])
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
for o in [o for o in bpy.data.objects if o.type=='MESH']:
    n=len(o.data.polygons); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,target/n)
    bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='d'); print('faces',n,'->',len(o.data.polygons))
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_image_format='JPEG',export_jpeg_quality=92)
