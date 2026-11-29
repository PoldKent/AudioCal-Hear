# Headphone model data

`opra-headphones-v1.json` is derived from the **OPRA** database
(https://github.com/opra-project/OPRA), whose manufacturer, product and EQ
data is licensed under **CC BY-SA 4.0**
(https://creativecommons.org/licenses/by-sa/4.0/). OPRA includes data from the
AutoEQ project (MIT, © 2018–2022 Jaakko Pasanen) and presets by oratory1990
and other measurement authors, who are credited per model in the data.

Changes: one factory-correction preset kept per model (preferring
oratory1990, then AutoEQ presets measured by oratory1990, Rtings, crinacle…),
reduced to brand, model, type, preset author and parametric filters. Built with
`node tools/build-headphone-db.mjs <OPRA dist/database_v1.jsonl>`.

This derived file is distributed under the same **CC BY-SA 4.0** licence.
The OPRA logo in `assets/opra-logo.png` is used for attribution as requested
by the OPRA project.
