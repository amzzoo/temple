# 《妙法蓮華經》字幕用文字（#76）

- 經文：後秦鳩摩羅什譯《妙法蓮華經》七卷二十八品（大正藏 T09 No. 262），只取二十八品本文，不含卷首的御製序、弘傳序和附文。
- 來源：CBETA 電子佛典（財團法人佛教電子佛典基金會，https://www.cbeta.org/ ），`https://github.com/cbeta-org/xml-p5` 的 `T/T09/T09n0262.xml`。提交編號和原檔 SHA-256 記在 `lotus-text.json` 的 `from`。
- 授權：CBETA 的條件是"Available for non-commercial use when distributed with this header intact."（非營利使用，並附上原表頭）。本站免費、不營利；原表頭一字不改放在 `cbeta-header.xml`，和文字一起發布。畫面上的字幕也要標明出自 CBETA。

## 文字怎麼來的

`node scripts/lotus-text.mjs <T09n0262.xml> public/lecture-media/lotus <xml-p5 的提交編號>`

- 校勘取 `<lem>`，不取異本 `<rdg>`；不取校注、陀羅尼的小字音注和編號（`<note>`）、卷名、譯者行。編號拿掉的地方留一個全形空白，陀羅尼的字才不會黏在一起。
- 缺字（`<g>`）照原文；私用區的字換成表頭的 `normal_unicode`。
- 句子照 CBETA 的標點切：。！？；之後切；超過 28 個字的，再在，、：和全形空白之後切，字幕一次一行。

`lotus-text.json` 的格式：`{title, translator, canon, source, from, chapters: [{n, title, sentences: [...]}]}`。讀誦的聲音和每句的時間（`cues`）另外做（#76）。
