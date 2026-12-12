import { useEffect, useLayoutEffect } from 'react';
import { useEngine, useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import type { UiModule } from '@pcbk/ui';
import { createStore, useStore } from 'zustand';
import { guideProgress } from '../contract';
import type { LessonTarget } from '../contract';
import { GuidePanel } from './GuidePanel';
import { GuideProgress } from './GuideProgress';
import { GuideTargetLayer } from './GuideTargetLayer';
import { guideEt as text } from './i18n/et';
import {
  createLessons,
  hasRole,
  keyPointReading,
  groundUids,
  latestPairReading,
  lessonIds,
  lessonTargets,
  pairConnection,
  projectTarget,
  shortCheckReading,
  trailStatus,
} from './lessons';
import type { GuideOpeners, InspectionAnswer } from './lessons';
import { hasPin, practiceHintPin } from './power-path-targets';
import { readGuideTools, readMeterHelp, saveGuideTools, saveMeterHelp } from './preferences';
import { isPracticeBoard, practicePhotoId } from './practice';
import './guide-panel.css';

export function createGuideUi(openers: GuideOpeners): UiModule {
  const lessons = createLessons(openers, practiceFor, () => state.getState().inspectionAnswer);
  const placeStep = lessons.findIndex((lesson) => lesson.id === lessonIds.place);
  const shortStep = lessons.findIndex((lesson) => lesson.id === lessonIds.continuity);
  const groundStep = lessons.findIndex((lesson) => lesson.id === lessonIds.ground);
  const sessionDefaults = {
    visible: false,
    prepared: false,
    inspectionAnswer: null as InspectionAnswer | null,
    step: 0,
    focusRequest: 0,
    expanded: true,
    hintStep: 0,
    reflected: false,
    entryGroundUids: new Set<string>() as ReadonlySet<string>,
    confirmed: false,
    powerConnectorId: null as string | null,
    unexpectedId: null as string | null,
    manualHint: false,
    digestSession: null as string | null,
    photoDigests: new Map<string, string | null>() as ReadonlyMap<string, string | null>,
  };
  const state = createStore(() => ({
    ...sessionDefaults,
    savedTools: readGuideTools(),
    meterHelp: readMeterHelp(),
  }));
  let digestRequests = new Set<string>();

  function practiceFor(snapshot: Snapshot) {
    const { digestSession, photoDigests } = state.getState();
    return snapshot.sessionId === digestSession && isPracticeBoard(snapshot, photoDigests);
  }

  function requestDigest(sessionId: string, photoId: string) {
    if (!openers.photoDigest || useSessionStore.getState().sessionId !== sessionId) return;
    if (state.getState().digestSession !== sessionId) {
      digestRequests = new Set<string>();
      state.setState({ digestSession: sessionId, photoDigests: new Map() });
    }
    if (digestRequests.has(photoId)) return;
    const requests = digestRequests;
    requests.add(photoId);
    const save = (digest: string | null) => {
      if (requests !== digestRequests || useSessionStore.getState().sessionId !== sessionId) return;
      state.setState(({ photoDigests }) => ({
        photoDigests: new Map(photoDigests).set(photoId, digest),
      }));
    };
    void openers.photoDigest(photoId).then(save, () => save(null));
  }

  function focusLesson() {
    useViewStore.getState().setNavigatorOpen(true);
    state.setState(({ focusRequest }) => ({ visible: true, focusRequest: focusRequest + 1 }));
  }

  function toggleLesson() {
    if (state.getState().visible && useViewStore.getState().navigatorOpen) {
      state.setState({ visible: false });
    } else {
      focusLesson();
    }
  }

  function targetsFor(snapshot: Snapshot, powerConnectorId: string | null, practice: boolean) {
    return lessonTargets(
      snapshot,
      useSessionStore.getState().selection,
      powerConnectorId,
      practice,
    );
  }

  function readPath(snapshot: Snapshot, current: typeof sessionDefaults) {
    const practice = practiceFor(snapshot);
    const targets = targetsFor(snapshot, current.powerConnectorId, practice);
    const primary = targets.get(lessonIds.continuity);
    const check =
      current.step >= shortStep && primary?.kind === 'pair'
        ? shortCheckReading(snapshot, primary, practice)
        : undefined;
    const pair = check?.pair ?? primary;
    const short = check?.reading;
    const stopped = short?.beep === true;
    return {
      practice,
      targets:
        pair && pair !== primary ? new Map(targets).set(lessonIds.continuity, pair) : targets,
      pair,
      short,
      stopped,
      step: stopped ? shortStep : current.step,
    };
  }

  function useProgress() {
    const snapshot = useSnapshot((value) => value);
    const current = useStore(state);
    const photoId = practicePhotoId(snapshot);
    useEffect(() => {
      if (photoId !== undefined) requestDigest(snapshot.sessionId, photoId);
    }, [snapshot.sessionId, photoId, current.digestSession]);
    const { practice, targets, pair, short, stopped, step } = readPath(snapshot, current);
    const progress = guideProgress(snapshot, lessons, targets, current);
    const activeId = lessons[step]?.id;
    const target = targets.get(activeId ?? '') ?? projectTarget;
    const placed = targets.get(lessonIds.place);
    const placedId = placed?.kind === 'component' ? placed.id : null;
    useEffect(() => {
      if (current.step < placeStep || practice || current.powerConnectorId === placedId) return;
      if (useSessionStore.getState().sessionId !== snapshot.sessionId) return;
      state.setState({ powerConnectorId: placedId });
    }, [current.step, current.powerConnectorId, placedId, practice, snapshot.sessionId]);

    const ground = targets.get(lessonIds.ground);
    const needsConfirmation =
      current.step === groundStep &&
      ground?.kind === 'pin' &&
      current.entryGroundUids.has(ground.pin.uid) &&
      !current.confirmed;
    let confirmationLabel: string | null = null;
    let done = progress.done;
    const visibleLessons = progress.lessons.map((item) => {
      if (item.id !== lessonIds.ground || item.evidence.status !== 'done') return item;
      if (current.step > groundStep || (current.step === groundStep && !needsConfirmation))
        return item;
      if (step === groundStep && needsConfirmation) confirmationLabel = item.evidence.evidence;
      done--;
      return { ...item, evidence: { status: 'pending' as const, missing: text.missingGround } };
    });
    return {
      confirmationLabel,
      target,
      snapshot,
      practice,
      short,
      stopped,
      step,
      hasPowerPair: pair?.kind === 'pair',
      progress: { ...progress, done, lessons: visibleLessons },
    };
  }

  function moveToStep(snapshot: Snapshot, step: number) {
    state.setState({
      step,
      hintStep: 0,
      reflected: false,
      entryGroundUids: step === groundStep ? groundUids(snapshot) : sessionDefaults.entryGroundUids,
      confirmed: false,
      unexpectedId: null,
      manualHint: false,
    });
  }

  function nextLesson(snapshot: Snapshot) {
    const path = readPath(snapshot, state.getState());
    const lesson = lessons[path.step];
    if (path.stopped || !lesson) return;
    if (
      lesson.id === lessonIds.place &&
      path.pair?.kind !== 'pair' &&
      !snapshot.doc.guide.skipped.includes(lessonIds.place)
    )
      return;
    moveToStep(snapshot, path.step + 1);
  }

  function hintTarget(
    snapshot: Snapshot,
    lessonId: string,
    target: LessonTarget,
    practice: boolean,
  ) {
    if (!practice || target.kind !== 'pin') return target;
    const at = practiceHintPin(snapshot, lessonId);
    if (!at) return lessonId === lessonIds.ground ? target : projectTarget;
    return lessonId === lessonIds.connect
      ? { kind: 'pair' as const, at, ref: target.pin }
      : { kind: 'pin' as const, pin: at };
  }

  function Panel() {
    const engine = useEngine();
    const current = useStore(state);
    const {
      progress,
      confirmationLabel,
      target,
      snapshot,
      practice,
      short,
      stopped,
      step,
      hasPowerPair,
    } = useProgress();
    useLayoutEffect(() => {
      if (step < current.step) moveToStep(snapshot, step);
    }, [step, current.step, snapshot]);

    const lesson = lessons[step];
    const connecting = lesson?.id === lessonIds.connect;
    const power = lesson?.id === lessonIds.power;
    const keypoints = lesson?.id === lessonIds.keypoints;
    const readingTrail = keypoints
      ? keyPointReading(snapshot, target, practice)
      : connecting || power
        ? trailStatus(snapshot, target, practice)
        : undefined;
    const connected = !!readingTrail && !!pairConnection(snapshot, readingTrail.pair);
    const shortAnswer = !short
      ? undefined
      : short.beep
        ? 'beep'
        : short.note === text.continuity.shortNote
          ? 'pulse'
          : 'silent';
    const practiceCathode = practice && connecting && practiceHintPin(snapshot, lessonIds.connect);
    const missedExpectedBeep =
      practiceCathode && target.kind === 'pin'
        ? latestPairReading(snapshot, { kind: 'pair', at: practiceCathode, ref: target.pin })
        : undefined;
    const unexpected =
      missedExpectedBeep?.beep === false
        ? missedExpectedBeep.id
        : connected && readingTrail?.reading.beep === false && !keypoints
          ? readingTrail.reading.id
          : undefined;
    useLayoutEffect(() => {
      const previous = state.getState().unexpectedId;
      if (unexpected && unexpected !== previous)
        state.setState({ unexpectedId: unexpected, hintStep: 1, manualHint: false });
      else if (!unexpected && previous) state.setState({ unexpectedId: null });
    }, [unexpected]);

    function recordShortCheck(answer: keyof typeof text.continuity.answers) {
      const fresh = engine.snapshot();
      const session = state.getState();
      if (
        fresh.sessionId !== snapshot.sessionId ||
        (!session.prepared && !fresh.doc.guide.skipped.includes(lessonIds.prepare))
      )
        return { opened: false as const, reason: text.safety };
      const { pair, step } = readPath(fresh, session);
      if (
        step !== shortStep ||
        pair?.kind !== 'pair' ||
        target.kind !== 'pair' ||
        pair.at.uid !== target.at.uid ||
        pair.ref.uid !== target.ref.uid ||
        !hasPin(fresh, pair.at) ||
        !hasPin(fresh, pair.ref)
      )
        return { opened: false as const, reason: text.missingConnector };
      const response = openers.recordShortCheck?.((name, params) => engine.execute(name, params), {
        at: pair.at,
        ref: pair.ref,
        beep: answer === 'beep',
        ...(answer === 'pulse' && { note: text.continuity.shortNote }),
        power:
          session.prepared && !fresh.doc.guide.skipped.includes(lessonIds.prepare)
            ? 'off'
            : 'unknown',
      });
      return response?.ok
        ? { opened: true as const }
        : {
            opened: false as const,
            reason: response?.error.code === 'read_only' ? text.readOnly : text.shortCheckFailed,
          };
    }

    return (
      <GuidePanel
        key={step}
        lesson={lesson}
        target={target}
        snapshot={snapshot}
        hasPowerPair={hasPowerPair}
        shortStopped={stopped}
        hintTarget={lesson ? hintTarget(snapshot, lesson.id, target, practice) : undefined}
        practice={practice}
        connected={connected}
        readingBeep={readingTrail?.reading.beep}
        readingTarget={readingTrail?.pair}
        shortAnswer={shortAnswer}
        onShortCheck={recordShortCheck}
        unexpected={!!unexpected && !current.manualHint}
        manualHelp={current.manualHint}
        onUncertain={() => state.setState({ hintStep: 1, manualHint: true })}
        progress={progress}
        focusRequest={current.focusRequest}
        expanded={current.expanded}
        onToggle={() => state.setState(({ expanded }) => ({ expanded: !expanded }))}
        hintStep={current.hintStep}
        onHint={() => state.setState(({ hintStep }) => ({ hintStep: Math.min(3, hintStep + 1) }))}
        confirmationLabel={confirmationLabel}
        onConfirm={() => state.setState({ confirmed: true })}
        reflected={current.reflected}
        onReflect={() => state.setState({ reflected: true })}
        savedTools={current.savedTools}
        meterHelp={current.meterHelp}
        openers={openers}
        onSaveTools={(tools) => {
          saveGuideTools(tools);
          state.setState({ savedTools: { tools, saved: true } });
        }}
        onMeterHelp={(enabled) => {
          saveMeterHelp(enabled);
          state.setState({ meterHelp: enabled });
        }}
        inspectionAnswer={current.inspectionAnswer}
        onInspectionAnswer={(inspectionAnswer) => state.setState({ inspectionAnswer })}
        onPrepared={() => state.setState({ prepared: true })}
        onNext={() => nextLesson(engine.snapshot())}
      />
    );
  }

  function Progress() {
    const { progress } = useProgress();
    const visible = useStore(state, (s) => s.visible);
    const navigatorOpen = useViewStore((s) => s.navigatorOpen);
    return (
      <GuideProgress
        done={progress.done}
        total={lessons.length}
        visible={visible && navigatorOpen}
        onToggle={toggleLesson}
      />
    );
  }

  return {
    id: 'guide',
    title: text.title,
    contextPinned: [
      {
        id: 'guide.lesson',
        placement: 'aboveTabs',
        order: -10,
        useVisible: () => useStore(state, (s) => s.visible),
        render: () => <Panel />,
      },
    ],
    topBar: [{ id: 'guide.progress', render: () => <Progress /> }],
    paletteActions: [
      { id: 'guide.currentLesson', label: () => text.returnToLesson, run: focusLesson },
    ],
    canvasLayers: [
      {
        id: 'guide.target',
        z: 91,
        render: function Target({ snapshot, zoom }) {
          const current = useStore(state);
          if (!current.visible) return null;
          const { step, practice, targets } = readPath(snapshot, current);
          const lesson = lessons[step];
          if (!lesson || (step !== groundStep && current.hintStep < 2)) return null;
          const target = targets.get(lesson.id);
          if (!target || (target.kind !== 'pin' && target.kind !== 'pair')) return null;
          const needsConfirmation =
            step === groundStep &&
            target.kind === 'pin' &&
            current.entryGroundUids.has(target.pin.uid) &&
            !current.confirmed &&
            hasRole(snapshot, target.pin, 'ground');
          const mark =
            current.hintStep === 2
              ? 'area'
              : needsConfirmation && current.hintStep < 2
                ? 'confirm'
                : 'target';
          return (
            <GuideTargetLayer
              snapshot={snapshot}
              target={hintTarget(snapshot, lesson.id, target, practice)}
              zoom={zoom}
              mark={mark}
            />
          );
        },
      },
    ],
    onSessionReset: () => {
      digestRequests = new Set<string>();
      state.setState(sessionDefaults);
    },
  };
}
