cd "$(dirname "$0")"; B=/c/temple/tools/blender-4.5.18-windows-x64/blender.exe
python kpaint.py raw/*.fbm; $B -b --factory-startup --python kprops.py -- props 2>&1 | grep "INFO [hjs]\|Error\|, line"
for l in near mid far; do $B -b --factory-startup --python jlods.py -- $l out 2>&1 | grep "INFO $l\|INFO skin\|Error\|, line"; done
