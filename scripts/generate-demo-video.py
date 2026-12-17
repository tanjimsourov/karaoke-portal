"""Create original silent, 60-second MP4 visual demos with baked-in lyrics.
No real songs, external artwork, font files or user recordings are distributed.
"""
import json, math, pathlib, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

out = pathlib.Path('src/assets/karaoke/demo-video')
out.mkdir(parents=True, exist_ok=True)
W,H=640,360
# Render text to pixels only; no font binaries included in delivery.
def font(size):
    try: return ImageFont.truetype('DejaVuSans-Bold.ttf',size)
    except OSError: return ImageFont.load_default(size=size)
colors=[(46,19,107),(100,30,54),(15,75,99),(89,33,98)]
for index, video in enumerate(json.load(sys.stdin)):
    with tempfile.TemporaryDirectory() as tmp:
        folder=pathlib.Path(tmp); frames=[]
        for i,cue in enumerate(video['cues']):
            base=colors[index % len(colors)]; im=Image.new('RGB',(W,H)); d=ImageDraw.Draw(im)
            for y in range(H):
                t=y/H; d.line((0,y,W,y),fill=tuple(int(v*(1-.75*t)+6) for v in base))
            for j in range(12):
                x=(j*73+i*29+index*47)%W
                d.line((W//2,0,x,H),fill=(32+j*4,90+j*5,135+j*7),width=2)
            d.rounded_rectangle((18,15,W-18,67),radius=10,fill=(7,16,37),outline=(77,190,225),width=1)
            d.text((W//2,31),video['title'],font=font(21),fill='white',anchor='mm')
            d.text((W//2,52),'ORIGINAL SYNTHETIC VIDEO  /  EMBEDDED LYRICS',font=font(9),fill=(163,217,238),anchor='mm')
            for j,line in enumerate(video['cues'][(i//4)*4:(i//4)*4+4]):
                active=j==i%4
                d.text((W//2,118+j*46),line['text'],font=font(23),fill=(255,232,117) if active else (245,247,255),stroke_width=2,stroke_fill=(7,12,27),anchor='mm')
            d.text((W//2,H-19),'SILENT DEMO  /  NOT LICENSED MUSIC',font=font(10),fill=(170,212,237),anchor='mm')
            path=folder/f'frame-{i}.png'; im.save(path)
            frames.append((path,cue['end']-cue['start']))
        manifest=folder/'frames.txt'
        manifest.write_text(''.join(f"file '{path}'\nduration {duration}\n" for path,duration in frames)+f"file '{frames[-1][0]}'\n")
        dest=out/f"{video['id']}.mp4"
        subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',str(manifest),'-t',str(video['duration']),'-vf','fps=15','-c:v','libx264','-preset','fast','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)],check=True)
        print(f'{dest}: {dest.stat().st_size} bytes',flush=True)
