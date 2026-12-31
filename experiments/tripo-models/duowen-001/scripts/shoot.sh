# bash shoot.sh <name>  (in the folder that holds out/)
B=/c/temple/tools/blender-4.5.18-windows-x64/blender.exe; sh(){ timeout 280 $B -b --factory-startup --python ../king/shots.py -- "$@" 2>&1 | grep "Error\|, line"; }
n=$1; H=$2; sh out/$n-near.glb d day 600 1000 "0,2,0,$H;90,2,0,$H;180,2,0,$H;270,2,0,$H"; sh out/$n-near.glb e day 700 700 "$3"; sh out/$n-near.glb h heaven 700 1000 "-18,2,0,$H;$4"; for l in near mid far; do sh out/$n-$l.glb ${l:0:1} day 600 1000 "-15,2,0,$H"; done; python -I ../sheets.py
