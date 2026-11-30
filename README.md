# AudioCal Hear

**English** · [Español](README.es.md)

### Hear. Adjust. Enjoy.

A free, experimental browser-based listening and EQ personalization tool for headphones, speakers and parked car audio. No account, installation or payment is required.

[**Open Hear 3**](https://poldkent.github.io/AudioCal-Hear/) · [Support the project](SUPPORT.md#english)

[![Source and regression tests](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/source-tests.yml/badge.svg)](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/source-tests.yml) [![Browser UI regression](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/browser-ui.yml/badge.svg)](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/browser-ui.yml)

## How to use Hear 3

1. Select your equipment and real EQ frequencies: 4, 5, 7, 10, 15 or 31 bands, or 2–31 custom frequencies. Five bands are the default.
2. Set and explicitly confirm a low, comfortable, fixed physical volume. Never turn up the volume to chase an inaudible tone.
3. Listen to the optional sweep, then start each tone and respond: heard comfortably, not heard, or too loud. Stop playback at any time.
4. Review your EQ. You can correct a frequency, fine-tune it by hand in 0.5 dB steps (with undo and redo) or hear it with your own song.
5. Press “Apply to my equalizer step by step”: Hear shows one band per screen, with its frequency, the value and which way to move the control, so you can copy it by hand into your hardware equalizer or app. If your result is per ear and your equalizer has a single setting, it uses the average of both ears.
6. Optionally save it with a name in “My EQs” to reopen later.

## Current capabilities

| Area | Hear 3 |
|---|---|
| Listening | Optional 20-second sweep, user-initiated tones, selective retest and interruption |
| EQ | Curve compared with a normal ear (HearID style), editable, band-by-band guide to apply it by hand |
| Data | “My EQs”: up to 50 named curves in this browser; “Delete my data” removes only Hear's data |
| Privacy | No accounts, uploads, backend or analytics |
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
