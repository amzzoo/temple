// 把编好的 H.264（和 AAC）装进 mp4，不用别的软件。moov 放前面，网页可以边下边放。
const u32 = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((x, i) => b.writeUInt32BE(x >>> 0, i * 4)); return b; }, u16 = (...v) => { const b = Buffer.alloc(v.length * 2); v.forEach((x, i) => b.writeUInt16BE(x & 65535, i * 2)); return b; };
const box = (type, ...parts) => { const body = Buffer.concat(parts); return Buffer.concat([u32(body.length + 8), Buffer.from(type, 'latin1'), body]); };
const UNIT = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000), BT709 = Buffer.concat([Buffer.from('nclx'), u16(1, 1, 1), Buffer.from([0])]);

// video：{ avcC, frames: [{ data, key }], w, h, fps }；audio（可以没有）：{ config, frames: [data], rate, channels }，一格 1024 个取样
export function mp4({ video, audio }) {
  const { w, h, fps } = video, SCALE = 90000, step = SCALE / fps, tracks = [];
  const size = (list) => list.reduce((n, d) => n + d.length, 0), secs = video.frames.length / fps;
  const table = (data) => Buffer.concat([box('stsz', u32(0, 0, data.length), u32(...data.map((d) => d.length))), box('stsc', u32(0, 1, 1, data.length, 1))]);
  const trak = (id, scale, units, kind, media, entry, samples, extra) => (off) => box('trak',
    box('tkhd', u32(3, 0, 0, id, 0, Math.round(secs * 1000), 0, 0), u16(0, 0, kind === 'soun' ? 0x100 : 0, 0), UNIT, u32(kind === 'vide' ? w * 65536 : 0, kind === 'vide' ? h * 65536 : 0)),
    box('mdia', box('mdhd', u32(0, 0, 0, scale, units), u16(0x55c4, 0)), box('hdlr', u32(0, 0), Buffer.from(kind), u32(0, 0, 0), Buffer.from([0])),
      box('minf', media, box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))), box('stbl', box('stsd', u32(0, 1), entry), extra, table(samples), box('stco', u32(0, 1, off))))));
  const pictures = video.frames.map((f) => f.data), keys = video.frames.flatMap((f, i) => (f.key ? [i + 1] : []));
  const avc1 = box('avc1', u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(w, h), u32(0x480000, 0x480000, 0), u16(1), Buffer.alloc(32), u16(24, 0xffff), box('avcC', video.avcC), box('colr', BT709));
  tracks.push({ data: pictures, make: trak(1, SCALE, pictures.length * step, 'vide', box('vmhd', u32(1, 0, 0)), avc1, pictures, Buffer.concat([box('stts', u32(0, 1, pictures.length, step)), box('stss', u32(0, keys.length, ...keys))])) });
  if (audio) {
    const d = (tag, b) => Buffer.concat([Buffer.from([tag, b.length]), b]);
    const esds = box('esds', u32(0), d(3, Buffer.concat([u16(2), Buffer.from([0]), d(4, Buffer.concat([Buffer.from([0x40, 0x15, 0, 0, 0]), u32(0, 0), d(5, audio.config)])), d(6, Buffer.from([2]))])));
    const mp4a = box('mp4a', u32(0), u16(0, 1), u32(0, 0), u16(audio.channels, 16, 0, 0), u32(audio.rate * 65536), esds);
    tracks.push({ data: audio.frames, make: trak(2, audio.rate, audio.frames.length * 1024, 'soun', box('smhd', u32(0, 0)), mp4a, audio.frames, box('stts', u32(0, 1, audio.frames.length, 1024))) });
  }
  const ftyp = box('ftyp', Buffer.from('isom'), u32(512), Buffer.from('isomiso2avc1mp41'));
  const moov = (at) => { let off = at; return box('moov', box('mvhd', u32(0, 0, 0, 1000, Math.round(secs * 1000), 0x10000), u16(0x100, 0), u32(0, 0), UNIT, u32(0, 0, 0, 0, 0, 0, tracks.length + 1)), ...tracks.map((t) => { const o = off; off += size(t.data); return t.make(o); })); };
  const head = ftyp.length + moov(0).length + 8, all = tracks.flatMap((t) => t.data);
  return Buffer.concat([ftyp, moov(head), u32(size(all) + 8), Buffer.from('mdat'), ...all]);
}
