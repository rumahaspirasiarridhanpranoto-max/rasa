set -e
r=$1; mkdir -p seg/$r; : > seg/$r/list.txt
n=$(ls $r/*.jpg | wc -l)
for ((i=0;i<n;i++)); do ii=$(printf %02d $i); img=$r/$ii.jpg; aud=aud/${r}_$ii.mp3
 d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $aud); D=$(python3 -c "print(round($d+0.9,2))")
 ffmpeg -v error -y -framerate 30 -i $img -i $aud -filter_complex "[0]scale=780:1688,format=yuv420p,loop=-1:1,trim=duration=$D,setpts=N/30/TB[v];[1]aresample=44100,aformat=channel_layouts=stereo,adelay=350|350,apad,atrim=duration=$D[a]" -map "[v]" -map "[a]" -r 30 -c:v libx264 -preset veryfast -crf 21 -tune stillimage -pix_fmt yuv420p -c:a aac -b:a 128k seg/$r/t$ii.mp4 && mv seg/$r/t$ii.mp4 seg/$r/s$ii.mp4
 echo "file 's$ii.mp4'" >> seg/$r/list.txt
done
ffmpeg -v error -y -f concat -safe 0 -i seg/$r/list.txt -c copy -movflags +faststart out_$r.tmp.mp4 && mv out_$r.tmp.mp4 out_$r.mp4
ffprobe -v error -show_entries format=duration:format=size -of csv=p=0 out_$r.mp4
