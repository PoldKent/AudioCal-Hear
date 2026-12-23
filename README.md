# AudioCal Hear

**English** · [Español](README.es.md)

### Hear. Adjust. Enjoy.

A free, experimental browser-based listening and EQ personalization tool for headphones, speakers and parked car audio. No account, installation or payment is required.

[**Open Hear 3**](https://poldkent.github.io/AudioCal-Hear/) · [Support the project](SUPPORT.md#english)

[![Source and regression tests](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/source-tests.yml/badge.svg)](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/source-tests.yml) [![Browser UI regression](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/browser-ui.yml/badge.svg)](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/browser-ui.yml)

## How to use Hear 3

1. **Prepare** on short screens: your device (headphones, speakers or a parked car), the bands of your equalizer (4 to 31, or your own frequencies), the headphone model if you want its factory sound removed, the test type and a low, comfortable, fixed volume. Never turn the volume up to chase an inaudible tone.
2. **Take the test**, one ear at a time:
   - Choose one of two tests. **Tones:** it opens with a 20-second sweep (hold while you hear it), then you answer each tone: heard, not heard, not sure or too loud. **Hold while you hear it:** you hold while the tone is audible, with an optional fine adjustment in the same button.
   - At the end of either one, the **continuous map**: a sweep that follows your measured curve and finds detail between frequencies.
   - Everything you answer adds to the result. You can stop the sound at any time: the test pauses and continues where it was.
3. **Review your result** on one screen: “Apply it” at the top, the device correction, the equalizer with both ears on one editable graph (with undo and reset), listening with your own song while comparing no EQ / headphone only / hearing only / full EQ at equal loudness, choosing strength, bass and treble by ear, an 8-round blind test, and the map.
4. **Apply it** by hand in your equalizer with the band-by-band guide. If your equalizer has one setting for both ears, use the average.
5. If you want, **save it** in “My EQs” or **improve it** by repeating only the frequencies with the widest margin. If you close the page, “See my last result” opens it again.

## Current capabilities

| Area | Hear 3 |
|---|---|
| Test | Tones (with an opening sweep) or “hold while you hear it” with fine adjustment, continuous map; silent checks, 1 kHz retest, noise monitoring |
| EQ | Compared with a normal ear (ISO 226, HearID style), compensates 45 % of what you hear worse (60 % at low volume), headphone factory correction when known, editable |
| Devices | Headphones (OPRA models and measurements used with permission, or your own models), speakers and cars measured with the microphone |
| Data | “My EQs”: up to 50 named curves in this browser; “Delete my data” removes only Hear's data |
| Privacy | No accounts, uploads, backend or analytics; the microphone never records or sends audio |
| Interface | Responsive layout, system/light/dark themes, eight languages |

[Current audit](AUDIT.md) · [Release evidence](docs/hear3/release-evidence-gate.json) · [Software status](docs/hear3/62-software-closure-and-release-gate.md)

## Safety and privacy

This experimental listening aid is not an audiometer, medical device, calibrated hearing test or substitute for an audiologist. Digital dBFS is not acoustic SPL. Stop immediately if sounds cause discomfort, pain or ringing. Never test at maximum volume. EQ is never applied automatically. Physical device equivalences and clinical validity are not established; `stableReleaseClaim:false` remains in force. Owner hardware acceptance is recorded in [issue #96](https://github.com/PoldKent/AudioCal-Hear/issues/96), not an independent measurement report.

Your saved EQs stay only in this browser. The app does not encrypt them. GitHub may process technical access information under its own policies. [Privacy](PRIVACY.md) · [Terms](TERMS.md).

## Data credits

The optional headphone model list is derived from [OPRA](https://github.com/opra-project/OPRA) (CC BY-SA 4.0), which includes AutoEQ data (MIT) and profiles by oratory1990 and other measurement authors. Details in [data/LICENSE-OPRA.md](data/LICENSE-OPRA.md). Some models OPRA lacks use measurements from their authors with permission ([SoundGuys](https://www.soundguys.com/product/logitech-h390/) for the Logitech H390 and [igor'sLAB](https://www.igorslab.de/en/roccat-khan-aimo-in-test-better-than-the-roccat-khan-pro-or-just-other-and-colorful/) for the Roccat Khan AIMO; neither endorses this app); see [data/LICENSE-MEASUREMENTS.md](data/LICENSE-MEASUREMENTS.md).

## Development

Use Node.js 22, the CI baseline. Run `npm run build` and `npm run verify` from the root. The public entry is copied from `src/hear3-entry.html`; browser ES modules and shared CSS live in `src/hear3/`. Old preview and exam bookmarks redirect home. [Developer guide](DEV_GUIDE.md) · [Browser QA](BROWSER_QA.md) · [CI](https://github.com/PoldKent/AudioCal-Hear/actions).

## Support and contributions

The official app remains free. Voluntary contributions do not unlock features or priority. [USDC or BBTC on Ethereum (ERC-20): instructions and verification](SUPPORT.md#english). Report bugs or propose improvements in [GitHub Issues](https://github.com/PoldKent/AudioCal-Hear/issues) without sharing private records. [Contribution policy](CONTRIBUTING.md).

## Rights and history

© 2026 PoldKent — All rights reserved to the extent lawfully held. Public source visibility does not imply an open-source license. GitHub's public repository terms and mandatory legal exceptions remain unaffected. Independent project, not affiliated with or endorsed by manufacturers. [Rights notice](LICENSE.md) · [Terms](TERMS.md) · [Changelog](CHANGELOG.md) · [Historical release notes](https://github.com/PoldKent/AudioCal-Hear/releases) · [Previous README and historical features](https://github.com/PoldKent/AudioCal-Hear/blob/e5bdc69d8ee537e891dcc79de839c511931c0963/README.md).
