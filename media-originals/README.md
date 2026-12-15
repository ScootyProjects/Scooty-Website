# Media originals

Full-size source files kept out of `public/` so they are not deployed with the site.

- `* Ride Arcs.gif` — animated city ride maps. Only Brampton's was used: the home page played
  `public/assets/mainPage/ride-trips.webm` / `.mp4` (plus `ride-trips-poster.webp`), built from it by
  `ride-trips.py` (labels removed, graded, seamless loop at 25 fps). To rebuild (with ffmpeg installed):

      python3 ride-trips.py work
      ffmpeg -f rawvideo -pix_fmt rgb24 -s 1680x944 -r 25 -i work/out.rgb -vf format=yuv420p -c:v libvpx-vp9 -crf 34 -b:v 0 -row-mt 1 -an ride-trips.webm
      ffmpeg -f rawvideo -pix_fmt rgb24 -s 1680x944 -r 25 -i work/out.rgb -vf format=yuv420p -c:v libx264 -preset slow -crf 23 -movflags +faststart -an ride-trips.mp4
      ffmpeg -i work/poster.png -c:v libwebp -quality 85 ride-trips-poster.webp

  The clip was the home page's full-screen Riders backdrop (every SCOOTY ride in Brampton in 2025) until
  `RideArcsCanvas.tsx`, which is drawn live and so stays sharp at any size, replaced it. It
  is rendered at the crop's native 1680×944 rather than downscaled. ffmpeg can come from `pip install imageio-ffmpeg`.

- `scooty-rides.gif` — the earlier combined four-city map; no longer used on the site.

- `public/assets/audio/o-canada.mp3` — "O Canada", instrumental, United States Navy Band (U.S. government work,
  public domain), from https://commons.wikimedia.org/wiki/File:United_States_Navy_Band_-_O_Canada.ogg,
  transcoded to 128 kb/s MP3 for Safari. Played by pressing the maple leaf in `CanadaStory.tsx`.
