# render everything: 300-frame chunks, 4 at a time, then join with the mixed sound
mkdir -p k out; rm -f k/*; node -e '
const fs=require("fs");for(const f of fs.readdirSync("tl")){const id=f.slice(0,-5),N=Math.round(JSON.parse(fs.readFileSync("tl/"+f)).D*30);for(let i=0,k=0;i<N;i+=300,k++)console.log(id,i,Math.min(N,i+300),`k/${id}_${String(k).padStart(2,"0")}.mp4`)}' > jobs.txt
xargs -P ${P:-4} -L 1 sh -c 'node r.cjs $0 r $1 $2 $3' < jobs.txt
for f in tl/*.json; do i=$(basename $f .json); ls k/${i}_*.mp4 | sed "s/^/file '/;s/$/'/" > c_$i.txt; ffmpeg -v error -y -f concat -i c_$i.txt -i vo/$i.mix.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out/$i.mp4; done; echo DONE $(ls out | wc -l)
