# Changelog

**English** | [Español](CHANGELOG.es.md)

## 2026-12-23 — Listen and choose by ear

- **Equal loudness when comparing.** “No EQ” and “Your full EQ” played at the same digital level, but an EQ that boosts sounds louder, and louder is easily taken for better. Each option is now turned down as needed to sound equally loud, using the spectrum of your own song (ITU-R BS.1770 K-weighting).
- **Blind test.** Eight rounds of A against B without knowing which one is your EQ. The same choice in 7 of 8 is needed to call it a clear preference. With a headphone correction you can also compare “Headphone only” with your full EQ, to learn whether the hearing part adds anything.
- **Strength:** soft (30 %), recommended (45 %, unchanged) or strong (60 %). At low volume: 45, 60 and 70 %.
- **Bass and treble** to taste (±6 dB), apart from the measurement. They never raise a band you marked as too loud.
- Manual adjustments are kept when strength, bass or treble change. A new test starts from the recommended result.

## 2026-12-23 — Deep review: calculation, data and audio

**Result**
- With a frequency right at the edge of what can be played and contradictory answers, the tone test with the map could end without showing the result. It no longer happens.
- The headphone's factory correction was removed at measured frequencies, but not at those heard at the quietest level or not heard at all. Now all are treated alike.
- Map detail was always compensated at 60 %. It now uses the same ratio as the rest: 45 %, or 60 % at low volume.
- If nobody presses during the opening sweep, it is not taken as "not heard".

**The test is no longer lost**
- After reloading during the map or on the result, “See my last result” opens it again. It is also kept halfway through “Improve this result”.
- The hold test pauses when stopped or interrupted, and continues with the remaining frequencies. Before, it started over.
- Sweep marks are kept if you reload halfway through the tones.
- “New test” asks before discarding an unsaved result.

**Audio**
- Opening “My EQs” during the sweep or a tone left the sound on. It now stops.
- The hold test stops if the headphones are unplugged, the output changes or the system interrupts the audio.
- Stop always responds, also from the keyboard and while the sound is starting. The speaker measurement tones can be stopped.
- A song stopped just as it starts can no longer play later.

**Screen**
- A saved EQ showed the correction and headphone line of the previous result.
- When repeating a test at −12 dBFS the level could be changed, leaving no way to continue.
- The map shows the headphone's name.
- A speaker measurement is not applied to the car, or the other way round.
- USB microphones are no longer mistaken for the device's own microphone.
- Questions and errors in the 8 languages (several appeared only in Spanish or in technical English).

## 2026-12-09 — Code clean-up

- Removed code no longer used: functions and styles of old screens (result in stages, the map as a separate test, the sweep's yes/no buttons, the separate fine-adjustment pad) and 21 unused texts in the 8 languages.
- Maps that an earlier version saved separately were no longer read: they are now removed from this browser (only that Hear key).
- Opening sweep: switching windows while holding now lets go (before it could stay marked as "heard").
- Browser tests now fail on any JavaScript error in the page, even when the screen looks right.
- README updated with the current flow; the Spanish changelog gets back the entries that were only in this file.

## 2026-12-07 — Every test now feeds the EQ

- **Constant-level sweep:** it uses the same gesture as the hold test (hold while you hear it, let go when it fades). What you mark becomes weak evidence for each test frequency (half the weight of a tone answer). It counts only away from the moment you pressed or released, and only up to where the sweep got. With both ears, only "not heard" counts, because the sweep plays to both ears at once.
- **Variable-level sweep (map):** it now follows the curve already measured for that ear and starts 10 dB above it, instead of starting high and flat. You only move the level around your own curve, so it is quicker and more exact.
- **Hold test:** the fine adjustment happens in the same pad, on the same screen. When a frequency ends, the pad turns into the fine control (drag, wheel, arrows or − / +) and turns back when you confirm.
- The estimator accepts a weight for each answer (0–1), so evidence from the sweep moves the result less than a tone answer.

## 2026-12-07 — Result page: “Apply it” first, visible device correction and new design

- “Apply it” comes first on the result page.
- The headphone factory-correction checkbox is now a switch on its own card, right between “Apply it” and the equalizer.
- “Listen and compare”: a row to choose the song, large play and stop buttons, and a segmented selector (No EQ · Headphone only · Hearing only · Full EQ).
- “Save or improve it”: tile buttons with icons.

## 2026-12-02 — 45 % compensation (60 % at low volume)

- The EQ now raises 45 % of what you hear worse than normal (60 % before). Basis: the half-gain rule (Lybarger; Byrne measured 0.46 dB per dB), NAL-R (0.31 dB per dB at each frequency) and the Knowles study on in-ear headphones (preference for treble grows much less than the threshold, and less at high volume).
- New option under “Choose the test”: “I listen to music at low volume (more boost)”, which uses 60 %. It is remembered.
- The result's “Details” explain which ratio was used and why.
- Bands you hear better keep 50 %, and the per-device limits do not change.

## 2026-12-02 — Result on one screen, compare while listening, EQ as lines

- The result is one screen again, with sections. Explanations stay under “More information” / “Details”.
- “Listen and compare” sits right under the equalizer. While the song plays you can switch between “No EQ”, “Headphone only” (factory correction), “Hearing only” and “Full EQ”, all at the same digital level. Without a headphone model only “No EQ” and “Full EQ” appear.
- The equalizer is a line chart with both ears overlaid (left blue, right red) and the headphone's factory correction dotted. Points are adjusted as before; the legend chooses which ear is edited.

## 2026-12-02 — “Listen to it”: hear the EQ with a song

- “Listen to my EQ with a song” was folded and hard to see; it became its own stage with large buttons.
- Measured in the browser with white noise: the EQ is applied (e.g. −8 dB at 60 Hz, +8–11 dB at 910 Hz and 3.6 kHz).
- Free and legal song sources are suggested: Jamendo, Live Music Archive and Free Music Archive.

## 2026-12-02 — The map inside the test

- The continuous map no longer has its own button: it is the last stage of the main test, with the hold gesture. It can be skipped on that screen and turned off under “Choose the test”.
- The map changes the result: at the test frequencies (200 Hz–10 kHz) it is combined with the measurement with less weight (±3 dB), and between them it adds detail to the equalizer bands (above 3 dB; at most half the allowed boost). If the map and the test differ by more than 6 dB, “Improve this result” is suggested.

## 2026-12-01 — Fine adjustment in “hold while you hear it”

- New option (on by default, remembered): after the automatic part, the tone keeps playing a little above threshold and is adjusted with the wheel, by dragging, with the arrow keys or − / + until “I just hear it”.
- The level is hidden during the adjustment and each adjustment starts at a random point (4–8 dB above). It is limited to ±12/15 dB of the threshold and to the authorized range.
- The adjusted value is combined with the automatic one by precision. “Skip” keeps the automatic one; after 45 s without confirming it skips by itself.

## 2026-12-01 — Step-by-step preparation, less text, frequency-change card

- Preparation is one step per screen (device, equalizer, headphone model, test type, place and volume) with Back and Next. Stopping a test goes straight back to the volume step.
- Minimal text: a title and one line per screen; longer explanations under “More information”.
- A short “New frequency” card appears when the frequency changes; in the hold test the sound pauses during the card.

## 2026-12-01 — Improve the result with either test

- “Improve this result” and “Test those frequencies again” use the test type chosen on the confirmation screen (tones or hold), whichever test made the result. New measurements are combined with earlier ones by precision.

## 2026-12-01 — Continuous hearing map

- A sweep from 200 Hz to 10 kHz with the hold gesture (about 2 minutes per ear), compared with the best-heard zones of the same ear (ISO 226 normal shape; the headphone too when known). It marks narrow, less sensitive zones between the test frequencies.

## 2026-12-01 — “Hold while you hear it” test next to the tones

- New test type (Békésy-style tracking): while held the tone gets quieter, when released it gets louder; the threshold is the average of the turns. It includes silent checks, works per ear, with touch, mouse or space bar, and stops if the page loses focus.
- Simulation (tools/simulate-hold-tracking.mjs): mean error ≈0.8 dB against 2–2.7 dB with tones, and less time per frequency. It still needs validating with real people before it becomes the default.

## Hear 3 — wider range and the phone’s own microphone · 2026-12-01

- The quietest test level goes from −80 to **−100 dBFS**, so frequencies heard even at −80 (common in the treble) get a real estimate instead of “heard at the minimum”. A test left unfinished with the old range restarts with a notice.
- The EQ calculation uses the same neighbouring-frequency guide as the test, so a frequency the test settled no longer shows as “no result” in the EQ.
- The app **remembers the starting level** you chose (e.g. −12). The elevated level still asks for its comfort check.
- **Microphone**: to measure speakers or the car, the app picks the phone’s or computer’s own microphone instead of a Bluetooth one (car, headset), so audio does not switch to “hands-free”. With several microphones a “Microphone” choice appears, with a warning for Bluetooth ones; the choice is remembered.
- Measuring with two devices stays as a fallback, only if the sound cuts out with one phone.

## Hear 3 — flags and icons · 2026-11-30

- **Languages with flags**: Spain, USA, France, Brazil, Italy, Germany, China and Japan, drawn as images so they also show on Windows (where flag emoji do not appear).
- **Device type with icons**: headphones, speakers, car, application and audio interface as large buttons instead of a drop-down; **Appearance** too (system, light, dark).
- Icons on the main buttons: play and stop, “I hear it”, “I don’t hear it”, “Too loud”, “I’m not sure”, microphone, guide, save, improve, new test, undo, reset, My EQs and delete data. Texts stay visible and translated.

## Hear 3 — “Improve this result” and retesting unheard frequencies · 2026-11-30

- New **“Improve this result”** button: repeats only the least certain frequencies of each ear (up to 3: first those left without a result, then those with the widest margin). The new answers are **added** to the earlier ones, so the result becomes more precise instead of starting over.
- When the warning says some frequencies were not heard even at the loudest level, it now offers **“Test those frequencies again”**. You check the connection first, then only those frequencies are repeated; their earlier answers are discarded but stay in the log.
- “Take another test” is now **“New test”** and still starts from scratch, e.g. for another device.
- Reloading the page in the middle of an improvement resumes it, including with both ears.

## Hear 3 — adjust the EQ right on the graph · 2026-11-30

- The result graph is now the editor. Tap a bar and adjust it with **− / +** (0.5 dB), **drag** it up or down, or use the arrow keys.
- **“Reset to the original result”** returns to the measured values; “Undo” reverts the last change. Bands changed by hand are marked on the graph.
- The separate “Adjust my EQ by hand” section is gone. The step-by-step guide, “My EQs” and the test song use the values you see.

## Hear 3 — measuring the car with two devices · 2026-11-30

- For “Car” and “Speakers”, the microphone measurement offers **“Audio over Bluetooth? Measure with two devices”**.
- The phone connected to the car only plays the tones, without opening its microphone, so Bluetooth does not switch to “hands-free”. Another phone or computer at the seat listens and shows a **short code** (e.g. `ANPS-PLHH-HHHH-HHHH-HH77-23S`).
- The code is typed on the first device and the cabin correction is used just like a normal measurement. Nothing is sent over the internet; the code carries the measured response plus a typo check.

## Hear 3 — smooth curve between frequencies · 2026-11-30

- Equalizer bands between two measured frequencies now follow a **smooth curve** (monotone cubic) instead of a straight line, so they follow the trend of your hearing, e.g. a gradual rise in the treble.
- The curve never leaves the range of the two neighbouring measurements, so it invents no peaks or dips; a flat stretch stays flat.

## Hear 3 — 1 kHz repeatability check · 2026-11-30

- At the end of each ear the app measures **1 kHz** again, independently (“Check: 1 kHz again”), about 5 more tones.
- The result shows how far apart the two measurements are. Above the expected difference (7 dB quick, 5 dB precise) it warns and suggests repeating the test: a distraction, a moved headphone or a volume change may explain it.
- Both measurements are combined, so 1 kHz becomes more precise. The time estimate includes the check.

## Hear 3 — your own models for headphones nobody has measured · 2026-11-30

- When the app estimates headphones with your **hearing baseline**, the result offers **“Save these headphones as your own model”** under a name you choose (e.g. “Trust Roha II Wireless ENC”, which has no public measurement).
- From then on it appears in the model search as “Your model” and works like any other, without the baseline. 70 % of the estimate is applied, as before.
- Saving again under the same name **averages the tests**, making the estimate steadier. It can be deleted from the search. Everything stays in your browser (up to 20 models).

## Hear 3 — Roccat Khan AIMO from an igor'sLAB measurement · 2026-11-30

- The model search includes the **Roccat Khan AIMO**. Its factory correction comes from the measurement published by **igor'sLAB**, used with permission and linked to the original article.
- igor'sLAB published the measurement only as a graph: the curve was read from it point by point (reading error ≈ ±0.5 dB). Because its 2019 rig was semi-professional, the correction is smoothed more and changes nothing above 8 kHz.
- The correction lifts the lower mids (≈200–500 Hz) and lowers the 1–2 kHz region and the peak near 6 kHz. Measure with the USB sound card effects (Swarm) turned off.
- Licensed corrections are now centred the way the app centres them before limits apply; the Logitech H390 keeps the same shape.

## Hear 3 — link to the original measurement and recorded permissions · 2026-11-30

- When the Logitech H390 is chosen (and on the result) a link to the **original SoundGuys article** appears, noting that SoundGuys has not reviewed or endorsed the app, as the permission terms require.
- `data/LICENSE-MEASUREMENTS.md` records the SoundGuys and igor'sLAB terms (Roccat Khan AIMO, no numeric data yet).
- Fixed: the model list credit text was split into two columns.

## Hear 3 — “I'm not sure” on every tone · 2026-11-30

- During the test, **“I'm not sure”** appears below the answers. Use it when a tone is right at the edge instead of guessing.
- The app counts it as weak evidence that your threshold is close to that level; it never replaces a firm yes or no.
- In simulation, answering “not sure” instead of guessing lowers the typical error from ≈2.9 to ≈2.3 dB in the quick test and from ≈1.9 to ≈1.7 dB in the precise one, with the same number of tones.

## Hear 3 — Logitech H390 from a SoundGuys measurement · 2026-11-30

- The model search now includes the **Logitech H390** (also “ClearChat Comfort”), which OPRA lacks. Its factory correction comes from the **SoundGuys** measurement (B&K 5128), used with their permission; the list and the result say so.
- Only the derived correction curve is published, not the original measurement. The correction lifts the bass (the H390 rolls off below 100 Hz) and the treble, at most +6 dB.
- Details and permissions in `data/LICENSE-MEASUREMENTS.md`. The repository audit fails if a model is added without its recorded permission.

## Hear 3 — measuring speakers and car with the microphone (precision plan, delivery 6) · 2026-11-29

- With “Speakers” or “Car”, **“Measure your speakers with the microphone”** (optional): placed where you listen, the device plays warble tones from 63 Hz to 5 kHz for about 12 seconds while its microphone listens. Nothing is recorded or sent.
- The result detects room or cabin peaks (e.g. booming bass) and **reduces them in part** (50 %, boosts at most +3 dB); above 5 kHz nothing changes, because phone and computer microphones are not calibrated.
- As with headphones, the speakers’ sound is separated from your hearing so it is not corrected twice. It can be removed on the result.
- With Bluetooth audio (e.g. the car), the microphone may switch to “hands-free”: the app recommends a cable or the device’s own speakers.

## Hear 3 — margins and quality checks (precision plan, delivery 7) · 2026-11-29

- Each recommended value carries its **margin** (the measurement’s uncertainty scaled to the compensation). The result shows the typical margin and the step-by-step guide shows it per band (e.g. “margin ±1.5 dB”).
- If you answered “I hear it” in silent checks (2 or more, or over 30 %), the result warns you and suggests repeating the test, answering “I don’t hear it” when unsure.

## Hear 3 — hearing baseline for headphones not in the list (precision plan, delivery 4) · 2026-11-29

- After a test with a listed model (e.g. Soundcore Liberty 2 Pro) you can press **“Save as my hearing baseline”**. Only the shape of your hearing per ear is stored, without the headphone’s sound (best done with the “Precise” test).
- With headphones that are **not** listed (e.g. Logitech H390 or Roccat Khan AIMO), the app compares the new test with your baseline and **estimates how they sound**: it corrects 70 % of that difference (it is the difference of two tests) and keeps your hearing compensation.
- It can be turned off before the test, removed on the result and deleted at any time; “Delete my data” also removes it.

## Hear 3 — headphone model and factory correction (precision plan, delivery 5) · 2026-11-29

- With headphones you can search for your **model** (optional) among about 6,200 in the open **OPRA** database (CC BY-SA 4.0, including AutoEQ and profiles by oratory1990 and other measurers). The list is only downloaded when you start typing.
- If you choose a model, the app **separates the factory sound from your hearing**: it first removes from your answers what the headphone already plays too loud or too soft, computes your hearing compensation and then adds its factory correction (averaged over each band of your equalizer). Nothing is counted twice.
- On the result you can include or remove the factory correction; it says whose profile it is (e.g. oratory1990) and that it comes from OPRA.
- The Soundcore Liberty 2 Pro is listed (oratory1990 profile). Models not listed (e.g. Logitech H390 or Roccat Khan AIMO) work as before, without factory correction.
- Data and licence in `data/LICENSE-OPRA.md`; rebuilt with `node tools/build-headphone-db.mjs`.

## Hear 3 — ambient noise and sound effects (precision plan, delivery 3) · 2026-11-29

- **Measure noise (optional):** 5 seconds with the phone or computer microphone, nothing recorded or sent. Result: quiet, some noise or too noisy, with a note when the noise is low-pitched (engine, fan) because it affects low frequencies. If the browser cannot turn off the microphone’s automatic gain, the result is marked as a guide only.
- **Watch the noise during the test (optional):** if a loud noise happened while a tone played and you answered “not heard”, that tone is repeated at the same level (at most 3 times per frequency). The microphone closes when the test stops or you leave. Not recommended with Bluetooth headphones.
- **Before starting: turn off sound effects.** Tips per system: Spatial Audio and Music EQ on iPhone; Dolby Atmos and the system equalizer on Android; “Audio enhancements” and “Spatial sound” on Windows; headphone or sound-card software (virtual 7.1 in Roccat Swarm, Realtek, Dolby, Sonic, Blue VO!CE).
- On iPhone the test plays even with the silent switch on (Safari 16.4 or later).

## Hear 3 — quick and precise modes (precision plan, delivery 2) · 2026-11-29

- The test no longer measures at your equalizer's bands but at **fixed audiometric frequencies** (63 Hz to 12 kHz). The result is then adapted to your equalizer's bands, so precision no longer depends on whether it has 5 or 31 bands.
- **Test precision:** “Quick” (about 5 frequencies per ear, ≈4 min with headphones) or “Precise” (up to 11 frequencies and more tones per frequency, ≈13 min). The app shows how many frequencies and how long before starting.
- On the result you can **choose another equalizer** (e.g. from 5 to 10 bands) and the same measurement adapts without repeating the test.
- Changes smaller than 2 dB are no longer recommended: they are within the test's margin of error.
- Simulation: quick has a typical error of ≈3 dB per frequency; precise ≈2 dB, and two tests of the same person differ by ≈2.7 dB.

## Hear 3 — new measurement engine (precision plan, delivery 1) · 2026-11-29

- Frequencies are no longer measured by "6 dB up/down and halve". A **Bayesian estimator** (Psi-style) keeps the probability of where your threshold is, picks the next tone where it is most informative and reports the threshold with its margin of error.
- **Pulsed tones** (250 ms on / 150 ms off): easier to tell apart from tinnitus or background noise.
- **Silent control trials**: one per frequency. If someone answers "I hear it" when nothing played, the calculation accounts for it.
- The EQ uses all your answers, not just two: one stray answer no longer leaves a band without a result or moves its value much.
- In simulation with virtual listeners (`node tools/simulate-threshold-precision.mjs`): bands without a result drop from ≈40 % to under 2 %, the typical error per frequency is ≈3 dB and two tests of the same person differ by ≈4 dB, with the same number of tones as before.
- Unfinished tests saved before this version must be started again.

## Hear 3 — clearer result, step-by-step guide and “My EQs” · 2026-11-29

- New main button on the result: **“Apply to my equalizer step by step”**. It shows one band per screen (large frequency, value, a control showing which way to move it and “Raise/Lower this control to…”), with Previous / Done, next and a finish screen. Designed for copying values by hand into a hardware equalizer or an app.
- For per-ear results the guide asks whether your equalizer has a single setting (it uses the average of both ears, rounded to 0.5 dB) or separate left and right.
- **“My EQs”**: save the result with a name (e.g. “Headphones · 11/29/2026”) and reopen it from the home screen or “Help and data” to view or apply it again. Rename by saving again, or delete. Results saved with the previous library appear in the list automatically.
- **“Delete my data from this browser”** under “Help and data”, with confirmation. It only removes AudioCal Hear data, never other sites' data.
- Removed: copy text and TXT/CSV/PNG downloads, the duplicated value list under the chart, the in-progress test download, History, Edit saved EQ, Restore backup, Privacy and data, Private equalizer image, Technical diagnostics and Offline use. Their old addresses redirect to the main screen.
- Browsers that had enabled offline use get an automatic cleanup: the stored copy deletes itself.
- Design: more readable main button on mobile, aligned secondary actions, width-limited volume notice, good contrast in the light-theme help menu and buttons that no longer “jitter” when the pointer rests on their edge.
- Code: removed 24 modules, 26 unit-test files, 18 browser specs and about 350 unused translations (the dictionary drops from 386 KB to 132 KB). The repository audit now flags any unused module.

## Hear 3 — visual review and cleanup · 2026-11-29

- The six secondary pages (history, saved EQ, restore, privacy, private image and diagnostics) now share the main page design: “hear.” wordmark, colors, typography, light/dark theme and a simple menu (Home · My equalizer · History · More).
- Technical wording replaced with plain language in 8 languages (no more “V3 catalog”, “Web Locks”, “keys”…).
- Result: per-ear chart without overlapping labels, short labels (3.6 kHz), readable panels in the light theme, keyboard-reachable chart and texts explaining the new method.
- Removed the duplicated old exam (its address redirects to the main test) and nine modules only it used.
- Removed the Hear 2 rollback copy with its sources, beta package and tests. Data stored by the previous version can still be read and restored.
- Also removed three unused research modules, about 150 unused translation strings (dictionary from 411 KB to 325 KB) and the old home page styles.
- Tab icon on every page.

## Hear 3 — HearID-style EQ · 2026-11-28

- The EQ compares your thresholds with normal hearing (ISO 226:2003 curve shape) instead of your own average. Normal hearing gives an almost flat curve; only frequencies (or the ear) heard worse are boosted.
- With headphones the test runs ear by ear, left then right, with one curve per ear. Speakers, cars and browsers without stereo panning keep a single curve.
- Partial compensation (≈60 % of a deficit, 50 % of an excess), limited to +12 / −8 dB for headphones, apps and interfaces and +8 / −6 dB for speakers and cars.
- Frequencies not heard even at the highest level get at most half of the allowed boost; frequencies heard even at the lowest level can only be reduced.
- The own-song preview applies each ear's curve separately.
- An interrupted right-ear test resumes without losing the left ear.
- Pending: saving this per-ear EQ to the browser library; for now keep it by downloading TXT, CSV or PNG.

## Hear 3 — EQ accuracy and preview · 2026-11-28

- Default bands now cover bass and treble: 5 bands from 60 Hz to 14 kHz (Android's built-in equalizer). The 125 Hz–2 kHz 5-band layout remains available.
- Device type and bands are chosen in plain view before starting.
- When almost everything is heard even at the lowest digital level, Hear explains that the physical volume is too high and asks to repeat the test instead of showing an unexplained flat curve. It also warns when several bands are not heard at the highest level, without asking to raise the volume.
- “Too loud” no longer weakens a deeper cut: it keeps the calculated cut and guarantees at least −1 dB.
- One deviating band no longer pushes its neighbours in the opposite direction.
- New: listen to the EQ with your own song, comparing with and without EQ at the same level. The file is never uploaded or stored and nothing plays until you press Play.
- Copied text, TXT and PNG exports use the selected language.

## Hear 2.0 development preview — 2026-11-02

- Consolidated earlier feature branches into a single `main` and removed 27 obsolete branches; no lost or hidden EQ algorithms are to be reintroduced.
- Results now show one conservative, editable EQ with optional music refinement, manual equipment transfer, evidence audit and text/image exports.
- Added eight-language result localization updates, accessible keyboard controls, a scoped screen-reader test-frequency announcement and semantic progress indicator.
- Updated browser regressions for mobile/WebKit/desktop, kept raw hearing thresholds and profile storage unchanged.
- **Still not validated with physical hardware:** Bluetooth routing, left/right acoustic isolation, calibrated SPL or device frequency response. See [device QA](docs/HEAR-V2-DEVICE-QA.md).

## v1.9.0 — 2026-10-31

- Added **Apply my EQ settings**: manual guided transfer to Spotify, YouTube Music and headphones/speaker/car equalizers.
- Kept local user-selected audio playback and direct A/B EQ comparison unchanged.
- Added mobile/desktop-specific paths with clear restrictions and no remote control of streaming apps.
- Supports original 7-/10-band presets, standard/custom frequency layouts, explicit target gain limits, exact and log-interpolated mappings.
- Marks approximate, capped and unsupported frequencies instead of presenting them as exact EQ values.
- Added band-by-band steps, progress, reviewed-band markers and copyable full frequency/gain instructions.
- No account access, streaming capture, new runtime dependencies or profile migrations.
- Added regression tests for mapping and browser workflows, retained the existing hearing-threshold and safety checks.

## v1.8.2 — 2026-10-31

- When a tone response differs from an earlier answer near the threshold, perform up to six additional alternating checks instead of immediately discarding the frequency.
- Accept a threshold only when the louder boundary is heard repeatedly and the softer boundary is missed repeatedly; otherwise preserve the original answers without manufacturing a dB value.
- Added an in-place **Repeat this frequency** action for measurements that could not be confirmed.
- Replaced the misleading “uncertain result” message with an explicit explanation of why the threshold was not confirmed.
- Retained the 20-tone / 60-second automatic sound-playback limit, the −24…−84 dBFS range and compatibility with local profiles.
- Added unit tests for recoverable and irreproducible answers plus a real-browser regression scenario.

## v1.8.1 — 2026-10-30

- Validated imported and locally stored profiles, bounded measurement arrays and gain values, with a 2 MB backup import limit.
- Enabled bounded interpolation between observed frequencies in quick mode, while counting only actual measurements toward automatic EQ coverage.
- Added cascaded peaking-filter headroom estimation with fixed preamp budget during A/B comparisons and bypass.
- Restored Web Audio processing when resuming local music after changing pages; cleanly disconnect stopped tone nodes.
- Removed obsolete functions, counters and a stale timer reference. Added translations of new warning/estimate labels.
- Passed 12 headless-browser regression cases plus DSP/normalization and player lifecycle tests; physical acoustic testing remains outstanding.

## v1.8.0 — 2026-10-30

- Added configurable −24 to −84 dBFS digital testing range with −36 dBFS default, explicit safety confirmation near −24, and warnings at the lower end.
- Replaced automatic coarse/fine descent with explicit heard/not-heard answers, adaptive ~12 dB discovery, 1 dB refinement, and two confirmation tones (up to 60 seconds of playback per first-pass frequency).
- Preserved the “still audible at floor” outcome without automatically cutting EQ gain.
- Added 3-step guided preparation, optional temporary microphone relative-noise check, fast (up to 6 frequencies) and complete modes, separate-ear default for headphones and a non-clinical left/right digital threshold chart.
- Preserved 7- and 10-band photo EQs, standard/custom bands, local profile compatibility and eight-language support.
- Verified JavaScript syntax, viewport layout, multilingual preparation and simulated threshold/still-heard flows; no physical-acoustic validation claimed.

## v1.7.0 — 2026-10-30

- Added optional **Smart Tonal Balance** in the result screen: two music A/B comparisons per selected EQ band with reversed order and smaller verification step.
- Automatically apply **±2 dB** only for consistent choices, **±1 dB** for a single supported preference, and **0 dB** for conflicting/equal decisions. Cumulative cuts limited to −6 dB and boosts to +3 dB; repeated sessions required for large cuts.
- Preserve old threshold data and store balance adjustments plus simple decision history separately per device.
- At the end of the threshold test, ask whether the tone remained audible; a still-audible tone does **not** automatically reduce any band.
- Maintain fixed global playback headroom between comparisons; perceived loudness matching is not guaranteed.
- Verified responsive UI, audio filter update, and profile persistence in a simulated Chromium browser at mobile and desktop sizes; hardware/Bluetooth validation remains pending.

## v1.6.1 — 2026-10-30

- Repositioned the multilingual no-installation badge to its own left-aligned row on narrow mobile screens, including 9:21 portrait.
- Added flexible container sizing and two-column setup/EQ comparison layouts on larger desktops (4:3 to 21:9).
- Prevented large gaps between the music preview and optional EQ controls on ultrawide screens.
- Verified eight screen sizes and badge translations in eight locales with no horizontal document overflow.
- Left audio algorithms, stored profiles and frequency presets unchanged.

## v1.6 — 2026-10-30

- Added offline localization for Spanish, English, French, Portuguese, Italian, German, Simplified Chinese and Japanese, with a persistent in-app selector and browser-language detection.
- Translated setup, profiles, test screens, EQ editor, safety text, messages and accessible labels; user-created names are preserved.
- Removed duplicate time-estimation helper, unused variables/constants, obsolete CSS rules and redundant EQ slider handling.
- Maintained profile storage compatibility and did not change the audio calibration or EQ recommendation algorithms.
- Tested 8 locales on simulated mobile Chromium and verified the coarse/fine audio flow and EQ controls.

## v1.5 — 2026-10-30

- Replaced the form-heavy setup with tappable device and EQ cards, two-choice listening/verification modes and a live compact duration summary.
- Featured the active profile and moved backups and supported-frequency catalogs into collapsible panels.
- Added tap-to-select EQ bands and a compact slider/± editor that retains music playback and writes adjustments to the selected profile.
- Kept detailed numeric values and hearing-test metrics behind expandable panels to reduce clutter.
- Retained v1.4 profile storage compatibility and the existing adaptive hearing test.

## v1.4 — 2026-10-30

- Added 3-round optional music A/B preferences (bass, vocals, treble) and stored those separately from hearing thresholds.
- Added results warning when a trial finishes without a usable threshold, and a targeted retry for those bands only.
- Suppress hearing-threshold-based EQ unless at least 60% of bands have usable data; manual and music-preference settings remain available.
- Stopped manual EQ gain adjustments from resetting the music player.
- Limited the provisional ±6 dB car-range warning to the 7-band car preset.
- Reinforced comfortable-volume safety guidance. No acoustic calibration or diagnostic claims.

## v1.3 — 2026-10-30

- Added an adaptive hearing test: coarse steps of up to 6 dB followed by 1 dB fine steps, each held for 3 seconds.
- First-pass automatic audio lasts at most 42 seconds; optional verification adds at most 15 seconds, for **57 seconds per frequency and ear**.
- Switched the default to one pass and updated the duration calculations and test indicators.
- Timed-out tests are saved as undetermined rather than assigned an unmeasured threshold.
- Previously saved profiles remain compatible.

## v1.2 — 2026-10-30

- Added a duration estimate to setup that updates when users change the band layout, channel mode, number of passes, or custom frequencies.
- Added maximum playback-time calculations based on 41 digital levels × 3 seconds × total trial count.
- Added a remaining-time display during a test and a personalized estimate after at least two measured thresholds.
- Stored elapsed time per trial, preserving compatibility with older saved profiles.
- No changes to the tone generator or EQ estimation algorithm.

## v1.1 — 2026-10-30

- Increased each level's duration to 3 seconds; reduced the level by 1 dB per step and added the countdown display.

## v1.0 — 2026-10-30

- Introduced descending-tone subjective hearing test, local profiles, and suggested EQ gains.
- Added 7-band and 10-band presets based on project reference images, additional standard layouts and a custom preset.
- Added A/B comparison with a locally selected audio file and import/export support.
