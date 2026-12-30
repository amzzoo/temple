// 起服务器的测试共用压好的静态档。
// 服务器启动时把几百个静态档各压一次 gzip，约 3 秒；全套测试要起一百多个服务器，内容全一样。
// 这里只告诉 server/static-routes.js 把压好的照内容杂凑存在暂存文件夹，压缩级别、给出去的内容都和线上一样；线上不设这个变量。
// 用法：测试文件要起 server/main.js（自己 import 或另开进程）时，最前面 import './_static-cache.js'。忘了会在 test/static-cache.test.js 报。
import os from 'node:os';
import path from 'node:path';

process.env.STATIC_GZ_CACHE ??= path.join(os.tmpdir(), 'jingshan-static-gz');
