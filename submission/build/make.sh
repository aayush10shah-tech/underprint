#!/bin/sh
# Records and assembles the demo. Run tts.py first.
set -e
node film.mjs
ffmpeg -y -loglevel error -f concat -safe 0 -i work/frames.txt -i work/voice.wav -vf "fps=15,scale=1920:1080:flags=lanczos,format=yuv420p" -c:v libx264 -crf 20 -preset fast -af "loudnorm=I=-15:TP=-1.5:LRA=11,apad=pad_dur=0.6" -c:a aac -b:a 128k -shortest -movflags +faststart ../underprint-demo.mp4
ffprobe -v error -show_entries format=duration,size -of csv=p=0 ../underprint-demo.mp4
ffmpeg -y -loglevel error -ss 3 -i ../underprint-demo.mp4 -vf "fps=1/9,scale=640:-1,tile=4x4" -frames:v 1 work/sheet.jpg
