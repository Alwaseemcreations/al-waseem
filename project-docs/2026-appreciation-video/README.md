# 2026 appreciation / 2027 welcome film

1080 x 1920, 30 fps, 64 s. Finished files are in output/.

- src/scenes.js: every scene, on-screen word and timing (seconds). src/style.css: colours and type. src/engine.js: animation engine.
- audio/mix.py: soundtrack. BED sets how quiet the brand sound sits under the voice; OFF is when the voice-over starts.
- render.js: 12.5 EDGE AL 15..244 | SOLUTIONS 24..1075 for test frames.
- build.sh: rebuilds everything (needs Node with Playwright, ffmpeg, Python with numpy).
- ASSETS.md: sources and licences.

Preview: open src/index.html#44 in a browser to see second 44.

Brand sound rule for future productions: assets/audio/brand-sound.mp3 opens at full level, fades smoothly to a continuous low bed
under the narration, and is never replaced, altered or fully muted while the film runs.

## Second film: Lagos to Cairo (46 s)
src/lagos-cairo.html and src/lagos-cairo.js; sound in audio/mix_lagos_cairo.py. Set PAGE=lagos-cairo.html before running render.js.
The space for the airport announcement is 25.4 to 31.0 s: save it as assets/audio/announcement.wav or .mp3 and run the mix again.
Rebuild the 3D bridges with esbuild: bundle src3d/bridges.js (needs the three package) to src/lib/bridges.bundle.js.
