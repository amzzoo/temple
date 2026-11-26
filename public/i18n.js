// 静山寺 · 界面文字。一种语言一段；缺的词条自动用英文。
// 占位符：{n} {m} {r} {c} {t} {sc} {z}（地支）{d}（一天中的时段）
// test/i18n.test.js 会检查每种语言的词条和占位符是否齐全。

export const I18N = {
  zh: {
    lecture_title: "讲堂", lecture_start: "开始听", lecture_stop: "停止听", lecture_retry: "重试", lecture_offline: "连接中，请稍候再听", lecture_error: "媒体暂时无法播放，请重试",
    lecture_wait: "下次开讲：{t}", lecture_listening: "正在收听，与讲堂同步", lecture_loading: "正在接入讲堂…", lecture_join: "点击开始听，接上当前进度", lecture_empty: "暂无节目", lecture_recorded: "录播",
    env_title: "环境预览", env_note: "测试预览，仅影响此窗口的画面。", env_dawn: "日出", env_noon: "正午", env_dusk: "日落",
    env_night: "夜间", env_weather: "天气", env_reset: "恢复实时／默认", env_active: "预览 {t} · {w}", weather_clear: "晴天", weather_overcast: "阴天", weather_rain: "雨天", weather_fog: "雾天",
    _n: '简体中文', _html: 'zh-CN', name: '静山寺', plaque: '静 山 寺', tagline: '山中一座小寺<br>与大家静静同在', enter: '入寺', tip: '戴上耳机，效果更好',
    full: '寺中已满（{n} 人），请稍后再来', busy: '这个网络已有太多人在寺中，请稍后再来', origin: '请从静山寺的正式网址进入', version: '静山寺已更新，请刷新页面', replaced: '静山寺已在另一个窗口打开', refresh: '刷新', flood: '操作太频繁，连接已断开。请稍后刷新页面',
    connecting: '正在入寺…', offline: '暂时连不上寺里，正在重试…', offline_act: '还没连上寺里，暂时不能这样做',
    demo_banner: '演示：这里的其他人都是模拟的，不是真人', demo_count: '演示',
    online: '此刻 {n} 人在寺中', door_in: '可以进去，里面有 {n} 人', sound_on: '声音已开', sound_off: '已静音', time_btn: "环境预览", time_slider: '时辰', lang_btn: '语言',
    a_incense: '上香', a_bell: '敲钟', a_worship: '礼拜', a_beads: '念珠', a_lamp: '点灯', a_sit: '静坐', hint: '点地面走过去 · 拖动转视角', no_webgl: '这个浏览器不能显示 3D 画面（WebGL）。请换用最新版的 Chrome、Edge、Safari 或 Firefox。', bow_pop: '向对方鞠躬',
    sit_t: '静坐', sit_d: '选一段时间。钟声响起时开始，<br>再次响起时圆满。', min: '{n} 分', cancel: '取消', lamp_t: '点一盏灯', lamp_d: '灯会在灯台上亮一个小时，大家都看得到。', lamp_ph: '写下心愿（只留在你心里，不会上传，也不会保存）', lamp_go: '点亮',
    beads_round: '第 {r} 圈 · 共 {c} 颗', beads_total: '今日（UTC）寺中共拨念珠 {n} 颗', beads_tip: '轻点任意处，拨一颗', beads_close: '收起念珠', sit_run: '静 坐 中', sit_stop: '出定',
    t_prev: '预览 {t} · {sc}', t_now_label: '此刻 · {sc}', t_now_btn: '回到此刻',
    slow_incense: '香已上好，稍候再上', slow_bell: '钟声尚在回荡，稍候再敲', slow_worship: '稍歇片刻，再行礼拜', slow_lamp: '灯已点亮，稍候再点一盏', slow_wait: '稍候片刻',
    mine_incense: '你的香还在燃着', mine_lamp: '你的灯还亮着', full_incense: '香炉已满，稍候再上', full_lamp: '灯台已满，稍候再点', pair_bow: '刚向对方鞠过躬了', gone: '对方已经离开了', away_target: '对方暂离中',
    lamp_done: '灯已点亮，愿所愿皆安', sit_done: '静坐圆满 · {m} 分钟', sit_out: '出定', my_cushion: '这是你的蒲团', bowed_you: '有一位访客向你鞠躬', bow_back_btn: '回礼', bowed_back: '对方向你回礼', med_bows: '静坐时有 {n} 位访客向你鞠躬',
    bell_morning: '晨钟响起', bell_evening: '暮钟响起', me: '你',
    a_gassho: '合掌', a_muyu: '木鱼', far: '离得太远了，走近一些再试', blocked: '那里走不过去', name_fmt: '{a}{b}',
    name_adj: ['慧', '静', '觉', '了', '圆', '妙', '淳', '智', '弘', '真', '寂', '澄', '玄', '融', '慎', '守'],
    name_noun: ['明', '安', '心', '云', '林', '如', '曦', '然', '月', '峰', '禅', '泉', '定', '岩', '舟', '松'],
    sl_incense: '上香|香', sl_bell: '敲钟|钟', sl_worship: '礼拜|拜|三拜', sl_gassho: '合掌', sl_muyu: '木鱼|敲木鱼', sl_bow: '鞠躬', sl_beads: '念珠|数珠', sl_lamp: '点灯|灯', sl_sit: '静坐|打坐|坐', sl_help: '帮助|命令', sl_key: '快捷键', cmd_ph: '输入命令，例如 /鞠躬 或 /帮助', cmd_label: '动作命令', no_chat: '这里不能聊天，只能输入 / 开头的动作命令', cmd_unknown: '没有这个命令：/{c}。输入 /帮助 看全部命令', cmd_help: '命令：{list}', pick_first: '请先选中一个人（点他，或按 Tab）', key_set: '{a} 的快捷键改成 {k}', key_bad: '快捷键只能是一个字母或数字', did_gassho: '你合掌', did_muyu: '你敲木鱼',
    scene_label: '寺院庭院。按 Tab 依次选中附近的人，按 Enter 鞠躬',
    sel_who: '已选中：{name}，约 {m} 米。按 Enter 鞠躬，Esc 取消', nobody_near: '附近没有其他人',
    parts: ['深夜', '黎明前', '清晨', '上午', '正午', '午后', '黄昏', '夜', '深夜'], sc: '{z}时 · {d}',
  },
  'zh-Hant': {
    lecture_title: "講堂", lecture_start: "開始聽", lecture_stop: "停止聽", lecture_retry: "重試", lecture_offline: "連線中，請稍候再聽", lecture_error: "媒體暫時無法播放，請重試",
    lecture_wait: "下次開講：{t}", lecture_listening: "正在收聽，與講堂同步", lecture_loading: "正在接入講堂…", lecture_join: "點擊開始聽，接上目前進度", lecture_empty: "暫無節目", lecture_recorded: "錄播",
    env_title: "環境預覽", env_note: "測試預覽，只影響此視窗的畫面。", env_dawn: "日出", env_noon: "正午", env_dusk: "日落",
    env_night: "夜間", env_weather: "天氣", env_reset: "恢復即時／預設", env_active: "預覽 {t} · {w}", weather_clear: "晴天", weather_overcast: "陰天", weather_rain: "雨天", weather_fog: "霧天",
    _n: '繁體中文', _html: 'zh-Hant', name: '靜山寺', plaque: '靜 山 寺', tagline: '山中一座小寺<br>與大家靜靜同在', enter: '入寺', tip: '戴上耳機，效果更好',
    full: '寺中已滿（{n} 人），請稍後再來', busy: '這個網路已有太多人在寺中，請稍後再來', origin: '請從靜山寺的正式網址進入', version: '靜山寺已更新，請重新整理頁面', replaced: '靜山寺已在另一個視窗開啟', refresh: '重新整理', flood: '操作太頻繁，連線已中斷。請稍後重新整理頁面',
    connecting: '正在入寺…', offline: '暫時連不上寺裡，正在重試…', offline_act: '還沒連上寺裡，暫時不能這樣做',
    demo_banner: '展示：這裡的其他人都是模擬的，不是真人', demo_count: '展示',
    online: '此刻 {n} 人在寺中', door_in: '可以進去，裡面有 {n} 人', sound_on: '聲音已開', sound_off: '已靜音', time_btn: "環境預覽", time_slider: '時辰', lang_btn: '語言',
    a_incense: '上香', a_bell: '敲鐘', a_worship: '禮拜', a_beads: '念珠', a_lamp: '點燈', a_sit: '靜坐', hint: '點地面走過去 · 拖動轉視角', no_webgl: '這個瀏覽器不能顯示 3D 畫面（WebGL）。請換用最新版的 Chrome、Edge、Safari 或 Firefox。', bow_pop: '向對方鞠躬',
    sit_t: '靜坐', sit_d: '選一段時間。鐘聲響起時開始，<br>再次響起時圓滿。', min: '{n} 分', cancel: '取消', lamp_t: '點一盞燈', lamp_d: '燈會在燈台上亮一個小時，大家都看得到。', lamp_ph: '寫下心願（只留在你心裡，不會上傳，也不會儲存）', lamp_go: '點亮',
    beads_round: '第 {r} 圈 · 共 {c} 顆', beads_total: '今日（UTC）寺中共撥念珠 {n} 顆', beads_tip: '輕點任意處，撥一顆', beads_close: '收起念珠', sit_run: '靜 坐 中', sit_stop: '出定',
    t_prev: '預覽 {t} · {sc}', t_now_label: '此刻 · {sc}', t_now_btn: '回到此刻',
    slow_incense: '香已上好，稍候再上', slow_bell: '鐘聲尚在迴盪，稍候再敲', slow_worship: '稍歇片刻，再行禮拜', slow_lamp: '燈已點亮，稍候再點一盞', slow_wait: '稍候片刻',
    mine_incense: '你的香還在燃著', mine_lamp: '你的燈還亮著', full_incense: '香爐已滿，稍候再上', full_lamp: '燈台已滿，稍候再點', pair_bow: '剛向對方鞠過躬了', gone: '對方已經離開了', away_target: '對方暫離中',
    lamp_done: '燈已點亮，願所願皆安', sit_done: '靜坐圓滿 · {m} 分鐘', sit_out: '出定', my_cushion: '這是你的蒲團', bowed_you: '有一位訪客向你鞠躬', bow_back_btn: '回禮', bowed_back: '對方向你回禮', med_bows: '靜坐時有 {n} 位訪客向你鞠躬',
    bell_morning: '晨鐘響起', bell_evening: '暮鐘響起', me: '你',
    a_gassho: '合掌', a_muyu: '木魚', far: '離得太遠了，走近一些再試', blocked: '那裡走不過去', name_fmt: '{a}{b}',
    name_adj: ['慧', '靜', '覺', '了', '圓', '妙', '淳', '智', '弘', '真', '寂', '澄', '玄', '融', '慎', '守'],
    name_noun: ['明', '安', '心', '雲', '林', '如', '曦', '然', '月', '峰', '禪', '泉', '定', '巖', '舟', '松'],
    sl_incense: '上香|香', sl_bell: '敲鐘|鐘', sl_worship: '禮拜|拜|三拜', sl_gassho: '合掌', sl_muyu: '木魚|敲木魚', sl_bow: '鞠躬', sl_beads: '念珠|數珠', sl_lamp: '點燈|燈', sl_sit: '靜坐|打坐|坐', sl_help: '說明|指令', sl_key: '快捷鍵', cmd_ph: '輸入指令，例如 /鞠躬 或 /說明', cmd_label: '動作指令', no_chat: '這裡不能聊天，只能輸入 / 開頭的動作指令', cmd_unknown: '沒有這個指令：/{c}。輸入 /說明 看全部指令', cmd_help: '指令：{list}', pick_first: '請先選取一個人（點他，或按 Tab）', key_set: '{a} 的快捷鍵改成 {k}', key_bad: '快捷鍵只能是一個字母或數字', did_gassho: '你合掌', did_muyu: '你敲木魚',
    scene_label: '寺院庭院。按 Tab 依次選取附近的人，按 Enter 鞠躬',
    sel_who: '已選取：{name}，約 {m} 公尺。按 Enter 鞠躬，Esc 取消', nobody_near: '附近沒有其他人',
    parts: ['深夜', '黎明前', '清晨', '上午', '正午', '午後', '黃昏', '夜', '深夜'], sc: '{z}時 · {d}',
  },
  en: {
    lecture_title: "Lecture hall", lecture_start: "Start listening", lecture_stop: "Stop listening", lecture_retry: "Retry", lecture_offline: "Connecting. Please wait.", lecture_error: "Unable to play this recording. Please retry.",
    lecture_wait: "Next session: {t}", lecture_listening: "Listening in sync with the hall", lecture_loading: "Joining the session…", lecture_join: "Start listening to join the current session", lecture_empty: "No program scheduled", lecture_recorded: "Recorded",
    env_title: "Environment preview", env_note: "Test preview. Changes only the view in this window.", env_dawn: "Sunrise", env_noon: "Noon", env_dusk: "Sunset",
    env_night: "Night", env_weather: "Weather", env_reset: "Live / default", env_active: "Preview {t} · {w}", weather_clear: "Clear", weather_overcast: "Overcast", weather_rain: "Rain", weather_fog: "Fog",
    _n: 'English', _html: 'en', name: 'Jingshan Temple', plaque: '静 山 寺', tagline: 'A small temple in the mountains<br>Sit quietly, together', enter: 'Enter', tip: 'Best with headphones',
    full: 'The temple is full ({n} people). Please come back a little later.', busy: 'Too many people from this network are already here. Please come back later.', origin: 'Please enter through the official Jingshan Temple address', version: 'Jingshan Temple has been updated. Please refresh.', replaced: 'Jingshan Temple is open in another window', refresh: 'Refresh', flood: 'Too many actions, so you were disconnected. Please refresh later.',
    connecting: 'Entering the temple…', offline: "Can't reach the temple right now. Retrying…", offline_act: "Not connected yet, so you can't do that right now",
    demo_banner: 'Demo: the other people here are simulated, not real', demo_count: 'Demo',
    online: '{n} here now', door_in: 'You can go in · {n} inside', sound_on: 'Sound on', sound_off: 'Muted', time_btn: "Environment preview", time_slider: 'Time of day', lang_btn: 'Language',
    a_incense: 'Incense', a_bell: 'Bell', a_worship: 'Prostrate', a_beads: 'Beads', a_lamp: 'Lamp', a_sit: 'Sit', hint: 'Tap the ground to walk · Drag to look around', no_webgl: 'This browser cannot show the 3D temple (WebGL). Please use a recent Chrome, Edge, Safari or Firefox.', bow_pop: 'Bow to them',
    sit_t: 'Sit', sit_d: 'Choose a length of time. A bell begins your sitting,<br>and a bell ends it.', min: '{n} min', cancel: 'Cancel', lamp_t: 'Light a lamp', lamp_d: 'Your lamp will glow on the stand for an hour, for everyone to see.', lamp_ph: 'Write a wish (it stays with you, never uploaded or saved)', lamp_go: 'Light it',
    beads_round: 'Round {r} · {c} beads', beads_total: 'Beads counted in the temple today (UTC): {n}', beads_tip: 'Tap anywhere to move one bead', beads_close: 'Put the beads away', sit_run: 'Sitting', sit_stop: 'End',
    t_prev: 'Preview {t} · {sc}', t_now_label: 'Now · {sc}', t_now_btn: 'Back to now',
    slow_incense: 'Your incense is burning. Wait a moment before offering more.', slow_bell: 'The bell is still ringing. Wait a moment.', slow_worship: 'Rest a moment before prostrating again.', slow_lamp: 'Your lamp is lit. Wait a while before lighting another.', slow_wait: 'Wait a moment',
    mine_incense: 'Your incense is still burning', mine_lamp: 'Your lamp is still lit', full_incense: 'The incense burner is full. Please wait a little.', full_lamp: 'The lamp stand is full. Please wait a little.', pair_bow: 'You just bowed to them', gone: 'They have already left', away_target: 'They are away right now',
    lamp_done: 'Your lamp is lit. May your wish come true.', sit_done: 'Sitting complete · {m} min', sit_out: 'Sitting ended', my_cushion: 'This is your cushion', bowed_you: 'Someone bowed to you', bow_back_btn: 'Bow back', bowed_back: 'They bowed back to you', med_bows: '{n} visitors bowed to you while you were sitting',
    bell_morning: 'The morning bell rings', bell_evening: 'The evening bell rings', me: 'You',
    a_gassho: 'Palms together', a_muyu: 'Wooden fish', far: 'Too far away. Walk a little closer and try again.', blocked: 'You can\'t walk there', name_fmt: '{a} {b}',
    name_adj: ['Quiet', 'Distant', 'Gentle', 'Clear', 'Pale', 'Drifting', 'Hidden', 'Bright', 'Evening', 'Dawn', 'Soft', 'Mountain', 'Rain-washed', 'Moonlit', 'Slow', 'Little'],
    name_noun: ['Stream', 'Cloud', 'Wind', 'Pine', 'Leaf', 'Bamboo', 'Brook', 'Snow', 'Star', 'Dew', 'Bell', 'Sparrow', 'Lotus', 'Stone', 'Lantern', 'Mist'],
    sl_incense: 'incense|offer', sl_bell: 'bell|ring', sl_worship: 'worship|prostrate', sl_gassho: 'gassho|palms', sl_muyu: 'muyu|woodenfish', sl_bow: 'bow', sl_beads: 'beads', sl_lamp: 'lamp|light', sl_sit: 'sit|meditate', sl_help: 'help|commands', sl_key: 'key|keys', cmd_ph: 'Type a command, e.g. /bow or /help', cmd_label: 'Action command', no_chat: 'There is no chat here. Only commands starting with / work', cmd_unknown: 'Unknown command: /{c}. Type /help to see all commands', cmd_help: 'Commands: {list}', pick_first: 'Select someone first (tap them, or press Tab)', key_set: 'Shortcut for {a} is now {k}', key_bad: 'A shortcut must be a single letter or digit', did_gassho: 'You put your palms together', did_muyu: 'You strike the wooden fish',
    scene_label: 'Temple courtyard. Press Tab to select people nearby, Enter to bow',
    sel_who: 'Selected: {name}, about {m} m away. Press Enter to bow, Esc to cancel', nobody_near: 'No one else is nearby',
    parts: ['Late night', 'Before dawn', 'Early morning', 'Morning', 'Midday', 'Afternoon', 'Dusk', 'Night', 'Late night'], sc: '{d}',
  },
  th: {
    lecture_title: "หอบรรยายธรรม", lecture_start: "เริ่มฟัง", lecture_stop: "หยุดฟัง", lecture_retry: "ลองอีกครั้ง", lecture_offline: "กำลังเชื่อมต่อ โปรดรอสักครู่", lecture_error: "ยังเล่นสื่อนี้ไม่ได้ โปรดลองอีกครั้ง",
    lecture_wait: "ครั้งถัดไป: {t}", lecture_listening: "กำลังฟังพร้อมกับหอบรรยาย", lecture_loading: "กำลังเข้าร่วม…", lecture_join: "กดเริ่มฟังเพื่อเข้าร่วมช่วงที่กำลังบรรยาย", lecture_empty: "ยังไม่มีกำหนดการ", lecture_recorded: "บันทึกไว้",
    env_title: "ตัวอย่างสภาพแวดล้อม", env_note: "ตัวอย่างทดสอบ เปลี่ยนเฉพาะภาพในหน้าต่างนี้", env_dawn: "พระอาทิตย์ขึ้น", env_noon: "เที่ยงวัน", env_dusk: "พระอาทิตย์ตก",
    env_night: "กลางคืน", env_weather: "สภาพอากาศ", env_reset: "เวลาจริง / ค่าเริ่มต้น", env_active: "ตัวอย่าง {t} · {w}", weather_clear: "ท้องฟ้าแจ่มใส", weather_overcast: "เมฆครึ้ม", weather_rain: "ฝน", weather_fog: "หมอก",
    _n: 'ไทย', _html: 'th', name: 'วัดจิ้งซาน', plaque: '静 山 寺', tagline: 'วัดเล็ก ๆ กลางขุนเขา<br>นั่งสงบนิ่งไปด้วยกัน', enter: 'เข้าวัด', tip: 'ใส่หูฟังจะได้บรรยากาศดีที่สุด',
    full: 'ในวัดเต็มแล้ว ({n} คน) โปรดกลับมาใหม่ภายหลัง', busy: 'มีผู้คนจากเครือข่ายนี้อยู่ในวัดมากเกินไป โปรดกลับมาใหม่ภายหลัง', origin: 'โปรดเข้าผ่านที่อยู่เว็บทางการของวัดจิ้งซาน', version: 'วัดจิ้งซานมีการอัปเดต โปรดรีเฟรชหน้า', replaced: 'วัดจิ้งซานเปิดอยู่ในหน้าต่างอื่น', refresh: 'รีเฟรช', flood: 'ทำรายการถี่เกินไป การเชื่อมต่อถูกตัด โปรดรีเฟรชภายหลัง',
    connecting: 'กำลังเข้าวัด…', offline: 'ยังเชื่อมต่อวัดไม่ได้ กำลังลองใหม่…', offline_act: 'ยังไม่ได้เชื่อมต่อ จึงยังทำไม่ได้ในตอนนี้',
    demo_banner: 'โหมดตัวอย่าง: คนอื่นในวัดเป็นการจำลอง ไม่ใช่คนจริง', demo_count: 'ตัวอย่าง',
    online: 'ขณะนี้มี {n} คนในวัด', door_in: 'เข้าไปได้ ข้างในมี {n} คน', sound_on: 'เปิดเสียง', sound_off: 'ปิดเสียง', time_btn: "ตัวอย่างสภาพแวดล้อม", time_slider: 'ช่วงเวลา', lang_btn: 'ภาษา',
    a_incense: 'ธูป', a_bell: 'ระฆัง', a_worship: 'กราบ', a_beads: 'ประคำ', a_lamp: 'ประทีป', a_sit: 'สมาธิ', hint: 'แตะพื้นเพื่อเดินไป · ลากเพื่อหมุนมุมมอง', no_webgl: 'เบราว์เซอร์นี้แสดงภาพ 3D (WebGL) ไม่ได้ กรุณาใช้ Chrome, Edge, Safari หรือ Firefox รุ่นล่าสุด', bow_pop: 'ไหว้',
    sit_t: 'นั่งสมาธิ', sit_d: 'เลือกระยะเวลา เริ่มเมื่อระฆังดัง<br>และจบเมื่อระฆังดังอีกครั้ง', min: '{n} นาที', cancel: 'ยกเลิก', lamp_t: 'จุดประทีป', lamp_d: 'ประทีปจะส่องสว่างบนแท่นหนึ่งชั่วโมง ทุกคนมองเห็นได้', lamp_ph: 'เขียนคำอธิษฐาน (เก็บไว้ในใจคุณเท่านั้น ไม่มีการอัปโหลดหรือบันทึก)', lamp_go: 'จุด',
    beads_round: 'รอบที่ {r} · รวม {c} เม็ด', beads_total: 'วันนี้ (UTC) ทั้งวัดนับประคำรวม {n} เม็ด', beads_tip: 'แตะที่ใดก็ได้เพื่อนับหนึ่งเม็ด', beads_close: 'เก็บประคำ', sit_run: 'กำลังนั่งสมาธิ', sit_stop: 'ออกจากสมาธิ',
    t_prev: 'ตัวอย่าง {t} · {sc}', t_now_label: 'ขณะนี้ · {sc}', t_now_btn: 'กลับสู่ปัจจุบัน',
    slow_incense: 'จุดธูปแล้ว โปรดรอสักครู่ก่อนจุดอีก', slow_bell: 'เสียงระฆังยังกังวานอยู่ โปรดรอสักครู่', slow_worship: 'พักสักครู่ก่อนกราบอีกครั้ง', slow_lamp: 'จุดประทีปแล้ว โปรดรอสักพักก่อนจุดดวงใหม่', slow_wait: 'โปรดรอสักครู่',
    mine_incense: 'ธูปของคุณยังจุดอยู่', mine_lamp: 'ประทีปของคุณยังสว่างอยู่', full_incense: 'กระถางธูปเต็มแล้ว โปรดรอสักครู่', full_lamp: 'แท่นประทีปเต็มแล้ว โปรดรอสักครู่', pair_bow: 'คุณเพิ่งไหว้อีกฝ่ายไป', gone: 'อีกฝ่ายออกไปแล้ว', away_target: 'อีกฝ่ายไม่อยู่ชั่วคราว',
    lamp_done: 'จุดประทีปแล้ว ขอให้สมดังปรารถนา', sit_done: 'นั่งสมาธิครบ · {m} นาที', sit_out: 'ออกจากสมาธิแล้ว', my_cushion: 'นี่คือเบาะของคุณ', bowed_you: 'มีผู้มาเยือนไหว้คุณ', bow_back_btn: 'ไหว้ตอบ', bowed_back: 'อีกฝ่ายไหว้ตอบคุณ', med_bows: 'ระหว่างนั่งสมาธิ มีผู้มาเยือน {n} คนไหว้คุณ',
    bell_morning: 'ระฆังยามเช้าดังขึ้น', bell_evening: 'ระฆังยามเย็นดังขึ้น', me: 'คุณ',
    a_gassho: 'พนมมือ', a_muyu: 'เคาะมู่หยู', far: 'อยู่ไกลเกินไป เดินเข้าไปใกล้อีกนิดแล้วลองใหม่', blocked: 'เดินไปตรงนั้นไม่ได้', name_fmt: '{b}{a}',
    name_adj: ['เงียบสงบ', 'แห่งภูเขาไกล', 'แผ่วเบา', 'ใสสะอาด', 'จางจาง', 'ล่องลอย', 'ซ่อนเร้น', 'สดใส', 'ยามเย็น', 'ยามรุ่ง', 'นุ่มนวล', 'แห่งขุนเขา', 'หลังฝน', 'ใต้แสงจันทร์', 'เชื่องช้า', 'น้อย'],
    name_noun: ['สายน้ำ', 'เมฆ', 'สายลม', 'ต้นสน', 'ใบไม้', 'ต้นไผ่', 'ลำธาร', 'หิมะ', 'ดวงดาว', 'น้ำค้าง', 'เสียงระฆัง', 'นกกระจอก', 'ดอกบัว', 'ก้อนหิน', 'โคมไฟ', 'สายหมอก'],
    sl_incense: 'จุดธูป|ธูป', sl_bell: 'ตีระฆัง|ระฆัง', sl_worship: 'กราบ|กราบสามครั้ง', sl_gassho: 'พนมมือ', sl_muyu: 'มู่หยู|เคาะมู่หยู', sl_bow: 'ไหว้|โค้งคำนับ', sl_beads: 'ลูกประคำ|ประคำ', sl_lamp: 'จุดโคม|โคม', sl_sit: 'นั่งสมาธิ|สมาธิ', sl_help: 'ช่วยเหลือ|คำสั่ง', sl_key: 'ปุ่มลัด', cmd_ph: 'พิมพ์คำสั่ง เช่น /ไหว้ หรือ /ช่วยเหลือ', cmd_label: 'คำสั่ง', no_chat: 'ที่นี่ไม่มีการแชท ใช้ได้เฉพาะคำสั่งที่ขึ้นต้นด้วย /', cmd_unknown: 'ไม่มีคำสั่งนี้: /{c} พิมพ์ /ช่วยเหลือ เพื่อดูคำสั่งทั้งหมด', cmd_help: 'คำสั่ง: {list}', pick_first: 'เลือกใครสักคนก่อน (แตะที่คนนั้น หรือกด Tab)', key_set: 'ปุ่มลัดของ {a} เปลี่ยนเป็น {k} แล้ว', key_bad: 'ปุ่มลัดต้องเป็นตัวอักษรหรือตัวเลขหนึ่งตัว', did_gassho: 'คุณพนมมือ', did_muyu: 'คุณเคาะมู่หยู',
    scene_label: 'ลานวัด กด Tab เพื่อเลือกคนที่อยู่ใกล้ทีละคน กด Enter เพื่อโค้งคำนับ',
    sel_who: 'เลือกแล้ว: {name} ห่างประมาณ {m} เมตร กด Enter เพื่อโค้งคำนับ กด Esc เพื่อยกเลิก', nobody_near: 'ไม่มีใครอยู่ใกล้ ๆ',
    parts: ['ดึก', 'ก่อนรุ่งสาง', 'เช้าตรู่', 'ช่วงเช้า', 'เที่ยง', 'บ่าย', 'พลบค่ำ', 'กลางคืน', 'ดึก'], sc: '{d}',
  },
  vi: {
    lecture_title: "Giảng đường", lecture_start: "Bắt đầu nghe", lecture_stop: "Dừng nghe", lecture_retry: "Thử lại", lecture_offline: "Đang kết nối. Xin chờ.", lecture_error: "Chưa phát được bản ghi. Vui lòng thử lại.",
    lecture_wait: "Buổi tiếp theo: {t}", lecture_listening: "Đang nghe đồng bộ với giảng đường", lecture_loading: "Đang tham gia…", lecture_join: "Bắt đầu nghe để theo buổi giảng hiện tại", lecture_empty: "Chưa có chương trình", lecture_recorded: "Bản ghi",
    env_title: "Xem trước môi trường", env_note: "Bản xem thử, chỉ thay đổi hình ảnh trong cửa sổ này.", env_dawn: "Bình minh", env_noon: "Giữa trưa", env_dusk: "Hoàng hôn",
    env_night: "Ban đêm", env_weather: "Thời tiết", env_reset: "Thời gian thực / mặc định", env_active: "Xem thử {t} · {w}", weather_clear: "Trời quang", weather_overcast: "Âm u", weather_rain: "Mưa", weather_fog: "Sương mù",
    _n: 'Tiếng Việt', _html: 'vi', name: 'Tĩnh Sơn Tự', plaque: '静 山 寺', tagline: 'Một ngôi chùa nhỏ giữa núi<br>Lặng lẽ ngồi cùng nhau', enter: 'Vào chùa', tip: 'Đeo tai nghe để cảm nhận trọn vẹn',
    full: 'Chùa đã đủ người ({n} người). Xin quay lại sau.', busy: 'Có quá nhiều người từ mạng này đang ở chùa. Xin quay lại sau.', origin: 'Xin vào từ địa chỉ chính thức của Tĩnh Sơn Tự', version: 'Tĩnh Sơn Tự đã được cập nhật. Xin tải lại trang.', replaced: 'Tĩnh Sơn Tự đang mở ở một cửa sổ khác', refresh: 'Tải lại', flood: 'Thao tác quá nhanh nên đã bị ngắt kết nối. Xin tải lại trang sau.',
    connecting: 'Đang vào chùa…', offline: 'Tạm thời chưa kết nối được với chùa, đang thử lại…', offline_act: 'Chưa kết nối, tạm thời chưa thể làm việc này',
    demo_banner: 'Chế độ thử: những người khác ở đây là mô phỏng, không phải người thật', demo_count: 'Thử',
    online: '{n} người đang ở chùa', door_in: 'Có thể vào · bên trong có {n} người', sound_on: 'Đang bật âm thanh', sound_off: 'Đã tắt âm thanh', time_btn: "Xem trước môi trường", time_slider: 'Thời khắc', lang_btn: 'Ngôn ngữ',
    a_incense: 'Hương', a_bell: 'Chuông', a_worship: 'Lễ bái', a_beads: 'Chuỗi hạt', a_lamp: 'Đèn', a_sit: 'Thiền', hint: 'Chạm mặt đất để đi tới · Kéo để xoay góc nhìn', no_webgl: 'Trình duyệt này không hiển thị được hình 3D (WebGL). Hãy dùng Chrome, Edge, Safari hoặc Firefox bản mới.', bow_pop: 'Cúi chào',
    sit_t: 'Ngồi thiền', sit_d: 'Chọn thời gian. Bắt đầu khi tiếng chuông vang lên,<br>kết thúc khi chuông vang lần nữa.', min: '{n} phút', cancel: 'Hủy', lamp_t: 'Thắp một ngọn đèn', lamp_d: 'Đèn sẽ sáng trên đài trong một giờ, mọi người đều thấy.', lamp_ph: 'Viết điều ước (chỉ ở trong lòng bạn, không tải lên, không lưu lại)', lamp_go: 'Thắp đèn',
    beads_round: 'Vòng {r} · tổng {c} hạt', beads_total: 'Hôm nay (UTC) cả chùa đã lần {n} hạt', beads_tip: 'Chạm vào bất kỳ đâu để lần một hạt', beads_close: 'Cất chuỗi hạt', sit_run: 'Đang ngồi thiền', sit_stop: 'Xả thiền',
    t_prev: 'Xem trước {t} · {sc}', t_now_label: 'Bây giờ · {sc}', t_now_btn: 'Về hiện tại',
    slow_incense: 'Hương đã thắp, xin đợi một lát', slow_bell: 'Tiếng chuông còn ngân, xin đợi một lát', slow_worship: 'Nghỉ một lát rồi hãy lễ tiếp', slow_lamp: 'Đèn đã thắp, xin đợi một lúc rồi hãy thắp thêm', slow_wait: 'Xin đợi một lát',
    mine_incense: 'Nén hương của bạn vẫn đang cháy', mine_lamp: 'Ngọn đèn của bạn vẫn đang sáng', full_incense: 'Lư hương đã đầy, xin đợi một lát', full_lamp: 'Đài đèn đã đầy, xin đợi một lát', pair_bow: 'Bạn vừa cúi chào người ấy', gone: 'Người ấy đã rời đi', away_target: 'Người ấy đang tạm vắng',
    lamp_done: 'Đèn đã thắp, cầu mong điều ước thành tựu', sit_done: 'Ngồi thiền viên mãn · {m} phút', sit_out: 'Đã xả thiền', my_cushion: 'Đây là bồ đoàn của bạn', bowed_you: 'Có người cúi chào bạn', bow_back_btn: 'Chào lại', bowed_back: 'Người ấy đã chào lại bạn', med_bows: 'Trong lúc bạn ngồi thiền, có {n} người cúi chào bạn',
    bell_morning: 'Chuông sớm vang lên', bell_evening: 'Chuông chiều vang lên', me: 'Bạn',
    a_gassho: 'Chắp tay', a_muyu: 'Gõ mõ', far: 'Còn xa quá, hãy đến gần thêm một chút rồi thử lại', blocked: 'Không đi tới đó được', name_fmt: '{b} {a}',
    name_adj: ['lặng lẽ', 'núi xa', 'dịu dàng', 'trong veo', 'nhạt nhòa', 'lãng đãng', 'ẩn mình', 'rạng rỡ', 'chiều tà', 'bình minh', 'khẽ khàng', 'miền núi', 'sau mưa', 'dưới trăng', 'chậm rãi', 'nhỏ bé'],
    name_noun: ['Dòng nước', 'Mây', 'Gió', 'Cây thông', 'Chiếc lá', 'Cây trúc', 'Con suối', 'Tuyết', 'Vì sao', 'Giọt sương', 'Tiếng chuông', 'Chim sẻ', 'Hoa sen', 'Hòn đá', 'Ngọn đèn', 'Sương mù'],
    sl_incense: 'thắp hương|dâng hương', sl_bell: 'đánh chuông|chuông', sl_worship: 'lễ lạy|lạy', sl_gassho: 'chắp tay', sl_muyu: 'gõ mõ|mõ', sl_bow: 'cúi chào|chào', sl_beads: 'tràng hạt|lần hạt', sl_lamp: 'thắp đèn|đèn', sl_sit: 'ngồi thiền|thiền', sl_help: 'trợ giúp|lệnh', sl_key: 'phím tắt', cmd_ph: 'Nhập lệnh, ví dụ /cúi chào hoặc /trợ giúp', cmd_label: 'Lệnh', no_chat: 'Ở đây không có trò chuyện. Chỉ dùng được lệnh bắt đầu bằng /', cmd_unknown: 'Không có lệnh này: /{c}. Nhập /trợ giúp để xem tất cả lệnh', cmd_help: 'Lệnh: {list}', pick_first: 'Hãy chọn một người trước (chạm vào họ, hoặc nhấn Tab)', key_set: 'Phím tắt của {a} đã đổi thành {k}', key_bad: 'Phím tắt phải là một chữ cái hoặc chữ số', did_gassho: 'Bạn chắp tay', did_muyu: 'Bạn gõ mõ',
    scene_label: 'Sân chùa. Nhấn Tab để lần lượt chọn người ở gần, Enter để cúi chào',
    sel_who: 'Đã chọn: {name}, cách khoảng {m} m. Nhấn Enter để cúi chào, Esc để hủy', nobody_near: 'Không có ai ở gần',
    parts: ['Khuya', 'Trước bình minh', 'Sáng sớm', 'Buổi sáng', 'Giữa trưa', 'Buổi chiều', 'Hoàng hôn', 'Buổi tối', 'Khuya'], sc: '{d}',
  },
  ja: {
    lecture_title: "講堂", lecture_start: "聴き始める", lecture_stop: "聴くのをやめる", lecture_retry: "再試行", lecture_offline: "接続中です。お待ちください。", lecture_error: "再生できません。もう一度お試しください。",
    lecture_wait: "次の講話：{t}", lecture_listening: "講堂と同じ進行で再生中", lecture_loading: "講話に参加しています…", lecture_join: "聴き始めると現在の進行に合流します", lecture_empty: "予定された講話はありません", lecture_recorded: "録画・録音",
    env_title: "環境プレビュー", env_note: "テスト表示。このウィンドウの見た目だけを変更します。", env_dawn: "日の出", env_noon: "正午", env_dusk: "日没",
    env_night: "夜間", env_weather: "天気", env_reset: "現在時刻・初期設定", env_active: "プレビュー {t} · {w}", weather_clear: "晴れ", weather_overcast: "曇り", weather_rain: "雨", weather_fog: "霧",
    _n: '日本語', _html: 'ja', name: '静山寺', plaque: '静 山 寺', tagline: '山の中の小さなお寺<br>みんなで静かに、ともに', enter: '参拝する', tip: 'ヘッドホンの使用がおすすめです',
    full: '満員です（{n} 人）。しばらくしてからお越しください。', busy: 'このネットワークからの参拝者が多すぎます。しばらくしてからお越しください', origin: '静山寺の正式なアドレスからお入りください', version: '静山寺が更新されました。ページを再読み込みしてください', replaced: '静山寺は別のウィンドウで開いています', refresh: '再読み込み', flood: '操作が多すぎるため、接続を切りました。しばらくしてから再読み込みしてください',
    connecting: 'お寺に入っています…', offline: 'お寺につながりません。再接続しています…', offline_act: 'まだつながっていないため、いまはできません',
    demo_banner: 'デモ：ここにいる他の人はシミュレーションで、実在の人ではありません', demo_count: 'デモ',
    online: 'いま {n} 人が参拝中', door_in: '中に入れます · いま {n} 人', sound_on: '音あり', sound_off: 'ミュート', time_btn: "環境プレビュー", time_slider: '時刻', lang_btn: '言語',
    a_incense: '焼香', a_bell: '鐘', a_worship: '礼拝', a_beads: '数珠', a_lamp: '灯明', a_sit: '坐禅', hint: '地面をタップして歩く · ドラッグで見回す', no_webgl: 'このブラウザでは 3D 画面（WebGL）を表示できません。最新の Chrome・Edge・Safari・Firefox をお使いください。', bow_pop: 'お辞儀する',
    sit_t: '坐禅', sit_d: '時間を選んでください。鐘の音で始まり、<br>もう一度鐘が鳴ったら終わりです。', min: '{n} 分', cancel: 'キャンセル', lamp_t: '灯明をともす', lamp_d: '灯明は一時間ともり、みんなに見えます。', lamp_ph: '願いごとを書く（あなたの心の中だけに。送信も保存もされません）', lamp_go: 'ともす',
    beads_round: '{r} 周目 · 計 {c} 回', beads_total: '本日（UTC）みんなで繰った数珠：{n} 回', beads_tip: 'どこでもタップして一珠ずつ', beads_close: '数珠をしまう', sit_run: '坐禅中', sit_stop: '終える',
    t_prev: 'プレビュー {t} · {sc}', t_now_label: 'いま · {sc}', t_now_btn: '現在に戻る',
    slow_incense: 'お線香をあげました。少し待ってからどうぞ', slow_bell: '鐘の余韻が残っています。少しお待ちください', slow_worship: '少し休んでから、もう一度礼拝を', slow_lamp: '灯明をともしました。しばらくしてからどうぞ', slow_wait: '少しお待ちください',
    mine_incense: 'あなたのお線香はまだ燃えています', mine_lamp: 'あなたの灯明はまだともっています', full_incense: '香炉がいっぱいです。少しお待ちください', full_lamp: '灯台がいっぱいです。少しお待ちください', pair_bow: 'さきほどお辞儀したばかりです', gone: 'その方はもう帰られました', away_target: 'その方はいま席を外しています',
    lamp_done: '灯明をともしました。願いが叶いますように', sit_done: '坐禅を終えました · {m} 分', sit_out: '坐禅を終えました', my_cushion: 'ここがあなたの坐蒲です', bowed_you: 'ある参拝者があなたにお辞儀しました', bow_back_btn: 'お辞儀を返す', bowed_back: '相手がお辞儀を返しました', med_bows: '坐禅中に {n} 人があなたにお辞儀しました',
    bell_morning: '朝の鐘が鳴りました', bell_evening: '夕べの鐘が鳴りました', me: 'あなた',
    a_gassho: '合掌', a_muyu: '木魚', far: '少し遠すぎます。もう少し近づいてからどうぞ', blocked: 'そこへは行けません', name_fmt: '{a}{b}',
    name_adj: ['慧', '静', '覚', '了', '円', '妙', '淳', '智', '弘', '真', '寂', '澄', '玄', '融', '慎', '守'],
    name_noun: ['明', '安', '心', '雲', '林', '如', '曦', '然', '月', '峰', '禅', '泉', '定', '岩', '舟', '松'],
    sl_incense: 'お焼香|焼香|線香', sl_bell: '鐘|鐘をつく', sl_worship: '礼拝|三拝', sl_gassho: '合掌', sl_muyu: '木魚', sl_bow: 'お辞儀|礼', sl_beads: '数珠|念珠', sl_lamp: '灯明|灯', sl_sit: '坐禅|座禅|瞑想', sl_help: 'ヘルプ|コマンド', sl_key: 'ショートカット|キー', cmd_ph: 'コマンドを入力（例：/お辞儀、/ヘルプ）', cmd_label: 'コマンド', no_chat: 'ここではチャットはできません。/ で始まるコマンドだけ使えます', cmd_unknown: 'そのコマンドはありません：/{c}。/ヘルプ で一覧を表示', cmd_help: 'コマンド：{list}', pick_first: '先に相手を選んでください（タップするか Tab）', key_set: '{a} のショートカットを {k} にしました', key_bad: 'ショートカットは英数字 1 文字だけです', did_gassho: '合掌しました', did_muyu: '木魚を打ちました',
    scene_label: '境内の庭。Tab で近くの人を順に選び、Enter でお辞儀',
    sel_who: '選択中：{name}（約 {m} m）。Enter でお辞儀、Esc で取り消し', nobody_near: '近くにほかの人はいません',
    parts: ['深夜', '夜明け前', '早朝', '午前', '正午', '午後', '夕暮れ', '夜', '深夜'], sc: '{z}の刻 · {d}',
  },
  ko: {
    lecture_title: "강당", lecture_start: "듣기 시작", lecture_stop: "듣기 중지", lecture_retry: "다시 시도", lecture_offline: "연결 중입니다. 잠시 기다려 주세요.", lecture_error: "재생할 수 없습니다. 다시 시도해 주세요.",
    lecture_wait: "다음 강의: {t}", lecture_listening: "강당과 같은 진행으로 듣는 중", lecture_loading: "강의에 참여하는 중…", lecture_join: "듣기를 시작하면 현재 진행에 맞춰집니다", lecture_empty: "예정된 강의가 없습니다", lecture_recorded: "녹화·녹음",
    env_title: "환경 미리 보기", env_note: "시험용 미리 보기이며 이 창의 화면만 바뀝니다.", env_dawn: "일출", env_noon: "정오", env_dusk: "일몰",
    env_night: "밤", env_weather: "날씨", env_reset: "현재 시각 / 기본값", env_active: "미리 보기 {t} · {w}", weather_clear: "맑음", weather_overcast: "흐림", weather_rain: "비", weather_fog: "안개",
    _n: '한국어', _html: 'ko', name: '정산사', plaque: '静 山 寺', tagline: '산속의 작은 절<br>함께 고요히 머무는 곳', enter: '절에 들어가기', tip: '이어폰을 끼면 더 좋아요',
    full: '절이 가득 찼습니다({n}명). 잠시 후 다시 와 주세요.', busy: '이 네트워크에서 들어온 사람이 너무 많아요. 잠시 후 다시 와 주세요', origin: '정산사 공식 주소로 들어와 주세요', version: '정산사가 업데이트되었어요. 페이지를 새로고침해 주세요', replaced: '정산사가 다른 창에서 열려 있어요', refresh: '새로고침', flood: '너무 자주 눌러 연결이 끊겼어요. 잠시 후 새로고침해 주세요',
    connecting: '절에 들어가는 중…', offline: '지금은 절에 연결할 수 없어요. 다시 시도하는 중…', offline_act: '아직 연결되지 않아 지금은 할 수 없어요',
    demo_banner: '데모: 여기 있는 다른 사람들은 실제 사람이 아닌 시뮬레이션입니다', demo_count: '데모',
    online: '지금 {n}명이 절에 있어요', door_in: '들어갈 수 있어요 · 안에 {n}명', sound_on: '소리 켬', sound_off: '음소거', time_btn: "환경 미리 보기", time_slider: '시간대', lang_btn: '언어',
    a_incense: '분향', a_bell: '타종', a_worship: '삼배', a_beads: '염주', a_lamp: '연등', a_sit: '좌선', hint: '바닥을 누르면 걸어가요 · 끌어서 둘러보기', no_webgl: '이 브라우저에서는 3D 화면(WebGL)을 볼 수 없어요. 최신 Chrome, Edge, Safari, Firefox를 사용해 주세요.', bow_pop: '합장 인사하기',
    sit_t: '좌선', sit_d: '시간을 고르세요. 종소리와 함께 시작하고,<br>다시 종이 울리면 끝납니다.', min: '{n}분', cancel: '취소', lamp_t: '연등 밝히기', lamp_d: '연등은 한 시간 동안 빛나며, 모두가 볼 수 있어요.', lamp_ph: '소원을 적어 보세요 (마음속에만 남고, 업로드되거나 저장되지 않아요)', lamp_go: '밝히기',
    beads_round: '{r}바퀴 · 모두 {c}알', beads_total: '오늘(UTC) 절에서 함께 돌린 염주: {n}알', beads_tip: '아무 곳이나 누르면 한 알씩 넘어가요', beads_close: '염주 내려놓기', sit_run: '좌선 중', sit_stop: '마치기',
    t_prev: '미리 보기 {t} · {sc}', t_now_label: '지금 · {sc}', t_now_btn: '현재로 돌아가기',
    slow_incense: '향을 올렸어요. 잠시 후 다시 올려 주세요', slow_bell: '종소리가 아직 울리고 있어요. 잠시만요', slow_worship: '잠시 쉬었다가 다시 삼배하세요', slow_lamp: '연등을 밝혔어요. 잠시 후 다시 밝혀 주세요', slow_wait: '잠시만 기다려 주세요',
    mine_incense: '올린 향이 아직 타고 있어요', mine_lamp: '밝힌 연등이 아직 켜져 있어요', full_incense: '향로가 가득 찼어요. 잠시만 기다려 주세요', full_lamp: '연등을 걸 자리가 없어요. 잠시만 기다려 주세요', pair_bow: '방금 그분께 인사했어요', gone: '그분은 이미 떠났어요', away_target: '그분은 잠시 자리를 비웠어요',
    lamp_done: '연등을 밝혔어요. 소원이 이루어지기를', sit_done: '좌선을 마쳤어요 · {m}분', sit_out: '좌선을 마쳤어요', my_cushion: '여기가 내 방석이에요', bowed_you: '누군가 합장 인사를 건넸어요', bow_back_btn: '답례하기', bowed_back: '상대가 답례했어요', med_bows: '좌선하는 동안 {n}명이 합장 인사를 건넸어요',
    bell_morning: '새벽 종이 울립니다', bell_evening: '저녁 종이 울립니다', me: '나',
    a_gassho: '합장', a_muyu: '목탁', far: '너무 멀어요. 조금 더 가까이 가서 다시 해 보세요', blocked: '그곳으로는 갈 수 없어요', name_fmt: '{a}{b}',
    name_adj: ['혜', '정', '각', '요', '원', '묘', '순', '지', '홍', '진', '적', '징', '현', '융', '신', '수'],
    name_noun: ['명', '안', '심', '운', '림', '여', '희', '연', '월', '봉', '선', '천', '정', '암', '주', '송'],
    sl_incense: '분향|향', sl_bell: '타종|종', sl_worship: '절|삼배', sl_gassho: '합장', sl_muyu: '목탁', sl_bow: '인사|반배', sl_beads: '염주', sl_lamp: '연등|등', sl_sit: '명상|좌선', sl_help: '도움말|명령어', sl_key: '단축키', cmd_ph: '명령어 입력 (예: /인사, /도움말)', cmd_label: '명령어', no_chat: '여기서는 채팅을 할 수 없어요. / 로 시작하는 명령어만 쓸 수 있어요', cmd_unknown: '없는 명령어예요: /{c}. /도움말 을 입력하면 모든 명령어를 볼 수 있어요', cmd_help: '명령어: {list}', pick_first: '먼저 한 사람을 선택하세요 (탭하거나 Tab)', key_set: '{a}의 단축키를 {k}(으)로 바꿨어요', key_bad: '단축키는 글자나 숫자 하나만 돼요', did_gassho: '합장했어요', did_muyu: '목탁을 쳤어요',
    scene_label: '절 마당. Tab으로 근처 사람을 차례로 선택하고 Enter로 인사',
    sel_who: '선택됨: {name}, 약 {m}m 거리. Enter로 인사, Esc로 취소', nobody_near: '근처에 다른 사람이 없어요',
    parts: ['깊은 밤', '새벽 전', '이른 아침', '오전', '정오', '오후', '해 질 녘', '밤', '깊은 밤'], sc: '{d}',
  },
};

export const LANGS = Object.keys(I18N);
export const CJK = new Set(['zh', 'zh-Hant', 'ja', 'ko']);

export function detectLang(saved) {
  const q = new URLSearchParams(location.search).get('lang');
  if (q && I18N[q]) return q;
  if (saved && I18N[saved]) return saved;
  const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']).map((s) => String(s).toLowerCase());
  for (const l of list) {
    if (l.startsWith('zh')) return /hant|tw|hk|mo/.test(l) ? 'zh-Hant' : 'zh';
    const base = l.split('-')[0];
    if (I18N[base]) return base;
  }
  return 'en';
}

export function format(s, v) {
  if (typeof s !== 'string' || !v) return s;
  for (const k in v) s = s.split('{' + k + '}').join(v[k]);
  return s;
}

// 服务器分配的名字编号 n → 这种语言里的名字（组合规则见 shared/rules.js 的 NAME_ADJ）
export function personName(lang, n) {
  const d = I18N[lang] || I18N.en, A = d.name_adj.length;
  n = Math.abs(n | 0) % (A * d.name_noun.length);
  return format(d.name_fmt, { a: d.name_adj[n % A], b: d.name_noun[Math.floor(n / A)] });
}

export const translator = (lang) => (k, v) => format(I18N[lang][k] ?? I18N.en[k] ?? k, v);
