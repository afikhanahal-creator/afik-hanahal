#!/usr/bin/env bash
# The opening film (HeroFilm.tsx). Usage: scripts/hero-film.sh <work folder>
# <work>/src2 = the frames of the source film (1280x646, without the strip of the burned-in caption: the page writes it itself), <work>/up2 = the same enlarged 2x.
# Without up2 it makes a draft from src2 alone. Afterwards raise V in src/lib/image-loader.ts.
set -e; W="$(cygpath -m "$1" 2>/dev/null || echo "$1")"; O=public/media; H="-c:v libx264 -preset slow -pix_fmt yuv420p -movflags +faststart -an -color_primaries bt709 -color_trc bt709 -colorspace bt709"
# the enlarged frame at 60% over the original: crisp without the painted look of the enlargement alone
part() { # start frame, count, extra filter, output
  if [ "$(ls "$W/up2" 2>/dev/null | wc -l)" -ge 432 ]; then
    ffmpeg -v error -y -framerate 24 -start_number $1 -i "$W/src2/%04d.png" -framerate 24 -start_number $1 -i "$W/up2/%04d.jpg" -frames:v $2 -filter_complex "[0]scale=2560:1292:flags=lanczos,format=gbrp[a];[1]format=gbrp[b];[a][b]blend=all_mode=normal:all_opacity=0.4,format=yuv444p$3" -c:v libx264 -crf 8 -preset fast "$4"
  else ffmpeg -v error -y -framerate 24 -start_number $1 -i "$W/src2/%04d.png" -frames:v $2 -vf "scale=2560:1292:flags=lanczos,format=yuv444p$3" -c:v libx264 -crf 10 -preset veryfast "$4"; fi
}
# sunrise to sunset, then the night. The fast blurred turn between them (frames 333 to 376) is replaced by a dissolve; the night is slowed down to have time
[ -f "$W/a.mp4" ] || part 1 332 "" "$W/a.mp4"
[ -f "$W/b0.mp4" ] || part 377 56 "" "$W/b0.mp4"
[ -f "$W/b.mp4" ] || ffmpeg -v error -y -i "$W/b0.mp4" -vf "setpts=1.7*PTS,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:vsbmc=1,trim=duration=3.8,setpts=PTS-STARTPTS" -c:v libx264 -crf 8 -preset fast "$W/b.mp4"
# the film starts on the first frame after the source's own fade from black (frame 10), and its end dissolves into that same frame held still: the loop comes back to where it began
LOOP="[v0][v1]xfade=transition=fade:duration=0.9:offset=12.9,trim=start_frame=10,setpts=PTS-STARTPTS,split[m0][m1];[m1]trim=end_frame=1,loop=loop=26:size=1,setpts=N/24/TB[y];[m0][y]xfade=transition=fade:duration=1.1:offset=15.15"
# each film twice: HEVC (smaller, for the browsers that play it: every iPhone, Safari, most phones) and H.264 for the rest
two() { # filter, output, bitrate, maxrate, [hevc]
  local n; for n in 1 2; do
    local c="-c:v libx264 -preset slow -pass $n -passlogfile $W/pass"
    [ "$5" = hevc ] && c="-c:v libx265 -preset slow -tag:v hvc1 -x265-params log-level=error:pass=$n:stats=../../../../AppData/Local/Temp/claude/s/523139801351/scratchpad/drone/pass265"
    local out="$2" f=""; [ $n = 1 ] && { out=NUL; f="-f mp4"; }
    ffmpeg -v error -y -i "$W/a.mp4" -i "$W/b.mp4" -filter_complex "$1" -map "[o]" $c -pix_fmt yuv420p -an -g 48 -movflags +faststart \
      -color_primaries bt709 -color_trc bt709 -colorspace bt709 -b:v $3 -maxrate $4 -bufsize $4 $f "$out"
  done
}
WIDE="[0]fps=24,settb=AVTB[v0];[1]fps=24,settb=AVTB[v1];$LOOP,scale=1920:-2:flags=lanczos[o]"
two "$WIDE" "$O/hero-wide.mp4" 3600k 4600k
two "$WIDE" "$O/hero-wide-h.mp4" 2200k 3000k hevc
# phone, 780x1560: a tall cut that follows the buildings, standing on the lower 62%, and above it the film's own sky drawn up
S(){ echo "(($1-($2))*(clip((t-$3)/($4)\\,0\\,1)*clip((t-$3)/($4)\\,0\\,1)*(3-2*clip((t-$3)/($4)\\,0\\,1))))"; }
PA="650+$(S 1230 650 4.5 5.5)-$(S 1230 1060 10.2 1.6)-$(S 1060 960 11.8 2)"; PB="500+$(S 650 500 0 3)"
tall() { echo "crop=1040:1292:'$1':0,scale=780:968:flags=lanczos,format=yuva444p,split[s$2][k$2];[k$2]crop=780:60:0:0,scale=780:720,gblur=sigma=170:sigmaV=40:steps=3[g$2];[s$2]geq=lum='p(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*clip(Y/110\\,0\\,1)'[f$2];[g$2]pad=780:1560:0:0[p$2];[p$2][f$2]overlay=0:592:format=yuv444,fps=24,format=yuv444p,settb=AVTB[v$2]"; }
PHONE="[0]$(tall "$PA" 0);[1]$(tall "$PB" 1);$LOOP[o]"
two "$PHONE" "$O/hero-phone.mp4" 1000k 1300k
two "$PHONE" "$O/hero-phone-h.mp4" 620k 850k hevc
# the first frames, as the pictures under the film
ffmpeg -v error -y -i "$W/a.mp4" -i "$W/b.mp4" -filter_complex "[0]select='eq(n,10)'[o]" -map "[o]" -frames:v 1 "$W/wide.png"
ffmpeg -v error -y -i "$O/hero-phone.mp4" -frames:v 1 "$W/phone.png"
node -e '
const sharp=require("sharp"),[,W]=process.argv,D="public/media/hero-view";(async()=>{
await sharp(W+"/wide.png").resize(2560).avif({quality:52,effort:7}).toFile(D+"-w.avif");
await sharp(W+"/wide.png").resize(1920).webp({quality:78}).toFile(D+".webp");
await sharp(W+"/wide.png").resize(320).webp({quality:75}).toFile(D+"-t.webp");
await sharp(W+"/phone.png").avif({quality:50,effort:7}).toFile(D+"-p.avif");
await sharp(W+"/phone.png").webp({quality:76}).toFile(D+"-m.webp");})()' "$W"
ls -la $O/hero-*; ffprobe -v error -show_entries stream=width,height,duration -of csv=p=0 $O/hero-wide.mp4; ffprobe -v error -show_entries stream=width,height,duration -of csv=p=0 $O/hero-phone.mp4
