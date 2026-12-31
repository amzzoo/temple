"""从成片（不是从原来的帧）抽图检查：all 12 张平均取，hook 前 3 秒 10 张，quarter 整片每秒 4 张（查跳、闪、穿模、错字）。
blender -b --factory-startup -P check.py -- <成片.mp4> <输出文件夹>"""
import bpy, sys, os
mp4, out = sys.argv[sys.argv.index('--') + 1:]; sc = bpy.context.scene; r = sc.render; ed = sc.sequence_editor_create(); strips = getattr(ed, 'strips', None) or ed.sequences
s = strips.new_movie('m', mp4, 1, 1); n = s.frame_final_duration; e = s.elements[0]
r.resolution_x, r.resolution_y, r.resolution_percentage = e.orig_width, e.orig_height, 50; r.use_sequencer = True; r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 90
sc.view_settings.view_transform = 'Standard'; sc.sequencer_colorspace_settings.name = 'sRGB'; print('成片有', n, '格', e.orig_width, e.orig_height, s.fps)
for name, picks in (('all', [round((i + .5) * n / 12) for i in range(12)]), ('hook', [1 + i * 10 for i in range(10)]), ('quarter', [round(1 + i * 7.5) for i in range(int((n - 1) / 7.5) + 1)])):
    for f in picks: sc.frame_set(f); r.filepath = os.path.join(out, name, f'{(f - 1) / 30:05.2f}s.jpg'); bpy.ops.render.render(write_still=True)
