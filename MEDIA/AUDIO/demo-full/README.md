# Sound demo — full songs

Web copies of the 7 clean songs in `checkmark-demo-playlist.js`, played in
full on the homepage console and the floating mini player.

* Encoding (original cut): 192 kbps CBR MP3, 44.1 kHz stereo, metadata stripped
  (`ffmpeg -i <master> -map_metadata -1 -ac 2 -ar 44100 -c:a libmp3lame -b:a 192k`).
  Constant bitrate keeps scrubbing/seeking accurate.
* Made 2026-12-04 from the local-only masters in `MEDIA/AUDIO/` (sha256 of each
  master matches `demo-clips/selection.json`).
* *Love never Dies* is the final song of the 32:32 `Tape13_Master.wav` album
  master: 27:19.2 to 32:12.4 of the album (gap of digital silence before it,
  0.3 s fade at the master's hard end).

This folder holds only clean songs, which play in full. Songs with explicit
lyrics (BULLSHIT, The Wave, Solo, BOOM, Up Next, Anthill, Igneous Rocks, Hyper,
Prolly in the Club) and VALAO play only their longest clean excerpt from
`../demo-clips/`; their full files were deleted from this folder so they cannot
be published or reached by URL.

| Song | File | Length |
|------|------|--------|
| Mai (King) — King de Leone | mai.mp3 | 3:12 |
| Are You Alright — NEH | are-you-alright.mp3 | 2:45 |
| Love never Dies — Bloodshot | love-never-dies-bloodshot.mp3 | 4:53 |
| Save You | save-you-master-1.mp3 | 3:16 |
| Song of Solomon — King de Leone | song-of-solomon.mp3 | 3:21 |
| Raudo — Mira Como Suena | raudo.mp3 | 2:28 |
| Greif | greif-untagged-master.mp3 | 3:08 |

Clean excerpt windows (time in the full song) and encoded lengths:

| Song | Window in full song | Encoded length |
|------|---------------------|----------------|
| VALAO | 1:58.0–end (4:24.2) | 2:26.2 |
| BULLSHIT | 1:48.2–2:09.2 | 0:21.0 |
| The Wave | 0:12.8–0:50.2 | 0:37.4 |
| Solo (ft. Yung Gualli) | 3:17.6–end (3:46.1) | 0:28.5 |
| BOOM | 0:34.0–1:41.2 | 1:07.2 |
| Up Next | 1:24.6–end (2:02.2) | 0:37.6 |
| Anthill | 1:20.1–1:44.0 | 0:23.9 |
| Igneous Rocks | 0:34.2–end (3:44.7) | 3:10.5 |
| Hyper | 1:38.0–1:54.9 | 0:16.9 |
| Prolly in the Club | 0:00–0:26.0 | 0:26.0 |

## Loudness (2026-12-16)

Every file in the playlist (the 7 full songs here and the 10 clean clips in
`../demo-clips/`) is level-matched to **-16 LUFS integrated** with a single
static linear gain per file — no compression, no limiting — so perceived
loudness is even from song to song and every master keeps its own dynamics
(LRA unchanged). -16 LUFS is the loudest target where every song stays at or
under -1.0 dBTP using gain alone (the quietest master, Solo, is -15.4 LUFS at
-1.0 dBTP). After matching, all 17 files read -16.0 ±0.02 LUFS with true peaks
between -6.4 and -1.7 dBTP. Files are 256 kbps CBR MP3, 44.1 kHz stereo.

Re-run after adding or replacing a song (from the repo root):
`python3 MEDIA/AUDIO/normalize-demo-loudness.py`
