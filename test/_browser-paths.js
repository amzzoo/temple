// 让测试能直接 import public/*.js：
// 浏览器里 public/*.js 用 './shared/…' 取共享规则（服务器的固定路由把它对应到 shared/），这里照样对应过去。
// 用法：在测试文件最前面 import './_browser-paths.js'，之后用 await import('../public/xxx.js')。
import * as nodeModule from 'node:module';

const toShared = (s, parentURL) => (s.startsWith('./shared/') && parentURL?.includes('/public/') ? new URL('../shared/' + s.slice(9), parentURL).href : s);
if (nodeModule.registerHooks) nodeModule.registerHooks({ resolve: (s, c, next) => next(toShared(s, c.parentURL), c) });
else nodeModule.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) {
  if (s.startsWith('./shared/') && c.parentURL && c.parentURL.includes('/public/')) return next(new URL('../shared/' + s.slice(9), c.parentURL).href, c);
  return next(s, c);
}`));
