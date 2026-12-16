#!/usr/bin/env python3
"""Even out perceived loudness across the homepage sound demo.

Measures every file in checkmark-demo-playlist.js (EBU R128 integrated
loudness + true peak, ffmpeg loudnorm analysis pass) and applies ONE static
linear gain per file so each lands on TARGET_LUFS. No compression, no limiting:
each master's dynamics (LRA, crest factor, transients) are untouched.

TARGET_LUFS is -16: the loudest target at which every song fits under
-1.0 dBTP using pure gain (the quietest master, Solo, measures -15.4 LUFS at
-1.0 dBTP, so a louder target would need a limiter on it).

Re-encodes as 256 kbps CBR MP3 (44.1 kHz stereo, metadata stripped). CBR keeps
seeking exact; 256k keeps the second encode transparent.

Run from the repo root:  python3 MEDIA/AUDIO/normalize-demo-loudness.py
Re-running is safe: files already within 0.1 LU of target are skipped.
"""
import json, os, re, subprocess, sys, tempfile

TARGET_LUFS = -16.0
CEILING_DBTP = -1.0
BITRATE = '256k'

def measure(path):
    out = subprocess.run(
        ['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af',
         f'loudnorm=I={TARGET_LUFS}:TP={CEILING_DBTP}:LRA=20:print_format=json', '-f', 'null', '-'],
        capture_output=True, text=True).stderr
    d = json.loads(out[out.rindex('{'):out.rindex('}') + 1])
    return float(d['input_i']), float(d['input_tp']), float(d['input_lra'])

def main():
    playlist = open('checkmark-demo-playlist.js', encoding='utf-8').read()
    files = [s.split('?')[0] for s in re.findall(r'src: "([^"]+)"', playlist)]
    plan = []
    for f in files:
        i, tp, lra = measure(f)
        gain = TARGET_LUFS - i
        if tp + gain > CEILING_DBTP:
            sys.exit(f'{f}: {gain:+.2f} dB would peak at {tp + gain:.2f} dBTP; lower TARGET_LUFS')
        plan.append((f, i, tp, lra, gain))
    for f, i, tp, lra, gain in plan:
        if abs(gain) < 0.1:
            print(f'skip {f} ({i:.2f} LUFS)'); continue
        fd, tmp = tempfile.mkstemp(suffix='.mp3', dir=os.path.dirname(f)); os.close(fd)
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', f,
                        '-af', f'volume={gain:.2f}dB:precision=double',
                        '-map_metadata', '-1', '-ac', '2', '-ar', '44100',
                        '-c:a', 'libmp3lame', '-b:a', BITRATE, '-compression_level', '0', tmp], check=True)
        os.replace(tmp, f)
        print(f'{f}: {i:.2f} LUFS / {tp:.2f} dBTP  ->  gain {gain:+.2f} dB')

if __name__ == '__main__':
    main()
