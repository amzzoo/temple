// 静山寺 · 到了一处新地方，画面上方浮出地名和它在哪里，几秒后淡去（#717）。
// 是界面上的字，不放进场景（维护者：不要指示牌）。只在服务器确认换了地图以后显示；重连、同一处不再显示。
// 档放在 scene3d/ 是因为那里照档名自动有路由，不用改 server/。

// 小字：这一处在哪里。山水寺院的地名原来只有中、英文，其余语言的在 NAMES
export const PLACES = {
  zh: { nalanda: '古印度 · 摩揭陀国', bamboo: '古印度 · 王舍城', mountain: '山中 · 林间 · 湖畔', sumeru: '大海中央 · 世界的中心', trayastrimsa: '须弥山顶 · 第二层天', yama: '忉利天之上 · 第三层天', tushita: '夜摩天之上 · 第四层天', nirmanarati: '兜率天之上 · 第五层天', paranirmita: '化乐天之上 · 第六层天', mogao: '敦煌 · 鸣沙山下的石窟', ajanta: '古印度 · 河谷崖上的石窟', borobudur: '古爪哇 · 克杜平原', songyue: '嵩山 · 北魏所建，照唐碑所记', sanchi: '中印度 · 公元一世纪，塔门刚立好', naga: '须弥山岸边 · 大海之下', jeta: '古印度 · 舍卫城南', gijjhakuta: '古印度 · 王舍城外的山', foguang: '五台山 · 唐代的大殿', samye: '吐蕃 · 雅鲁藏布江北岸', jingshansong: '杭州 · 南宋的禅寺' },
  'zh-Hant': { nalanda: '古印度 · 摩揭陀國', bamboo: '古印度 · 王舍城', mountain: '山中 · 林間 · 湖畔', sumeru: '大海中央 · 世界的中心', trayastrimsa: '須彌山頂 · 第二層天', yama: '忉利天之上 · 第三層天', tushita: '夜摩天之上 · 第四層天', nirmanarati: '兜率天之上 · 第五層天', paranirmita: '化樂天之上 · 第六層天', mogao: '敦煌 · 鳴沙山下的石窟', ajanta: '古印度 · 河谷崖上的石窟', borobudur: '古爪哇 · 克杜平原', songyue: '嵩山 · 北魏所建，照唐碑所記', sanchi: '中印度 · 公元一世紀，塔門剛立好', naga: '須彌山岸邊 · 大海之下', jeta: '古印度 · 舍衛城南', gijjhakuta: '古印度 · 王舍城外的山', foguang: '五臺山 · 唐代的大殿', samye: '吐蕃 · 雅魯藏布江北岸', jingshansong: '杭州 · 南宋的禪寺' },
  en: { nalanda: 'Ancient India · Magadha', bamboo: 'Ancient India · Rajagriha', mountain: 'Hills · Forest · Lakeside', sumeru: 'Amid the great ocean · Centre of the world', trayastrimsa: 'Summit of Mount Sumeru · The second heaven', yama: 'Above Trayastrimsa · The third heaven', tushita: 'Above Yama · The fourth heaven', nirmanarati: 'Above Tushita · The fifth heaven', paranirmita: 'Above Nirmanarati · The sixth heaven', mogao: 'Dunhuang · Caves below the Singing Sands', ajanta: 'Ancient India · Caves above a river gorge', borobudur: 'Ancient Java · The Kedu plain', songyue: 'Mount Song · Northern Wei founding, after a Tang stele', sanchi: 'Central India · First century, its gateways newly raised', naga: 'Off the shore of Mount Sumeru · Beneath the ocean', jeta: 'Ancient India · South of Shravasti', gijjhakuta: 'Ancient India · The hills of Rajagriha', foguang: 'Mount Wutai · A Tang-dynasty hall', samye: 'Tibetan Empire · North bank of the Yarlung Tsangpo', jingshansong: 'China · A Chan monastery of the Southern Song' },
  th: { nalanda: 'อินเดียโบราณ · แคว้นมคธ', bamboo: 'อินเดียโบราณ · กรุงราชคฤห์', mountain: 'ภูเขา · ป่า · ริมทะเลสาบ', sumeru: 'กลางมหาสมุทร · ศูนย์กลางของโลก', trayastrimsa: 'ยอดเขาพระสุเมรุ · สวรรค์ชั้นที่ 2', yama: 'เหนือดาวดึงส์ · สวรรค์ชั้นที่ 3', tushita: 'เหนือชั้นยามา · สวรรค์ชั้นที่ 4', nirmanarati: 'เหนือชั้นดุสิต · สวรรค์ชั้นที่ 5', paranirmita: 'เหนือชั้นนิมมานรดี · สวรรค์ชั้นที่ 6', mogao: 'ตุนหวง · ถ้ำหินใต้ภูเขาทราย', ajanta: 'อินเดียโบราณ · ถ้ำบนผาเหนือหุบแม่น้ำ', borobudur: 'ชวาโบราณ · ที่ราบเกอดู', songyue: 'เขาซง · สร้างสมัยเว่ยเหนือ แสดงตามจารึกสมัยถัง', sanchi: 'อินเดียตอนกลาง · คริสต์ศตวรรษที่ 1 ซุ้มประตูเพิ่งสร้างเสร็จ', naga: 'ริมฝั่งเขาพระสุเมรุ · ใต้มหาสมุทร', jeta: 'อินเดียโบราณ · ทางใต้ของกรุงสาวัตถี', gijjhakuta: 'อินเดียโบราณ · ภูเขานอกกรุงราชคฤห์', foguang: 'เขาอู่ไถ · วิหารสมัยราชวงศ์ถัง', samye: 'จักรวรรดิทิเบต · ฝั่งเหนือแม่น้ำยาร์ลุงซังโป', jingshansong: 'หางโจว · วัดเซนสมัยราชวงศ์ซ่งใต้' },
  vi: { nalanda: 'Ấn Độ cổ · Nước Ma Kiệt Đà', bamboo: 'Ấn Độ cổ · Thành Vương Xá', mountain: 'Núi · Rừng · Bờ hồ', sumeru: 'Giữa biển lớn · Trung tâm thế giới', trayastrimsa: 'Đỉnh núi Tu Di · Tầng trời thứ hai', yama: 'Trên cõi Đao Lợi · Tầng trời thứ ba', tushita: 'Trên cõi Dạ Ma · Tầng trời thứ tư', nirmanarati: 'Trên cõi Đâu Suất · Tầng trời thứ năm', paranirmita: 'Trên cõi Hóa Lạc · Tầng trời thứ sáu', mogao: 'Đôn Hoàng · Hang đá dưới chân núi Minh Sa', ajanta: 'Ấn Độ cổ · Hang đá trên vách thung lũng sông', borobudur: 'Java cổ · Đồng bằng Kedu', songyue: 'Tung Sơn · Dựng thời Bắc Ngụy, theo bia ký đời Đường', sanchi: 'Trung Ấn Độ · Thế kỷ I, các cổng đá vừa dựng xong', naga: 'Bên bờ núi Tu Di · Dưới biển lớn', jeta: 'Ấn Độ cổ · Phía nam thành Xá Vệ', gijjhakuta: 'Ấn Độ cổ · Núi ngoài thành Vương Xá', foguang: 'Ngũ Đài Sơn · Đại điện thời Đường', samye: 'Đế quốc Thổ Phồn · Bờ bắc sông Yarlung Tsangpo', jingshansong: 'Hàng Châu · Thiền viện thời Nam Tống' },
  ja: { nalanda: '古代インド · マガダ国', bamboo: '古代インド · 王舎城', mountain: '山 · 林 · 湖のほとり', sumeru: '大海の中央 · 世界の中心', trayastrimsa: '須弥山の頂 · 第二の天', yama: '忉利天の上 · 第三の天', tushita: '夜摩天の上 · 第四の天', nirmanarati: '兜率天の上 · 第五の天', paranirmita: '化楽天の上 · 第六の天', mogao: '敦煌 · 鳴沙山のふもとの石窟', ajanta: '古代インド · 渓谷の崖の石窟', borobudur: '古代ジャワ · クドゥ平野', songyue: '嵩山 · 北魏の創建、唐の碑文が記す姿', sanchi: '中インド · 一世紀、塔門が建ったばかりの頃', naga: '須弥山の岸辺 · 大海の底', jeta: '古代インド · 舎衛城の南', gijjhakuta: '古代インド · 王舎城の外の山', foguang: '五台山 · 唐代の大殿', samye: '吐蕃 · ヤルンツァンポ川の北岸', jingshansong: '杭州 · 南宋の禅寺' },
  ko: { nalanda: '고대 인도 · 마가다국', bamboo: '고대 인도 · 왕사성', mountain: '산 · 숲 · 호숫가', sumeru: '큰 바다 한가운데 · 세계의 중심', trayastrimsa: '수미산 꼭대기 · 둘째 하늘', yama: '도리천 위 · 셋째 하늘', tushita: '야마천 위 · 넷째 하늘', nirmanarati: '도솔천 위 · 다섯째 하늘', paranirmita: '화락천 위 · 여섯째 하늘', mogao: '둔황 · 명사산 아래 석굴', ajanta: '고대 인도 · 강 골짜기 벼랑의 석굴', borobudur: '고대 자바 · 케두 평원', songyue: '숭산 · 북위 때 창건, 당나라 비문에 적힌 모습', sanchi: '중인도 · 1세기, 탑문이 막 세워진 때', naga: '수미산 기슭 · 큰 바다 아래', jeta: '고대 인도 · 사위성 남쪽', gijjhakuta: '고대 인도 · 왕사성 밖의 산', foguang: '오대산(중국) · 당나라 때의 대전', samye: '토번 · 야룽창포강 북쪽 기슭', jingshansong: '항저우 · 남송 시대의 선종 사찰' },
  my: { nalanda: 'ရှေးဟောင်း အိန္ဒိယ · မဂဓတိုင်း', bamboo: 'ရှေးဟောင်း အိန္ဒိယ · ရာဇဂြိုဟ်မြို့', mountain: 'တောင် · တော · ရေကန်စပ်', sumeru: 'မဟာသမုဒ္ဒရာအလယ် · ကမ္ဘာ၏ဗဟို', trayastrimsa: 'မြင်းမိုရ်တောင်ထိပ် · ဒုတိယ နတ်ပြည်', yama: 'တာဝတိံသာအထက် · တတိယ နတ်ပြည်', tushita: 'ယာမာအထက် · စတုတ္ထ နတ်ပြည်', nirmanarati: 'တုသိတာအထက် · ပဉ္စမ နတ်ပြည်', paranirmita: 'နိမ္မာနရတိအထက် · ဆဋ္ဌမ နတ်ပြည်', mogao: 'တွန်ဟွမ် · သဲတောင်ခြေရှိ ကျောက်ဂူများ', ajanta: 'ရှေးဟောင်း အိန္ဒိယ · မြစ်ချိုင့်ဝှမ်း ကမ်းပါးပေါ်က ဂူများ', borobudur: 'ရှေးဟောင်း ဂျာဗား · ကေဒူး လွင်ပြင်', songyue: 'ဆုန်းတောင် · မြောက်ဝေ့ခေတ်တည်၊ ထန်ခေတ်ကျောက်စာအတိုင်း', sanchi: 'အိန္ဒိယအလယ်ပိုင်း · ပထမရာစု၊ ကျောက်မုခ်များ အသစ်တည်ပြီးချိန်', naga: 'မြင်းမိုရ်တောင်ကမ်းစပ် · မဟာသမုဒ္ဒရာအောက်', jeta: 'ရှေးဟောင်း အိန္ဒိယ · သာဝတ္ထိမြို့တောင်ဘက်', gijjhakuta: 'ရှေးဟောင်း အိန္ဒိယ · ရာဇဂြိုဟ်မြို့ပြင်ရှိ တောင်', foguang: 'ဝူထိုင်တောင် · ထန်မင်းဆက်ခေတ် ခန်းမ', samye: 'တိဘက်အင်ပါယာ · ယာလုံဇန်ပိုမြစ် မြောက်ဘက်ကမ်း', jingshansong: 'ဟန်ကျိုး · တောင်ဆုန်ခေတ် ဇင်ကျောင်း' },
  km: { nalanda: 'ឥណ្ឌាបុរាណ · ដែនមគធៈ', bamboo: 'ឥណ្ឌាបុរាណ · ក្រុងរាជគ្រឹះ', mountain: 'ភ្នំ · ព្រៃ · មាត់បឹង', sumeru: 'កណ្តាលមហាសមុទ្រ · ចំណុចកណ្តាលនៃលោក', trayastrimsa: 'កំពូលភ្នំព្រះសុមេរុ · ឋានសួគ៌ទី ២', yama: 'ខាងលើត្រៃត្រិង្ស · ឋានសួគ៌ទី ៣', tushita: 'ខាងលើយាមា · ឋានសួគ៌ទី ៤', nirmanarati: 'ខាងលើតុសិត · ឋានសួគ៌ទី ៥', paranirmita: 'ខាងលើនិម្មានរតី · ឋានសួគ៌ទី ៦', mogao: 'ទុនហួង · រូងថ្មក្រោមភ្នំខ្សាច់', ajanta: 'ឥណ្ឌាបុរាណ · រូងថ្មលើច្រាំងជ្រលងទន្លេ', borobudur: 'ជ្វាបុរាណ · វាលទំនាបកេឌូ', songyue: 'ភ្នំសុង · សង់សម័យវ៉ៃខាងជើង តាមសិលាចារឹកសម័យថាង', sanchi: 'ឥណ្ឌាកណ្តាល · សតវត្សទី១ ខ្លោងទ្វារទើបសង់រួច', naga: 'មាត់ច្រាំងភ្នំព្រះសុមេរុ · ក្រោមមហាសមុទ្រ', jeta: 'ឥណ្ឌាបុរាណ · ខាងត្បូងក្រុងសាវត្ថី', gijjhakuta: 'ឥណ្ឌាបុរាណ · ភ្នំក្រៅក្រុងរាជគ្រឹះ', foguang: 'ភ្នំអ៊ូថៃ · វិហារសម័យរាជវង្សថាង', samye: 'ចក្រភពទីបេ · ច្រាំងខាងជើងទន្លេយ៉ាលុងសាងប៉ូ', jingshansong: 'ហាងចូវ · វត្តសេនសម័យសុងខាងត្បូង' },
  si: { nalanda: 'පුරාණ ඉන්දියාව · මගධය', bamboo: 'පුරාණ ඉන්දියාව · රජගහ නුවර', mountain: 'කඳු · වනය · වැව් තෙර', sumeru: 'මහා සාගරය මැද · ලෝකයේ මධ්‍යය', trayastrimsa: 'මහමේරු මුදුන · දෙවන දෙව්ලොව', yama: 'තව්තිසාවට ඉහළින් · තෙවන දෙව්ලොව', tushita: 'යාමයට ඉහළින් · සිව්වන දෙව්ලොව', nirmanarati: 'තුසිතයට ඉහළින් · පස්වන දෙව්ලොව', paranirmita: 'නිම්මාණරතියට ඉහළින් · සයවන දෙව්ලොව', mogao: 'දුන්හුවාං · වැලි කන්ද පාමුල ගල් ගුහා', ajanta: 'පුරාණ ඉන්දියාව · ගංගා නිම්නයේ ගල් ගුහා', borobudur: 'පුරාණ ජාවා · කෙදු තැනිතලාව', songyue: 'සොං කන්ද · උතුරු වෙයි යුගයේ ඉදිකළ, තැං සෙල්ලිපියේ සඳහන් පරිදි', sanchi: 'මධ්‍යම ඉන්දියාව · පළමු සියවස, තොරණ අලුත ඉදිකළ කල', naga: 'මහමේරු වෙරළ · මහා සාගරය යට', jeta: 'පුරාණ ඉන්දියාව · සැවැත් නුවරට දකුණින්', gijjhakuta: 'පුරාණ ඉන්දියාව · රජගහ නුවරින් පිටත කන්ද', foguang: 'වූතායි කන්ද · තැං රාජවංශ සමයේ ශාලාව', samye: 'ටිබෙට් අධිරාජ්‍යය · යර්ලුං සංපෝ ගඟේ උතුරු ඉවුර', jingshansong: 'හැංචෝ · දකුණු සොං යුගයේ සෙන් විහාරය' },
  hi: { nalanda: 'प्राचीन भारत · मगध', bamboo: 'प्राचीन भारत · राजगृह', mountain: 'पहाड़ · वन · झील का किनारा', sumeru: 'महासागर के बीच · संसार का केंद्र', trayastrimsa: 'सुमेरु पर्वत का शिखर · दूसरा स्वर्ग', yama: 'त्रायस्त्रिंश के ऊपर · तीसरा स्वर्ग', tushita: 'याम के ऊपर · चौथा स्वर्ग', nirmanarati: 'तुषित के ऊपर · पाँचवाँ स्वर्ग', paranirmita: 'निर्माणरति के ऊपर · छठा स्वर्ग', mogao: 'दुनहुआंग · रेत के पहाड़ के नीचे की गुफाएँ', ajanta: 'प्राचीन भारत · नदी घाटी की चट्टानी गुफाएँ', borobudur: 'प्राचीन जावा · केदु का मैदान', songyue: 'सोंग पर्वत · उत्तरी वेई काल में स्थापित, तांग शिलालेख के अनुसार', sanchi: 'मध्य भारत · पहली शताब्दी, तोरण अभी-अभी बने हैं', naga: 'सुमेरु पर्वत का तट · महासागर के नीचे', jeta: 'प्राचीन भारत · श्रावस्ती के दक्षिण में', gijjhakuta: 'प्राचीन भारत · राजगृह के बाहर का पर्वत', foguang: 'वूताई पर्वत · तांग राजवंश काल का भवन', samye: 'तिब्बती साम्राज्य · यारलुंग त्सांगपो का उत्तरी तट', jingshansong: 'हांगझोउ · दक्षिणी सोंग काल का चान विहार' },
};
export const NAMES = { th: 'วัดแห่งขุนเขา', vi: 'Chùa giữa núi non', ja: '山水の寺', ko: '산수 사원', my: 'တောင်တန်းကျောင်း', km: 'វត្តលើភ្នំ', si: 'කඳුකර විහාරය', hi: 'पर्वतीय विहार' };

const CSS = `#placeTitle{position:fixed;left:0;right:0;margin:0 auto;width:min(620px,100vw - 32px);top:max(26vh,calc(112px + var(--safe-t)));text-align:center;pointer-events:none;z-index:2;opacity:0;transition:opacity 1.1s;padding:26px 0;color:#fff6e0;text-shadow:0 0 2px rgba(12,16,20,.9),0 0 6px rgba(12,16,20,.8),0 1px 16px rgba(12,16,20,.8);background:radial-gradient(closest-side,rgba(12,16,20,.5),rgba(12,16,20,.3) 55%,transparent)} /* 天上的画面很亮：字后面垫一层淡淡的暗，没有边框 */
#placeTitle.on{opacity:1}
#placeTitle b{display:block;font-weight:500;font-size:clamp(28px,5vw,42px);letter-spacing:.2em;margin-right:-.2em;line-height:1.5}
#placeTitle span{display:block;font-size:16px;letter-spacing:.08em;line-height:1.7}
html.ls #placeTitle b{letter-spacing:.03em;margin-right:0}html.ls #placeTitle span{letter-spacing:.01em}
.vision #placeTitle{display:none}
@media (prefers-reduced-motion:reduce){#placeTitle{transition:none}}`;

export const FIRST_MS = 3200, SHOW_MS = 5000; // 第一次入寺：等入寺画面淡完（2.6 秒）才出来

// lang()：现在的语言；name(map)：地名；busy()：正在静坐之类，不显示
export function createPlaceTitle({ lang, name, busy = () => false, doc = document, later = setTimeout, cancel = clearTimeout }) {
  let at = null, box = null, timer = 0;
  function show(map) {
    const where = (PLACES[lang()] || PLACES.en)[map];
    if (!where || busy()) return;
    if (!box) {
      const style = doc.createElement('style'); style.textContent = CSS; doc.head.append(style);
      box = doc.createElement('div'); box.id = 'placeTitle'; box.setAttribute('aria-hidden', 'true'); // 读屏由 #sr 念地名，不重复
      box.append(doc.createElement('b'), doc.createElement('span')); doc.body.append(box);
      box.offsetWidth; // 先画一次透明的，才会淡入
    }
    box.children[0].textContent = (map === 'mountain' && NAMES[lang()]) || name(map);
    box.children[1].textContent = where;
    box.classList.add('on');
    timer = later(() => box.classList.remove('on'), SHOW_MS);
  }
  return {
    // 服务器的快照说人在 map。ready：这一处的画面载好（没有就当已经好了；载入失败也照样说到了哪里）
    async arrive(map, ready) {
      if (map === at) return;
      const first = at === null;
      at = map; cancel(timer); box?.classList.remove('on');
      try { await ready; } catch { /* 画面载不到，人还是到了 */ }
      if (at !== map) return; // 等的时候又去了别处
      if (first) timer = later(() => show(map), FIRST_MS); else show(map);
    },
  };
}
