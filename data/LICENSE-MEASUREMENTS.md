# Licensed headphone measurements

`licensed-headphones-v1.json` adds headphones that OPRA does not cover. Each
entry is a factory-correction curve **derived** from a measurement whose
author allowed AudioCal Hear to use it. The raw measurements are not
published here; they belong to their authors.

| Model | Measurement | Rig | Permission |
|---|---|---|---|
| Logitech H390 | SoundGuys — https://www.soundguys.com/product/logitech-h390/ | B&K 5128 | Granted by SoundGuys to the project owner, 30 November 2026 (terms below) |
| Roccat Khan AIMO | igor'sLAB — https://www.igorslab.de/en/roccat-khan-aimo-in-test-better-than-the-roccat-khan-pro-or-just-other-and-colorful/ | Measurement microphone, ARTA (semi-professional); curve digitised from the published 1/24-octave graph | Granted by igor'sLAB to the project owner, 30 November 2026 (terms below) |

## Terms granted

### SoundGuys — Logitech H390

Permission, received on 30 November 2026, to use the content of the Logitech
H390 study at https://www.soundguys.com/product/logitech-h390/ under a free,
non-exclusive licence, with these conditions (summarised from the email):

- The source must be clearly credited to SoundGuys, with a link to the
  original article. The app shows that link whenever the model is selected
  and on the result.
- The licence transfers no rights and grants no exclusivity.
- The content must not be presented as our own work, or as an official
  validation of AudioCal Hear by SoundGuys. The app states that SoundGuys has
  not reviewed or endorsed it.
- Any use beyond this agreement must be agreed with SoundGuys again.

### igor'sLAB — Roccat Khan AIMO

Permission, received on 30 November 2026, to use the content of the article
https://www.igorslab.de/en/roccat-khan-aimo-in-test-better-than-the-roccat-khan-pro-or-just-other-and-colorful/
under the same kind of free, non-exclusive licence and the same four
conditions (credit and link to the article, no transfer of rights or
exclusivity, not presented as our own work or as an official validation by
igor'sLAB, new uses to be agreed again). The app shows the link and the
"not reviewed or endorsed" note exactly as for SoundGuys.

The article publishes its frequency response only as an image
(`Arta-Unsmoothed.png`, 1/24-octave smoothing, 0 dB at 1 kHz). The curve was
read from that image pixel by pixel (axis grid calibrated: 7.5 px per dB,
277.5 px per decade), so it carries about ±0.5 dB of reading error on top of
the rig's own uncertainty. igor'sLAB describes its 2019 headset rig as
semi-professional, so this correction is smoothed over 1/2 octave and not
trusted above 8 kHz.

## Not covered

These curves are **not** covered by the OPRA CC BY-SA 4.0 licence or by the
repository licence. Do not copy them into other projects without asking the
measurement author.

## How the curves are made

Targets are AutoEQ target files (MIT, © 2018–2022 Jaakko Pasanen):

- B&K 5128 measurements (SoundGuys): diffuse field with a −1 dB/octave tilt
  plus a +6 dB low shelf at 105 Hz.
- Other rigs (igor'sLAB): Harman over-ear 2018.

Correction = target − measurement, centred on its median over 125 Hz–8 kHz,
smoothed, limited to +6 / −10 dB and held flat outside each source's reliable
range (H390: 50 Hz–12.5 kHz; Khan AIMO: 50 Hz–8 kHz).
Built with `node tools/build-licensed-headphones.mjs <AutoEq/targets folder> <measurement.csv>...`.
