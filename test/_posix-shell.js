// Windows 上在 PowerShell / cmd 里跑 npm test 时，PATH 上没有 sh、bash（只有 Git Bash 里才有）。
// Git for Windows 自带一套（安装目录的 usr/bin），找得到就加到 PATH 最前面，测部署脚本的测试照样真的跑 bash。
// 用法：在测试文件最前面 import './_posix-shell.js'。Linux、macOS 和已经有 sh 的 Windows 什么都不做。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

if (process.platform === 'win32' && spawnSync('sh', ['-c', 'true']).status !== 0) {
  const exec = spawnSync('git', ['--exec-path'], { encoding: 'utf8' }).stdout?.trim(); // 例如 C:/Program Files/Git/mingw64/libexec/git-core
  const bin = exec && path.resolve(exec, '..', '..', '..', 'usr', 'bin');
  if (bin && fs.existsSync(path.join(bin, 'bash.exe'))) process.env.PATH = bin + path.delimiter + process.env.PATH; // Windows 的 process.env 不分大小写，改的就是 Path
}
