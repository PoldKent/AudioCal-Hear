/**
 * Hear 3.0 — provisional sweep exploration planner.
 *
 * D-008, D-028–030, D-033–034, D-038, D-043.
 * ONLY organizes user-reported changes during a logarithmic frequency sweep.
 * It does NOT generate audio, infer a threshold, calibrate SPL, or calculate EQ.
 */
const requireValue = (valid, message) => { if (!valid) throw new Error(message); };
const finite = n => typeof n === 'number' && Number.isFinite(n);

export function createSweepPlan({ minHz, maxHz, durationSeconds = 30, sampleRate = null } = {}) {
  requireValue(finite(minHz) && finite(maxHz) && minHz >= 20 && maxHz > minHz && maxHz <= 20000,
    'Invalid sweep frequency range');
  requireValue(finite(durationSeconds) && durationSeconds >= 10 && durationSeconds <= 180,
    'Invalid sweep duration');
  requireValue(sampleRate === null || (finite(sampleRate) && sampleRate > 0 && maxHz < sampleRate / 2),
    'Sweep exceeds the sample-rate Nyquist limit');
  return Object.freeze({
    method: 'log-frequency-user-report-v1',
    minHz, maxHz, durationSeconds,
    sampleRate,
    acousticCalibration: 'none',
    evidenceClass: 'subjective-sweep-reports-not-thresholds',
  });
}

export function frequencyAtSweepTime(plan, elapsedSeconds) {
  requireValue(plan?.method === 'log-frequency-user-report-v1', 'Invalid sweep plan');
  requireValue(finite(elapsedSeconds), 'Invalid elapsed time');
  const portion = Math.max(0, Math.min(1, elapsedSeconds / plan.durationSeconds));
  return plan.minHz * ((plan.maxHz / plan.minHz) ** portion);
}

function checkedReports(plan, events) {
  requireValue(Array.isArray(events), 'Sweep events must be an array');
  let last = -1;
  return events.map(e => {
    requireValue(e && finite(e.elapsedSeconds) && e.elapsedSeconds >= 0 &&
      e.elapsedSeconds <= plan.durationSeconds && e.elapsedSeconds > last,
      'Sweep event timestamps must increase within the plan');
    requireValue(typeof e.heard === 'boolean', 'Sweep response must be explicit');
    last = e.elapsedSeconds;
    // Derive frequency from the plan and event time; do not trust a claim
    // that a browser has measured acoustic hearing sensitivity.
    return {
      elapsedSeconds: e.elapsedSeconds,
      frequencyHz: frequencyAtSweepTime(plan, e.elapsedSeconds),
      heard: e.heard,
      source: 'user-report-during-sweep',
    };
  });
}

/**
 * Save a click without converting it to an audiometric threshold.
 * Event frequency is derived from elapsed audio-clock time.
 */
export function addSweepReport(plan, events, { elapsedSeconds, heard } = {}) {
  const base = checkedReports(plan, events);
  const combined = checkedReports(plan, [...base, { elapsedSeconds, heard }]);
  return combined;
}

function checkedBands(bands) {
  requireValue(Array.isArray(bands) && bands.length >= 2 && bands.length <= 31,
    'Expected 2–31 graphic EQ bands');
  const ids = new Set();
  return bands.map((band, i) => {
    requireValue(band && typeof band.id === 'string' && band.id.trim() &&
      !ids.has(band.id), 'Band ids must be unique');
    ids.add(band.id);
    requireValue(finite(band.frequencyHz) && band.frequencyHz >= 20 &&
      band.frequencyHz <= 20000, 'Invalid band frequency');
    return { id: band.id, frequencyHz: band.frequencyHz, inputOrder: i };
  });
}

/**
 * D-029: every real EQ band still needs an individual confirmation tone.
 * D-028: maintain initially ordered bands; supply only optional later
 * priority hints based on reported changes, never on invented thresholds.
 */
export function planSweepConfirmations(plan, events, bands) {
  const reports = checkedReports(plan, events);
  const graphicBands = checkedBands(bands);
  const transitions = [];
  for (let i = 1; i < reports.length; i++) {
    if (reports[i - 1].heard === reports[i].heard) continue;
    transitions.push({
      fromHz: reports[i - 1].frequencyHz,
      toHz: reports[i].frequencyHz,
      firstHeard: reports[i - 1].heard,
      nextHeard: reports[i].heard,
      kind: 'reported-change-interval-not-threshold',
    });
  }
  const initialOrder = graphicBands
    .map(b => ({
      id: b.id,
      frequencyHz: b.frequencyHz,
      mustConfirmWithDiscreteTone: true,
      outsideSweep: b.frequencyHz < plan.minHz || b.frequencyHz > plan.maxHz,
      matchedTransitionInterval: transitions.some(t =>
        b.frequencyHz >= t.fromHz && b.frequencyHz <= t.toHz),
    }))
    .sort((a, b) => a.frequencyHz - b.frequencyHz || a.id.localeCompare(b.id));
  const laterAdaptiveCandidates = initialOrder
    .filter(b => b.matchedTransitionInterval)
    .map(b => ({ id: b.id, frequencyHz: b.frequencyHz, reason: 'within-subjective-transition-interval' }));
  return {
    interpretation: 'preliminary-sweep-navigation-only',
    thresholdsEstimated: 0,
    eqGainsCalculated: 0,
    reportCount: reports.length,
    transitions,
    initialOrder,
    laterAdaptiveCandidates,
    evidenceLimit: 'User clicks during a moving tone cannot establish calibrated thresholds or frequency response.',
  };
}

/**
 * What the constant-level sweep says about each test frequency, as weak
 * yes/no evidence at the sweep level (it now also shapes the result).
 * - The state at a band is the last mark before the sweep reached it.
 * - Bands within guardOctaves of a change are left out: the reaction time
 *   blurs where the change really happened.
 * - startHeard: state before the first mark (holding: not yet heard).
 * - binaural: the sweep played to both ears, so "heard" may come from the
 *   better ear only; then only "not heard" counts for each ear.
 */
export function hear3SweepEvidence({plan,events,bands,levelDbfs,startHeard=null,guardOctaves=0.25,
  weight=0.5,binaural=false,untilSeconds=null}={}){
  const reports=checkedReports(plan,events);
  // Never pressed: the listener may simply not have taken part (watching,
  // reading). Silence is not evidence of "not heard".
  if(!reports.some(r=>r.heard))return Object.freeze([]);
  // A sweep stopped early says nothing beyond the frequency it reached.
  const stoppedEarly=finite(untilSeconds)&&untilSeconds<plan.durationSeconds;
  const reachedHz=stoppedEarly?frequencyAtSweepTime(plan,Math.max(0,untilSeconds)):plan.maxHz;
  requireValue(finite(levelDbfs),'Invalid sweep level');
  requireValue(Array.isArray(bands),'Expected bands');
  const marks=[...(startHeard===null?[]:[{frequencyHz:plan.minHz,heard:Boolean(startHeard),implicit:true}]),...reports];
  if(!marks.length)return [];
  const changes=[];
  for(let i=1;i<marks.length;i++)if(marks[i].heard!==marks[i-1].heard)changes.push(marks[i].frequencyHz);
  const out=[];
  for(const b of bands){
    const f=b.frequencyHz;
    if(!finite(f)||f<plan.minHz||f>reachedHz)continue;
    if(stoppedEarly&&Math.log2(reachedHz/f)<guardOctaves)continue;
    const before=marks.filter(m=>m.frequencyHz<=f);
    if(!before.length)continue;
    if(changes.some(c=>Math.abs(Math.log2(c/f))<guardOctaves))continue;
    // Within guardOctaves after the implicit start nothing is known yet.
    if(before.length===1&&before[0].implicit&&Math.log2(f/plan.minHz)<guardOctaves)continue;
    const heard=before.at(-1).heard;
    if(binaural&&heard)continue;
    out.push(Object.freeze({frequencyHz:f,digitalLevelDbfs:levelDbfs,response:heard?'heard':'not-heard',weight,source:'sweep'}));
  }
  return Object.freeze(out);
}
