"""Pictures from what the pretend Chromecast received: a sheet of 40 spread over the whole run, and the last one full size."""
import glob, os, re, subprocess, imageio_ffmpeg
X = imageio_ffmpeg.get_ffmpeg_exe()
for f in sorted(glob.glob('out/cast*.h264')):
    t = subprocess.run([X, '-hide_banner', '-f', 'h264', '-i', f, '-f', 'null', '-'], capture_output=True, text=True).stderr
    n = int((re.findall(r'frame=\s*(\d+)', t) or [0])[-1]); bad = len(re.findall(r'(?i)error|corrupt|concealing', t))
    print('%s: %d pictures, %.1f MB, %d decoding complaints, %s' % (os.path.basename(f), n, os.path.getsize(f) / 1e6, bad, (re.findall(r'Video: (.*)', t) or ['?'])[0][:90]))
    if n < 40: continue
    b = f[:-5]
    subprocess.run([X, '-v', 'error', '-y', '-f', 'h264', '-i', f, '-vf', "select='not(mod(n,%d))',scale=320:180,tile=5x8" % (n // 40), '-frames:v', '1', '-q:v', '5', b + '-sheet.jpg'])
    subprocess.run([X, '-v', 'error', '-y', '-f', 'h264', '-i', f, '-vf', "select='eq(n,%d)'" % (n * 45 // 100), '-frames:v', '1', '-q:v', '4', b + '-one.jpg'])
