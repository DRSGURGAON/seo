# go.sh <set> ids... : render all frames, 4 at a time
cd /tmp/claude-0/s/582937440022/scratchpad/jan/$([ "$1" = amex ] && echo eng2 || echo eng); export SET=$1; shift; : > jobs_$SET
for i in "$@"; do n=$(ls tl | grep "^$i-" | sed 's/.json//' | while read x; do node -p "require('./$SET-lines.cjs')['$x']?'$x':''"; done | grep .); F=$(python3 -c "import json;print(round(json.load(open('tl/$n.json'))['D']*30))"); rm -f out/${n}_*.mp4; a=0; k=0; while [ $a -lt $F ]; do b=$((a+100)); [ $b -gt $F ] && b=$F; echo "$n $a $b $(printf %02d $k)" >> jobs_$SET; a=$b; k=$((k+1)); done; done
xargs -P 4 -L 1 sh -c 'node rr.cjs $0 r $1 $2 out/$0_$3.mp4' < jobs_$SET; echo DONE $SET
