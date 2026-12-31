// 内网 IPv4：10/8、172.16/12、192.168/16，和服务器的 isPrivate 同一个范围。压测程序只连本机或内网，公网一律不连，都问这一份。
export const isPrivate = (h) => { const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(h); if (!m) return false; const [x, y] = [+m[1], +m[2]]; return x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168); };
