cd "$(dirname "$0")"; B=/c/temple/tools/blender-4.5.18-windows-x64/blender.exe; set -e
$B -b --factory-startup --python label.py -- k0.fbx 2>&1 | grep "seeds\|Error"; python grow.py | tail -1 | cut -c1-80; python fix.py; $B -b --factory-startup --python sub.py 2>&1 | grep "INFO\|Error"; python face.py; python paint.py raw/*.fbm; rm -f out/*
for l in near mid far; do $B -b --factory-startup --python klods.py -- $l out 2>&1 | grep "INFO $l\|INFO palm\|Error"; done
