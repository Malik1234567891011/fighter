import os,time,glob,sys
names=sys.argv[1].split(','); dl=os.path.expanduser('~/Downloads'); t0=time.time(); i=0; seen=set(); idle=0
while i<len(names) and idle<900:
    fs=[f for f in glob.glob(dl+'/*.fbx') if os.path.getmtime(f)>t0 and f not in seen]
    for f in sorted(fs,key=os.path.getmtime):
        s1=os.path.getsize(f); time.sleep(1.5)
        if os.path.getsize(f)!=s1: continue
        os.rename(f,f'fbx/{names[i]}.fbx'); print(i,names[i],os.path.basename(f),flush=True); i+=1; idle=0
    time.sleep(1); idle+=1
print('end',i,flush=True)
