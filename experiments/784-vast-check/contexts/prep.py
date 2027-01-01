from pathlib import Path
here=Path('scripts/video')
stage=(here/'stage.mjs').read_text()
stage=stage[:stage.index('  for (let i = 0; others();')] +stage[stage.index('  const P = await free()'):stage.index('  const chr = spawn')] +Path('context.inc').read_text()+stage[stage.index('    let id = 0;'):stage.index("    await send('Browser.close')")]+Path('end.inc').read_text()
(here/'ctx-stage.mjs').write_text(stage)
film=(here/'film.mjs').read_text().replace('./stage.mjs','./ctx-stage.mjs').replace('const repo = path.resolve(', 'shots.splice(1);\nconst repo = path.resolve(')
(here/'ctx-film.mjs').write_text(film)
