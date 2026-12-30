"""用 Blender 的影片剪辑器把帧和字幕合成 H.264（没有声音）：
blender -b --factory-startup --python-exit-code 1 -P compose.py -- <film.json> <字幕文件夹> <输出.mp4> [平均码率 kb/s，不写是 9000]"""
import bpy, json, sys, pathlib
film_file, caps, out, *rate = sys.argv[sys.argv.index('--') + 1:]; rate = int(rate[0]) if rate else 9000; film = json.load(open(film_file, encoding='utf8')); frames = pathlib.Path(film['frames'])
sc = bpy.context.scene; r = sc.render; ed = sc.sequence_editor_create(); FPS = 30
r.resolution_x, r.resolution_y = film['size']; r.resolution_percentage = 100; r.fps = FPS; r.fps_base = 1; r.use_sequencer = True
sc.view_settings.view_transform = 'Standard'; sc.display_settings.display_device = 'sRGB'; sc.sequencer_colorspace_settings.name = 'sRGB' # 颜色照原样，不再调
strips = getattr(ed, 'strips', None) or ed.sequences
def fit(s, w): # 小样的帧小，放大到成片的尺寸
    k = film['size'][0] / w; s.transform.scale_x = s.transform.scale_y = k
at, span = 1, {}
for s in film['shots']:
    n = round(s['secs'] * FPS); files = sorted((frames / s['name']).glob('*.jpg'))
    if len(files) != n: raise SystemExit(f"{s['name']} 要 {n} 格，只有 {len(files)} 格")
    strip = strips.new_image(s['name'], str(files[0]), 1, at)
    for f in files[1:]: strip.elements.append(f.name)
    strip.frame_final_duration = n; fit(strip, strip.elements[0].orig_width or film['size'][0]); span[s['name']] = (at, at + n); at += n
for i, c in enumerate(film['captions']):
    a, b = span[c['from']][0], span[c.get('to', c['from'])][1]; strip = strips.new_image(f'cap{i}', str(pathlib.Path(caps) / f'{i:02d}.png'), 2, a)
    strip.frame_final_duration = b - a; strip.blend_type = 'ALPHA_OVER'
    fade = [(a, 1 if i == 0 else 0), (a + 5, 1), (b - 1, 1)] # 第一条一开始就在；其余 5 格淡入，跟着镜头一起切走
    for f, v in fade: strip.blend_alpha = v; strip.keyframe_insert('blend_alpha', frame=f)
sc.frame_start, sc.frame_end = 1, at - 1
r.image_settings.file_format = 'FFMPEG'; f = r.ffmpeg; f.format = 'MPEG4'; f.codec = 'H264'; f.audio_codec = 'NONE'
f.constant_rate_factor = 'NONE'; f.ffmpeg_preset = 'GOOD' if rate >= 9000 else 'BEST'; f.video_bitrate, f.maxrate, f.minrate, f.buffersize = rate, 14000, 0, 14000; f.gopsize = 30; f.use_max_b_frames = True; f.max_b_frames = 2
r.filepath = out; r.use_file_extension = False
bpy.ops.render.render(animation=True); print('成片', out, (at - 1) / FPS, '秒')
