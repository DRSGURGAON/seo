# contact sheets: sh.sh <ids...>
rm -f st/*; printf '%s\n' "$@" | xargs -P 4 -I{} node r.cjs {} s; for i in "$@"; do w=250; [ ${i:0:1} = w ] && w=420; ffmpeg -v error -y -i st/${i}_%02d.jpg -vf "scale=$w:-1,tile=$([ $w = 250 ] && echo 8x1 || echo 5x4)" -frames:v 1 -update 1 s_$i.jpg; done
