# Gun sounds

The Free Firearm Sound Library, https://opengameart.org/content/the-free-firearm-sound-library . CC0 (no rights reserved).

| File | What | Library file |
|---|---|---|
| pistol-45-1.mp3, pistol-45-2.mp3 | Colt 1911 .45 ACP, two takes (the library's 1911 set, files A_34P mid-distance and A_42P near; which take is which was not recorded when they were cut) | A_34P, A_42P |
| revolver-38-1.mp3, revolver-38-2.mp3 | Smith & Wesson 642 .38 Special, mid-distance microphone, two takes | V_22P |
| rifle-winchester-1.mp3, rifle-winchester-2.mp3 | Winchester Model 1894 lever action, mid-distance microphone, two takes | L_17P |

Cut to one shot, fixed gain, no other processing. Each file: one shot, 3.5 s, gain fixed so the peak is minus 1 dB, 3 ms fade in, 0.5 s fade out, 192 kbps mp3, about 85 KB.

`lab1/features/gun.js` fetches the revolver's three files (pistol-45-1, pistol-45-2, revolver-38-2, about 255 KB) or the rifle's one, only at the desert, only the chosen design's (`SHOT_POOL` at the top of the file). revolver-38-1 and rifle-winchester-2 are kept but not used. If it cannot be loaded the gun uses a synthesised shot instead.
