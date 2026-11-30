# Licensed headphone measurements

`licensed-headphones-v1.json` adds headphones that OPRA does not cover. Each
entry is a factory-correction curve **derived** from a measurement whose
author allowed AudioCal Hear to use it. The raw measurements are not
published here; they belong to their authors.

| Model | Measurement | Rig | Permission |
|---|---|---|---|
| Logitech H390 | SoundGuys — https://www.soundguys.com/logitech-h390-review-86372 | B&K 5128 | Granted to the project owner by SoundGuys (November 2026) |

These curves are **not** covered by the OPRA CC BY-SA 4.0 licence or by the
repository licence. Do not copy them into other projects without asking the
measurement author.

How the curves are made: target = B&K 5128 diffuse field with a −1 dB/octave
tilt (AutoEQ target file, MIT, © 2018–2022 Jaakko Pasanen) plus a +6 dB low
shelf at 105 Hz; correction = target − measurement, centred at 1 kHz,
smoothed, limited to +6 / −10 dB and held flat outside 50 Hz–12.5 kHz.
Built with `node tools/build-licensed-headphones.mjs <target.csv> <measurement.csv>...`.
