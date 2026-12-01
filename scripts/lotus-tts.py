#!/usr/bin/env python3
# 《妙法蓮華經》讀誦的聲音（#76）：每一品合成一個 MP3，每句的時間當字幕（cues），產生 lectures.json 的節目
#
# 這是離線的製作工具（不在伺服器上跑）。要的套件：pip install sherpa-onnx opencc lameenc numpy
# 語音模型：MeloTTS 中文（MIT，MyShell.ai），sherpa-onnx 轉好的 vits-melo-tts-zh_en
#   https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-melo-tts-zh_en.tar.bz2
#
# 用法：
#   python3 scripts/lotus-tts.py --model <模型目錄> --out <輸出目錄> [--chapters 1,16] [--sample]
#   --sample：只做序品開頭和壽量品偈，給維護者聽
# 讀音：scripts/lotus-readings.tsv 的詞先轉成簡體，再寫進模型詞典的最前面（每個音節都要在詞典裡找得到同音的單字）
import argparse, json, os, re, shutil, sys, tempfile, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ZH_IR, Z_I0, JQX = ('zh', 'ch', 'sh', 'r'), ('z', 'c', 's'), ('j', 'q', 'x')
INITIALS = ('zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w')


def phones(syl):
    """jia1 → ('j', 'ia', 1)：照模型詞典的寫法（零聲母 AA/EE/OO、ü 寫 v、zhi 的 i 寫 ir、zi 的 i 寫 i0）"""
    m = re.fullmatch(r'([a-zü]+)([1-5])', syl)
    if not m: raise ValueError(f'拼音要帶聲調數字：{syl}')
    s, tone = m.group(1).replace('ü', 'v'), int(m.group(2))
    ini = next((i for i in INITIALS if s.startswith(i) and len(s) > len(i)), '')
    fin = s[len(ini):]
    if not ini: ini = {'a': 'AA', 'e': 'EE', 'o': 'OO'}.get(fin[0], '')
    if not ini: raise ValueError(f'不認得的拼音：{syl}')
    if ini in JQX or ini == 'y': fin = re.sub(r'^u', 'v', fin)
    if fin == 'i' and ini in ZH_IR: fin = 'ir'
    if fin == 'i' and ini in Z_I0: fin = 'i0'
    return ini, fin, tone


def lexicon_with_readings(model, work, t2s):
    src = Path(model) / 'lexicon.txt'
    lines = src.read_text(encoding='utf-8').splitlines()
    single = set()
    for ln in lines:
        p = ln.split(' ')
        if len(p) == 5 and len(p[0]) == 1: single.add(' '.join(p[1:]))
    mine, words = [], set()
    for ln in (ROOT / 'scripts' / 'lotus-readings.tsv').read_text(encoding='utf-8').splitlines():
        if not ln.strip() or ln.startswith('#'): continue
        word, py = ln.split('\t')[:2]
        word = t2s.convert(word)
        ph, tones = [], []
        for syl in py.split():
            i, f, t = phones(syl)
            if f'{i} {f} {t} {t}' not in single: raise ValueError(f'{word} 的 {syl}（{i} {f} {t}）在詞典裡找不到同音的單字')
            ph += [i, f]; tones += [str(t), str(t)]
        if len(py.split()) != len(word): raise ValueError(f'{word} 的拼音個數不對')
        mine.append(' '.join([word] + ph + tones)); words.add(word)
    for f in ('model.onnx', 'tokens.txt', 'phone.fst', 'date.fst', 'number.fst'):
        dst = Path(work) / f
        if not dst.exists():
            try: os.symlink(Path(model).resolve() / f, dst)
            except OSError: shutil.copyfile(Path(model).resolve() / f, dst)  # Windows 不是管理员、没开开发人员模式就不能建符号链接：复制
    (Path(work) / 'lexicon.txt').write_text('\n'.join(mine + [ln for ln in lines if ln.split(' ', 1)[0] not in words]) + '\n', encoding='utf-8')
    return len(mine)


def mp3(samples, sr, path):
    import lameenc, numpy as np
    enc = lameenc.Encoder(); enc.set_bit_rate(48); enc.set_in_sample_rate(sr); enc.set_channels(1); enc.set_quality(2)
    pcm = (np.clip(samples, -1, 1) * 32767).astype('<i2').tobytes()
    Path(path).write_bytes(enc.encode(pcm) + enc.flush())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', required=True); ap.add_argument('--out', required=True)
    ap.add_argument('--text', default=str(ROOT / 'public/lecture-media/lotus/lotus-text.json'))
    ap.add_argument('--chapters', default=''); ap.add_argument('--sample', action='store_true')
    ap.add_argument('--speed', type=float, default=0.85); ap.add_argument('--gap', type=float, default=0.45)
    a = ap.parse_args()
    import numpy as np, sherpa_onnx, opencc
    t2s = opencc.OpenCC('t2s')
    work = tempfile.mkdtemp(prefix='lotus-tts-')
    try:
        n = lexicon_with_readings(a.model, work, t2s)
        cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
            vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=f'{work}/model.onnx', lexicon=f'{work}/lexicon.txt', tokens=f'{work}/tokens.txt'),
            num_threads=os.cpu_count() or 2), rule_fsts=f'{work}/phone.fst,{work}/date.fst,{work}/number.fst', max_num_sentences=1)
        tts = sherpa_onnx.OfflineTts(cfg)
        text = json.loads(Path(a.text).read_text(encoding='utf-8'))
        chs = text['chapters']
        if a.sample:
            c16 = chs[15]; k = next(i for i, s in enumerate(c16['sentences']) if '自我得佛來' in s)
            jobs = [('lotus-sample', '妙法蓮華經 讀誦樣本', [chs[0]['title']] + chs[0]['sentences'][:10] + [c16['title']] + c16['sentences'][k:k + 8])]
        else:
            want = {int(x) for x in a.chapters.split(',') if x} or set(range(1, 29))
            jobs = [(f'lotus-{c["n"]:02d}', f'妙法蓮華經 {c["title"]}', [f'妙法蓮華經{c["title"]}'] + c['sentences']) for c in chs if c['n'] in want]
        os.makedirs(a.out, exist_ok=True)
        episodes = []
        for eid, title, sentences in jobs:
            t0, t, parts, cues, sr = time.time(), 0.0, [], [], 44100
            for s in sentences:
                g = tts.generate(t2s.convert(s.replace('　', '，')), sid=0, speed=a.speed)
                sr = g.sample_rate; x = np.asarray(g.samples, dtype=np.float32)
                cues.append({'start': round(t, 2), 'end': round(t + len(x) / sr, 2), 'text': s})
                parts += [x, np.zeros(int(a.gap * sr), dtype=np.float32)]; t += len(x) / sr + a.gap
            mp3(np.concatenate(parts), sr, Path(a.out) / f'{eid}.mp3')
            episodes.append({'id': eid, 'kind': 'audio', 'title': title, 'speaker': '語音合成讀誦（MeloTTS）',
                             'source': '經文：CBETA 電子佛典 T09 No. 262（非營利使用）；聲音：MeloTTS（MIT）合成',
                             'file': f'lotus/{eid}.mp3', 'duration': round(t, 2), 'cues': cues})
            print(f'{eid} {title}：{len(sentences)} 句、{t / 60:.1f} 分鐘、合成 {time.time() - t0:.0f} 秒', flush=True)
        (Path(a.out) / ('lotus-sample.json' if a.sample else 'lotus-episodes.json')).write_text(json.dumps(episodes, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(f'讀音表 {n} 條', flush=True)
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == '__main__':
    main()
