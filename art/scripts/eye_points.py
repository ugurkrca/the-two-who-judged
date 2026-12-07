"""Finds where the eyes go on every frame of every enemy sheet, so glowing eyes can
follow the head as it moves. Writes an `eyes` list ([x, y] per frame, in frame
pixels from the top left) into each sheet's .json.

Usage: blender -b --python art/scripts/eye_points.py
The renders face left, so the face is on the left side of the head.
"""
import bpy, json, glob, os
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(bpy.data.filepath or __file__)), '..', '..')
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))


def frames(png, meta):
    img = bpy.data.images.load(png)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, 3]  # top-left origin, alpha
    bpy.data.images.remove(img)
    fw, fh, cols = meta['w'], meta['h'], meta['cols']
    for i in range(meta['frames']):
        x0, y0 = (i % cols) * fw, (i // cols) * fh
        yield a[y0:y0 + fh, x0:x0 + fw] > 0.5


def upright_eye(mask):
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return None
    top, bottom = ys.min(), ys.max()
    H = bottom - top
    # the torso's centre line, from the middle of the body (arms raised overhead don't count)
    band = (ys > top + 0.3 * H) & (ys < top + 0.6 * H)
    cx = xs[band].mean() if band.any() else xs.mean()
    near = np.abs(xs - cx) < 0.16 * H
    head_top = ys[near].min()
    head = near & (ys < head_top + 0.1 * H)
    hx0, hx1 = xs[head].min(), xs[head].max()
    return [float(hx0 + 0.3 * (hx1 - hx0)), float(head_top + 0.055 * H)]


def crawler_eye(mask):
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return None
    top, bottom = ys.min(), ys.max()
    H = bottom - top
    # the head leads: the leftmost mass, above the hands on the ground
    band = (ys > top + 0.15 * H) & (ys < bottom - 0.3 * H)
    bx, by = xs[band], ys[band]
    W = xs.max() - xs.min()
    left = bx.min()
    front = bx < left + 0.08 * W
    return [float(left + 0.05 * W), float(by[front].mean() - 0.04 * H)]


for meta_path in sorted(glob.glob(os.path.join(ROOT, 'public/sprites/enemies/*/*.json'))):
    meta = json.load(open(meta_path))
    png = meta_path[:-5] + '.png'
    crawler = os.sep + 'hound' + os.sep in meta_path
    eyes = []
    last = None
    for mask in frames(png, meta):
        e = crawler_eye(mask) if crawler else upright_eye(mask)
        last = e or last
        eyes.append([round(v, 1) for v in (last or [meta['w'] / 2, meta['h'] / 3])])
    meta['eyes'] = eyes
    json.dump(meta, open(meta_path, 'w'))
    print('EYES', os.path.relpath(meta_path, ROOT), len(eyes), eyes[0])
