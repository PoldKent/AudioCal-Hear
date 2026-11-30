# Licensed headphone measurements

`licensed-headphones-v1.json` adds headphones that OPRA does not cover. Each
entry is a factory-correction curve **derived** from a measurement whose
author allowed AudioCal Hear to use it. The raw measurements are not
published here; they belong to their authors.

| Model | Measurement | Rig | Permission |
|---|---|---|---|
| Logitech H390 | SoundGuys — https://www.soundguys.com/product/logitech-h390/ | B&K 5128 | Granted by SoundGuys to the project owner, 30 November 2026 (terms below) |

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

### igor'sLAB — Roccat Khan AIMO (not used yet)

Permission, received on 30 November 2026, to use the content of the article
https://www.igorslab.de/en/roccat-khan-aimo-in-test-better-than-the-roccat-khan-pro-or-just-other-and-colorful/
under the same kind of free, non-exclusive licence and the same four
conditions (credit and link to the article, no transfer of rights or
exclusivity, not presented as our own work or as an official validation by
igor'sLAB, new uses to be agreed again). The article publishes its frequency
response only as images; no curve is included until the data is available.

## Not covered

These curves are **not** covered by the OPRA CC BY-SA 4.0 licence or by the
repository licence. Do not copy them into other projects without asking the
measurement author.

## How the curves are made

Target = B&K 5128 diffuse field with a −1 dB/octave tilt (AutoEQ target file,
MIT, © 2018–2022 Jaakko Pasanen) plus a +6 dB low shelf at 105 Hz;
correction = target − measurement, centred at 1 kHz, smoothed, limited to
+6 / −10 dB and held flat outside 50 Hz–12.5 kHz.
Built with `node tools/build-licensed-headphones.mjs <target.csv> <measurement.csv>...`.
