// 从每一格的 [平均多亮, 有多少变化, 和上一格差多少]（shim.js 的 gauge）找出黑帧、空白、冻结、跳格。
export function trouble(name, gauges, head = 0, fps = 30) {
  const out = [], at = (i) => `${name} 第 ${i} 格（${(i / fps).toFixed(1)} 秒）`, first = (test, text) => { const k = gauges.map((g, i) => (test(g, i) ? i : -1)).filter((i) => i >= 0); if (k.length) out.push(`${at(k[0])}起 ${k.length} 格${text}`); };
  first((g) => g[0] < 8, '几乎全黑'); first((g) => g[0] >= 8 && g[1] < 3, '一片空白');
  let still = 0; gauges.forEach((g, i) => { still = i && g[2] >= 0 && g[2] < .004 ? still + 1 : 0; if (still === 8) out.push(`${at(i - 7)}起画面不动（冻结）`); });
  // 跳：比前后几格的变化大很多；交叠的那几格不算
  gauges.forEach((g, i) => { if (i < head + 2 || i > gauges.length - 3) return; const near = [i - 2, i - 1, i + 1, i + 2].map((k) => gauges[k][2]), top = Math.max(...near); if (g[2] > 1.2 && g[2] > top * 3) out.push(`${at(i)}突然跳了一下（${g[2]}，前后 ${top}）`); });
  return out;
}
