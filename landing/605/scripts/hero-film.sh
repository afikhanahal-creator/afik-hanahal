#!/usr/bin/env bash
# The opening film (HeroFilm.tsx). Usage: scripts/hero-film.sh <work folder>
# <work>/src2 = the frames of the source film (1280x646, without the strip of the burned-in caption: the page writes it itself), <work>/up2 = the same enlarged 2x.
# Without up2 it makes a draft from src2 alone. Afterwards raise V in src/lib/image-loader.ts.
set -e; W="$1"; O=public/media; H="-c:v libx264 -preset slow -pix_fmt yuv420p -movflags +faststart -an -color_primaries bt709 -color_trc bt709 -colorspace bt709"
# the enlarged frame at 60% over the original: crisp without the painted look of the enlargement alone
part() { # start frame, count, extra filter, output
  if [ "$(ls "$W/up2" 2>/dev/null | wc -l)" -ge 432 ]; then
    ffmpeg -v error -y -framerate 24 -start_number $1 -i "$W/src2/%04d.png" -framerate 24 -start_number $1 -i "$W/up2/%04d.jpg" -frames:v $2 -filter_complex "[0]scale=2560:1292:flags=lanczos,format=gbrp[a];[1]format=gbrp[b];[a][b]blend=all_mode=normal:all_opacity=0.4,format=yuv444p$3" -c:v libx264 -crf 8 -preset fast "$4"
  else ffmpeg -v error -y -framerate 24 -start_number $1 -i "$W/src2/%04d.png" -frames:v $2 -vf "scale=2560:1292:flags=lanczos,format=yuv444p$3" -c:v libx264 -crf 10 -preset veryfast "$4"; fi
}
# sunrise to sunset, then the night. The fast blurred turn between them (frames 333 to 376) is replaced by a dissolve; the night is slowed down to have time
part 1 332 "" "$W/a.mp4"
part 377 56 "" "$W/b0.mp4"
ffmpeg -v error -y -i "$W/b0.mp4" -vf "setpts=1.7*PTS,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:vsbmc=1,trim=duration=3.8,setpts=PTS-STARTPTS" -c:v libx264 -crf 8 -preset fast "$W/b.mp4"
# the end dissolves back into the beginning, so the film has no seam: [m] starts 1.2 s in
LOOP="[v0][v1]xfade=transition=fade:duration=0.9:offset=12.9,split[m0][m1];[m0]trim=start=1.2,setpts=PTS-STARTPTS[x];[m1]trim=duration=1.2,setpts=PTS-STARTPTS[y];[x][y]xfade=transition=fade:duration=1.2:offset=14.2"
ffmpeg -v error -y -i "$W/a.mp4" -i "$W/b.mp4" -filter_complex "[0]fps=24,settb=AVTB[v0];[1]fps=24,settb=AVTB[v1];$LOOP,scale=1920:-2:flags=lanczos[o]" -map "[o]" $H -crf 25 -maxrate 4200k -bufsize 8400k "$O/hero-wide.mp4"
# phone, 780x1560: a tall cut that follows the buildings, standing on the lower 62%, and above it the film's own sky drawn up
S(){ echo "(($1-($2))*(clip((t-$3)/($4)\\,0\\,1)*clip((t-$3)/($4)\\,0\\,1)*(3-2*clip((t-$3)/($4)\\,0\\,1))))"; }
PA="650+$(S 1230 650 4.5 5.5)-$(S 1230 1060 10.2 1.6)-$(S 1060 960 11.8 2)"; PB="500+$(S 650 500 0 3)"
tall() { echo "crop=1040:1292:'$1':0,scale=780:968:flags=lanczos,format=yuva444p,split[s$2][k$2];[k$2]crop=780:60:0:0,scale=780:720,gblur=sigma=170:sigmaV=40:steps=3[g$2];[s$2]geq=lum='p(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*clip(Y/110\\,0\\,1)'[f$2];[g$2]pad=780:1560:0:0[p$2];[p$2][f$2]overlay=0:592:format=yuv444,fps=24,format=yuv444p,settb=AVTB[v$2]"; }
ffmpeg -v error -y -i "$W/a.mp4" -i "$W/b.mp4" -filter_complex "[0]$(tall "$PA" 0);[1]$(tall "$PB" 1);$LOOP[o]" -map "[o]" $H -b:v 1100k -maxrate 1350k -bufsize 1400k "$O/hero-phone.mp4"
# the first frames, as the pictures under the film
ffmpeg -v error -y -i "$W/a.mp4" -i "$W/b.mp4" -filter_complex "[0]select='eq(n,29)'[o]" -map "[o]" -frames:v 1 "$W/wide.png"
ffmpeg -v error -y -i "$O/hero-phone.mp4" -frames:v 1 "$W/phone.png"
node -e '
const sharp=require("sharp"),[,W]=process.argv,D="public/media/hero-view";(async()=>{
await sharp(W+"/wide.png").resize(2560).avif({quality:52,effort:7}).toFile(D+"-w.avif");
await sharp(W+"/wide.png").resize(1920).webp({quality:78}).toFile(D+".webp");
await sharp(W+"/wide.png").resize(320).webp({quality:75}).toFile(D+"-t.webp");
await sharp(W+"/phone.png").avif({quality:50,effort:7}).toFile(D+"-p.avif");
await sharp(W+"/phone.png").webp({quality:76}).toFile(D+"-m.webp");})()' "$W"
ls -la $O/hero-*; ffprobe -v error -show_entries stream=width,height,duration -of csv=p=0 $O/hero-wide.mp4; ffprobe -v error -show_entries stream=width,height,duration -of csv=p=0 $O/hero-phone.mp4
