# Daycorder

A selfie video diary that feels like a camcorder from 1999. The whole phone is the camera body, built in CSS: a flip out LCD, a power dial with a red START/STOP button, a cassette you can see through the door, and transport keys.

- **CAMERA**: live front camera on a 4:3 LCD with a warm CCD look. Records 640 x 480 with the date and time burned in, like real home video.
- **VCR**: plays the tape back scene by scene. Tap REW or FF to jump, hold them to scan. MENU saves a scene to the phone or erases it.
- **Tapes**: one tape per month, 60 minutes each. The reels in the window wind as the tape fills. OPEN swaps tapes.
- Every sound is synthesized (clicks, detents, the tape mechanism, beeps, motor hum). Haptics on Android, and on iPhone through the Safari switch trick.
- Scenes stay on the device in IndexedDB. Nothing is uploaded.

Files: `app.js` (modes, camera, recording, playback, menus), `osd.js` (bitmap on screen display font), `sfx.js` (sounds and haptics), `store.js` (IndexedDB), `style.css` (the camcorder).

## Ideas not built yet
- A real photographed or rendered texture pass (scuffs, worn paint around the buttons).
- Gyroscope driven glare on the LCD glass.
- Tape label you write on yourself.
- Install as a PWA so it opens without browser chrome.
