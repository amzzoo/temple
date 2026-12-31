// 拍一处（docs/ci-shots.md）：JOB='<清单里的一条 JSON>' node scripts/ci/shots.mjs <网站的工作树> <输出文件夹>
import fs from 'node:fs'; import path from 'node:path'; import { onStage } from './stage.mjs';
const [repo, out] = process.argv.slice(2).map((p) => path.resolve(p)), job = JSON.parse(process.env.JOB), name = job.name || job.map, note = { ...job, views: {} }; fs.mkdirSync(out, { recursive: true });
const HIDE = `(()=>{let s=document.querySelector('#ci-hide');if(!s){s=document.createElement('style');s.id='ci-hide';document.head.append(s)}return s})()`, T0 = Date.now(); let code = 0;
try {
  await onStage({ repo, ...job }, async ({ ev, send, size, walk, put, errs, ...about }) => {
    Object.assign(note, { gpu: about.gpu, live: about.live, all: about.all });
    for (const [view, v] of Object.entries({ arrive: { ui: true }, ...job.views })) {
      const t = Date.now(), [w, h] = v.size || job.size || (job.phone ? [390, 780] : [1280, 720]); await size(w, h, v.scale, job.low || job.phone);
      await ev(`${HIDE}.textContent=${JSON.stringify(v.ui ? '' : '*{visibility:hidden!important}#scene{visibility:visible!important}')}`);
      if (v.at) await put(...v.at);
      await ev(`window.__view=${JSON.stringify(v.eye ? { eye: v.eye, look: v.look, fov: v.fov } : null)};${v.cam ? `Object.assign(__js.scene.debug.cam,{yaw:${v.cam[0]},pitch:${v.cam[1]},dist:${v.cam[2]}});` : ''}window.dispatchEvent(new Event('resize'))`);
      const js = v.js || job.js; if (js) console.log(view, 'js 回传', JSON.stringify(await ev(`(async()=>{${js}})()`)));
      const ms = await walk(v.frames ?? 75), png = v.png ?? job.png, r = await send('Page.captureScreenshot', png ? { format: 'png' } : { format: 'jpeg', quality: 93 }); if (!r.data) throw new Error(view + ' 截不到图');
      fs.writeFileSync(path.join(out, `${name}-${view}.${png ? 'png' : 'jpg'}`), Buffer.from(r.data, 'base64'));
      const s = note.views[view] = { secs: Math.round((Date.now() - t) / 100) / 10, frame: Math.round(ms), ...await ev(`({...__js.scene.debug.stats?.(),placeholder:!!__js.scene.debug.placeholder,scale:__js.scene.debug.scale})`) };
      console.log(name, view, JSON.stringify(s)); if (s.placeholder) { errs.push('场景没有建起来，画的是替代的'); code = 1; }
    }
    note.errs = [...new Set(errs)].slice(0, 12); if (note.errs.length) console.log('页面警告、错误\n  ' + note.errs.join('\n  '));
  });
} catch (e) { console.error(name, '没有拍完', e.message); note.failed = e.message; code = 1; }
note.secs = Math.round((Date.now() - T0) / 1000); fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(note, null, 1)); console.log(name, '共', note.secs, '秒'); process.exit(code);
