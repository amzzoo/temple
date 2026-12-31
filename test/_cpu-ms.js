// 这个测试自己用掉的 CPU（毫秒），不是墙上的钟：别的程序占着电脑时，等的时间不算进来。node --test 每个档一个进程，量到的只有自己。
// Windows 每 16 毫秒记一次，几十毫秒以下的不要用它，改数次数（例 height.test.js）。
export const cpuMs = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
