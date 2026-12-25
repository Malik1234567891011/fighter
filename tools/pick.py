# python3 tools/pick.py <frames dir> <out.jpg> <cols> <w> idx... : tile chosen frames (1-based sorted order)
import sys, glob, subprocess
d, out, cols, w = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); idx = [int(x) for x in sys.argv[5:]]
fs = sorted(glob.glob(d + '/f*.jpg')); sel = [fs[min(i, len(fs)) - 1] for i in idx]
while len(sel) % cols: sel.append(sel[-1])
h = w * 9 // 16; rows = len(sel) // cols
f = ''.join(f'[{i}]scale={w}:{h}[a{i}];' for i in range(len(sel)))
for r in range(rows): f += ''.join(f'[a{r*cols+c}]' for c in range(cols)) + (f'hstack={cols}[r{r}];' if cols > 1 else f'null[r{r}];')
f += ''.join(f'[r{r}]' for r in range(rows)) + (f'vstack={rows}' if rows > 1 else 'null')
subprocess.run(['ffmpeg', '-v', 'error', '-y'] + sum([['-i', x] for x in sel], []) + ['-filter_complex', f, out], check=True); print(out)
