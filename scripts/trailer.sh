#!/bin/sh
set -eu
ffmpeg -v error -y -loop 1 -framerate 20 -t 2 -i evidence/01-title.jpg -framerate 20 -i /tmp/spfootage/%05d.jpg -i public/assets/leviathan.mp3 -i public/assets/arc.mp3 -i public/assets/burst.mp3 -filter_complex "
[0:v]scale=1280:720,setsar=1,format=yuv420p,fade=t=in:d=0.25[title];
[1:v]select='between(n,0,119)+between(n,280,399)+between(n,575,674)+between(n,855,974)+between(n,1000,1239)+between(n,1270,1329)',setpts=N/20/TB,setsar=1,format=yuv420p,fade=t=out:st=37.3:d=0.7[play];
[title][play]concat=n=2:v=1:a=0[v];
[2:a]volume=.75,afade=t=out:st=39:d=1[m];
[3:a]volume=.33,asplit[hook1][hook2];[hook1]adelay=2000:all=1[h1];[hook2]adelay=8600:all=1[h2];
[4:a]volume=.52,asplit[boom1][boom2];[boom1]adelay=25100:all=1[b1];[boom2]adelay=36700:all=1[b2];[m][h1][h2][b1][b2]amix=inputs=5:normalize=0:duration=first,alimiter=limit=.95[a]" -map '[v]' -map '[a]' -codec:v libx264 -preset veryfast -crf 18 -codec:a aac -b:a 192k -movflags +faststart evidence/SKYPULSE.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames evidence/SKYPULSE.mp4
