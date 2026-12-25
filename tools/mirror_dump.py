# mirror a world-rotation dump left<->right (reflect across the character's YZ plane): python3 tools/mirror_dump.py src.json dst.json name
import json, sys
d = json.load(open(sys.argv[1]))
sw = lambda n: n.replace('Left', '@').replace('Right', 'Left').replace('@', 'Right')
mq = lambda q: [q[0], q[1], -q[2], -q[3]]  # [w,x,y,z]: reflect x -> -x
def mb(e):
    o = {'q': mq(e['q'])}
    if 'p' in e: o['p'] = [-e['p'][0], e['p'][1], e['p'][2]]
    return o
d['rest'] = {sw(k): mb(v) for k, v in d['rest'].items()}
d['frames'] = [{sw(k): mb(v) for k, v in fr.items()} for fr in d['frames']]
d['name'] = sys.argv[3]; json.dump(d, open(sys.argv[2], 'w')); print('mirrored', len(d['frames']))
