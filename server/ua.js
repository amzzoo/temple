// 浏览器和设备（#645）：从 User-Agent 认出大类，只给后台的来访统计用。原文不存、不写日志。
// 认不出就是 other，不猜。iPad 的 Safari 默认自称 Mac，分不出来，会算进 mac（后台页照实写）。
const BROWSERS = [ // 照顺序比：套壳的浏览器也会自称 Chrome / Safari，要排在前面
  ['wechat', /MicroMessenger\//], ['qq', /MQQBrowser\/|QQBrowser\/|\bQQ\//], ['uc', /UCBrowser\/|UCWEB/], ['huawei', /HuaweiBrowser\//], ['xiaomi', /MiuiBrowser\//],
  ['samsung', /SamsungBrowser\//], ['edge', /\bEdg(?:e|A|iOS)?\//], ['opera', /\bOPR\/|\bOpera\b|\bOPT\//], ['firefox', /Firefox\/|FxiOS\//],
  ['chrome', /Chrome\/|CriOS\//], ['safari', /Version\/[\d.]+.*Safari\//],
];
const DEVICES = [
  ['ipad', /\biPad\b/], ['iphone', /\biPhone\b|\biPod\b/], ['harmony', /OpenHarmony|HarmonyOS/],
  ['androidPhone', /\bAndroid\b.*\bMobile\b/], ['androidTablet', /\bAndroid\b/],
  ['windows', /Windows NT/], ['chromeos', /\bCrOS\b/], ['mac', /Macintosh/], ['linux', /\bLinux\b/],
];
const pick = (list, s) => { for (const [k, re] of list) if (re.test(s)) return k; return 'other'; };
export function parseUa(ua) {
  const s = String(ua || '').slice(0, 512);
  return { br: pick(BROWSERS, s), dv: pick(DEVICES, s) };
}
