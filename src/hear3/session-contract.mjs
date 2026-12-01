/**
 * Hear 3.0 phase-1 state contract (D-003, D-006, D-037, D-054–057, D-063).
 * PURE STATE ONLY: this module does NOT control physical audio output.
 * Audio adapter MUST silence playback on ANSWER/INTERRUPT/ROUTE_CHANGED.
 */
export const SESSION_SCHEMA_VERSION = 1;

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

export function createSession({ profileId, routeId = null, minDbfs, maxDbfs }) {
  ensure(typeof profileId === 'string' && profileId.trim(), 'profileId is required');
  ensure(Number.isFinite(minDbfs) && Number.isFinite(maxDbfs) && minDbfs <= maxDbfs && maxDbfs <= 0, 'Invalid authorized digital range');
  return {
    schemaVersion: SESSION_SCHEMA_VERSION,
    profileId,
    routeId,
    authorizedDigitalRangeDbfs: { minDbfs, maxDbfs },
    status: 'ready',
    currentTone: null,
    observations: [],
    invalidatedToneIds: [],
    routeCheckRequired: false,
    interruption: null,
  };
}

/**
 * Does NOT resume automatically or elevate authorized digital limits.
 * Route confirmation is only a user-perceived route check; it does not
 * establish physical device identity, SPL, or acoustic calibration.
 */
export function transitionSession(session, event) {
  ensure(session?.schemaVersion === SESSION_SCHEMA_VERSION, 'Unknown session schema');
  ensure(event && typeof event.type === 'string', 'Event type is required');
  switch (event.type) {
    case 'START_TONE': {
      ensure(session.status === 'ready' && !session.routeCheckRequired, 'Session cannot play a tone');
      const { toneId, frequencyHz, digitalLevelDbfs, channel = 'joint', catchTrial = false } = event;
      // A catch trial is a SILENT control trial: its planned level is only
      // shown, never played. It measures false "heard" answers.
      ensure(typeof catchTrial === 'boolean', 'Invalid catch-trial flag');
      ensure(typeof toneId === 'string' && toneId.length > 0, 'toneId is required');
      // A retired or interrupted tone ID is never eligible for reuse. This
      // prevents an old, stale Web Audio callback matching a fresh trial.
      ensure(!session.observations.some(o => o.toneId === toneId)
        && !session.invalidatedToneIds.includes(toneId),
        'Tone ID has already been used or invalidated');
      ensure(Number.isFinite(frequencyHz) && frequencyHz > 0, 'Invalid frequency');
      ensure(Number.isFinite(digitalLevelDbfs), 'Invalid digital level');
      ensure(['left', 'right', 'joint'].includes(channel), 'Invalid channel');
      ensure(digitalLevelDbfs >= session.authorizedDigitalRangeDbfs.minDbfs && digitalLevelDbfs <= session.authorizedDigitalRangeDbfs.maxDbfs, 'Digital level exceeds authorized limits');
      return { ...session, status: 'playing', currentTone: { toneId, frequencyHz, digitalLevelDbfs, channel, ...(catchTrial ? { catchTrial: true } : {}) } };
    }
    case 'ANSWER': {
      ensure(session.status === 'playing' && session.currentTone, 'No tone is playing');
      ensure(['heard', 'not-heard', 'unsure'].includes(event.response), 'Invalid response');
      return {
        ...session,
        status: 'ready',
        currentTone: null,
        observations: [...session.observations, { ...session.currentTone, response: event.response, provenance: 'user-response' }],
      };
    }
    case 'INVALIDATE_REVIEWED_TONES': {
      // Keep an immutable log of what the user actually answered. A confirmed
      // correction excludes only the trailing active evidence from future
      // estimates; it never deletes or rewrites the original observations.
      ensure(session.status === 'ready' && !session.currentTone
        && !session.routeCheckRequired, 'Review requires a silent ready session');
      ensure(event.confirmed === true, 'Explicit review confirmation required');
      const toneIds = event.toneIds;
      ensure(Array.isArray(toneIds) && toneIds.length >= 1 && toneIds.length <= 20
        && new Set(toneIds).size === toneIds.length
        && toneIds.every(id => typeof id === 'string' && id.length > 0),
        'Invalid reviewed tone IDs');
      const eligible = session.observations.filter(o =>
        !session.invalidatedToneIds.includes(o.toneId));
      const tail=eligible.slice(-toneIds.length);
      ensure(eligible.length >= toneIds.length &&
        tail.every((o,i) => o.toneId === toneIds[i]),
        'Review can only invalidate the most recent verified observations');
      ensure(tail.every(o => o.frequencyHz === tail[0].frequencyHz &&
        o.channel === tail[0].channel),
        'Review must target only one frequency and channel');
      return {
        ...session,
        invalidatedToneIds: [...session.invalidatedToneIds,...toneIds],
      };
    }
    case 'REVISE_VERIFIED_BAND': {
      // A deliberately selected prior band can be re-examined even after
      // later frequencies were answered. Only the selected band's currently
      // valid evidence is retired. The immutable historical observations
      // remain in place and every other band keeps its measurements.
      ensure(['ready','completed'].includes(session.status)
        && !session.currentTone && !session.routeCheckRequired,
        'Frequency correction requires a stopped, verified audio route');
      ensure(event.confirmed === true,
        'Explicit frequency correction confirmation required');
      const ids=event.toneIds;
      ensure(Array.isArray(ids)&&ids.length>=1&&ids.length<=20&&
        new Set(ids).size===ids.length&&
        ids.every(id=>typeof id==='string'&&id.length>0),
        'Invalid chosen frequency observations');
      const retired=new Set(session.invalidatedToneIds);
      const effective=session.observations.filter(o=>!retired.has(o.toneId));
      const chosen=effective.filter(o=>ids.includes(o.toneId));
      ensure(chosen.length===ids.length,
        'Correction can only retire existing, non-retired tone responses');
      const [first]=chosen;
      ensure(chosen.every(o=>o.frequencyHz===first.frequencyHz
        &&o.channel===first.channel),
        'Correction may target exactly one frequency and channel');
      const fullBand=effective.filter(o=>o.frequencyHz===first.frequencyHz
        &&o.channel===first.channel);
      ensure(fullBand.length===chosen.length,
        'Correction must retire all active observations of one band');
      // Any subsequent sound needs a fresh, explicit output/volume check:
      // the completed result may have remained open through a route change.
      return {
        ...session,status:'paused',currentTone:null,
        routeCheckRequired:true,interruption:'frequency-review',
        invalidatedToneIds:[...session.invalidatedToneIds,...ids],
      };
    }
    case 'REOPEN_FOR_REFINEMENT': {
      // "Improve this result": chosen frequencies get MORE answers. Their
      // current evidence is kept, except the listed tones (frequencies that
      // were not heard at all, usually a connection problem), which are
      // retired but stay in the immutable log. A route/volume check is
      // required before any new sound.
      ensure(['ready','completed'].includes(session.status)
        && !session.currentTone && !session.routeCheckRequired,
        'Refinement requires a stopped, verified audio route');
      ensure(event.confirmed === true, 'Explicit refinement confirmation required');
      const ids=event.toneIds??[];
      ensure(Array.isArray(ids)&&ids.length<=200&&new Set(ids).size===ids.length&&
        ids.every(id=>typeof id==='string'&&id.length>0),'Invalid refinement observations');
      const retired=new Set(session.invalidatedToneIds);
      const effective=new Set(session.observations.filter(o=>!retired.has(o.toneId)).map(o=>o.toneId));
      ensure(ids.every(id=>effective.has(id)),'Refinement can only retire existing, non-retired responses');
      return {
        ...session,status:'paused',currentTone:null,
        routeCheckRequired:true,interruption:'refinement',
        invalidatedToneIds:[...session.invalidatedToneIds,...ids],
      };
    }
    case 'INTERRUPT':
    case 'ROUTE_CHANGED': {
      ensure(['playing', 'ready', 'paused'].includes(session.status), 'Cannot interrupt a completed session');
      const invalidated = session.currentTone
        ? [...new Set([...session.invalidatedToneIds, session.currentTone.toneId])]
        : session.invalidatedToneIds;
      return {
        ...session,
        status: 'paused',
        currentTone: null,
        invalidatedToneIds: invalidated,
        routeId: event.type === 'ROUTE_CHANGED' ? (event.routeId ?? null) : session.routeId,
        routeCheckRequired: session.routeCheckRequired || event.type === 'ROUTE_CHANGED' || event.routeMayHaveChanged === true,
        interruption: event.type,
      };
    }
    case 'CONFIRM_ROUTE': {
      ensure(session.status === 'paused' && session.routeCheckRequired, 'Route confirmation not required');
      ensure(event.confirmed === true, 'Explicit route confirmation required');
      return { ...session, routeCheckRequired: false };
    }
    case 'RESUME': {
      ensure(session.status === 'paused', 'Session is not paused');
      ensure(session.routeCheckRequired === false, 'Route check required before resume');
      ensure(event.userInitiated === true, 'Explicit user action required to resume');
      return { ...session, status: 'ready', interruption: null };
    }
    case 'FINISH': {
      ensure(session.status === 'ready', 'Finish only from ready state');
      return { ...session, status: 'completed' };
    }
    default:
      throw new Error('Unsupported event: ' + event.type);
  }
}
