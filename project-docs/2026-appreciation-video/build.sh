#!/bin/sh
# Rebuild the film: needs node + playwright, ffmpeg, python3 + numpy.
set -e; cd "$(dirname "$0")"; W="${1:-$(mktemp -d)}"
python3 audio/mix.py
node render.js video 0 480 "$W/a.mp4" & node render.js video 480 960 "$W/b.mp4" & node render.js video 960 1440 "$W/c.mp4" & node render.js video 1440 1920 "$W/d.mp4" & wait
printf "file '%s'\n" "$W/a.mp4" "$W/b.mp4" "$W/c.mp4" "$W/d.mp4" > "$W/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$W/list.txt" -i audio/final_mix.wav -vf scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=tv:out_range=tv -c:v libx264 -preset medium -crf 20 -profile:v high -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -r 30 -c:a aac -b:a 256k -ar 48000 -t 64 -movflags +faststart output/AL-WASEEM-2026-Appreciation-2027-Welcome.mp4
# smaller copy for WhatsApp (under 16 MB)
ffmpeg -v error -y -i output/AL-WASEEM-2026-Appreciation-2027-Welcome.mp4 -c:v libx264 -preset medium -b:v 1500k -maxrate 2600k -bufsize 4000k -vf scale=720:1280 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart output/AL-WASEEM-2027-Welcome-WhatsApp.mp4
