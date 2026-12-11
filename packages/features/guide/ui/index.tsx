import { useEffect, useLayoutEffect } from 'react';
import { useEngine, useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { safetyRows } from '@pcbk/domain/rules';
import type { SafetyTarget } from '@pcbk/domain/rules';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import type { Selection, UiModule } from '@pcbk/ui';
import { createStore, useStore } from 'zustand';
import { guideProgress } from '../contract';
import type { LessonTarget } from '../contract';
import { GuidePanel } from './GuidePanel';
import { GuideProgress } from './GuideProgress';
import { GuideTargetLayer } from './GuideTargetLayer';
import { SafetyEvidence, safetyHintRow } from './SafetyEvidence';
import { guideEt as text } from './i18n/et';
import {
  createLessons,
  findTargetPad,
  groundUids,
  latestPairReading,
  lessonIds,
  lessonTargets,
  pairConnection,
  projectTarget,
  traceHintTarget,
} from './lessons';
import type { GuideOpeners } from './lessons';
import { readGuideTools, readMeterHelp, saveGuideTools, saveMeterHelp } from './preferences';
import { isPracticeBoard, practicePhotoId } from './practice';
import './guide-panel.css';

function isSelectedPin(target: LessonTarget | undefined, selection: Selection) {
  return (
    target?.kind === 'pin' &&
    selection.items.some(
      (item) =>
        item.kind === 'pin' && item.componentId === target.pin.c && item.id === target.pin.p,
    )
  );
}

export function createGuideUi(openers: GuideOpeners): UiModule {
  const lessons = createLessons(openers, practiceFor, () => state.getState().safetyTargets);
  const pinStep = lessons.findIndex((lesson) => lesson.id === lessonIds.pins);
  const groundStep = lessons.findIndex((lesson) => lesson.id === lessonIds.ground);
  const sessionDefaults = {
    visible: false,
    prepared: false,
    step: 0,
    focusRequest: 0,
    expanded: true,
    hintStep: 0,
    reflected: false,
    entryPinUid: null as string | null,
    entryGroundUids: new Set<string>() as ReadonlySet<string>,
    confirmed: false,
    choosingPin: false,
    groundPin: null as MeasuredPin | null,
    powerConnectorId: null as string | null,
    powerPlusPin: null as MeasuredPin | null,
    unexpectedId: null as string | null,
    manualHint: false,
    digestSession: null as string | null,
    photoDigests: new Map<string, string | null>() as ReadonlyMap<string, string | null>,
    safetyTargets: [] as readonly SafetyTarget[],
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

  function pinStatus(
    current: typeof sessionDefaults,
    target: LessonTarget | undefined,
    selection: Selection,
  ) {
    const waitingForPick = current.choosingPin && !isSelectedPin(target, selection);
    const needsConfirmation =
      target?.kind === 'pin' &&
      (target.pin.uid === current.entryPinUid || current.entryGroundUids.has(target.pin.uid)) &&
      !current.confirmed;
    return { waitingForPick, needsConfirmation };
  }

  function useProgress() {
    const snapshot = useSnapshot((value) => value);
    const selection = useSessionStore((value) => value.selection);
    const current = useStore(state);
    const photoId = practicePhotoId(snapshot);
    useEffect(() => {
      if (photoId !== undefined) requestDigest(snapshot.sessionId, photoId);
    }, [snapshot.sessionId, photoId, current.digestSession]);
    const practice = practiceFor(snapshot);
    const targets = lessonTargets(snapshot, selection, current.groundPin, practice, current);
    const progress = guideProgress(snapshot, lessons, targets, current);
    const activeId = lessons[current.step]?.id;
    const target = targets.get(activeId ?? '') ?? projectTarget;
    let confirmationLabel: string | null = null;
    let done = progress.done;
    const visibleLessons = progress.lessons.map((item) => {
      if (item.evidence.status !== 'done') return item;
      const step =
        item.id === lessonIds.pins ? pinStep : item.id === lessonIds.ground ? groundStep : -1;
      if (step === -1) return item;
      const active = step === current.step;
      const { waitingForPick, needsConfirmation } = pinStatus(current, target, selection);
      const unconfirmed = active && (waitingForPick || needsConfirmation);
      const remembered = step === groundStep ? current.groundPin : current.powerPlusPin;
      if (step < current.step && remembered) return item;
      if (active && !unconfirmed) return item;
      if (active && needsConfirmation && !waitingForPick)
        confirmationLabel = item.evidence.evidence;
      done--;
      return { ...item, evidence: { status: 'pending' as const, missing: text.missingPin } };
    });
    return {
      confirmationLabel,
      target,
      snapshot,
      practice,
      progress: { ...progress, done, lessons: visibleLessons },
    };
  }

  function nextLesson(snapshot: Snapshot) {
    const current = state.getState();
    const step = current.step + 1;
    const selection = useSessionStore.getState().selection;
    const practice = practiceFor(snapshot);
    const targets = lessonTargets(snapshot, selection, current.groundPin, practice, current);
    const lesson = lessons[current.step];
    const target = targets.get(lesson?.id ?? '');
    const completed =
      lesson &&
      target &&
      !snapshot.doc.guide.skipped.includes(lesson.id) &&
      lesson.evidence(snapshot, target, current).status === 'done';
    const { waitingForPick, needsConfirmation } = pinStatus(current, target, selection);
    const pickedPin =
      completed && target?.kind === 'pin' && !waitingForPick && !needsConfirmation
        ? target.pin
        : null;
    const powerConnectorId =
      completed && lesson?.id === lessonIds.place && target?.kind === 'component'
        ? target.id
        : current.powerConnectorId;
    const powerPlusPin =
      current.step === pinStep && pickedPin && pickedPin.c === powerConnectorId
        ? pickedPin
        : current.powerPlusPin;
    const nextPin =
      step === pinStep
        ? lessonTargets(snapshot, selection, current.groundPin, practice, { powerConnectorId }).get(
            lessonIds.pins,
          )
        : undefined;
    const existingPin = nextPin?.kind === 'pin' && findTargetPad(snapshot, nextPin);
    state.setState({
      step,
      groundPin: current.step === groundStep && pickedPin ? pickedPin : current.groundPin,
      powerConnectorId,
      powerPlusPin,
      hintStep: 0,
      reflected: false,
      choosingPin: false,
      entryPinUid: existingPin ? nextPin.pin.uid : null,
      entryGroundUids: step === groundStep ? groundUids(snapshot) : sessionDefaults.entryGroundUids,
      confirmed: false,
      unexpectedId: null,
      manualHint: false,
    });
  }

  function Panel() {
    const engine = useEngine();
    const current = useStore(state);
    const { progress, confirmationLabel, target, snapshot, practice } = useProgress();
    const lesson = lessons[current.step];
    const connecting = lesson?.id === lessonIds.connect;
    const reading =
      connecting || lesson?.id === lessonIds.continuity
        ? latestPairReading(snapshot, target)
        : undefined;
    const connected = connecting && !!pairConnection(snapshot, target);
    const unexpected = connected && reading?.beep === false ? reading.id : undefined;
    useLayoutEffect(() => {
      const previous = state.getState().unexpectedId;
      if (unexpected && unexpected !== previous)
        state.setState({ unexpectedId: unexpected, hintStep: 1, manualHint: false });
      else if (connecting && !unexpected && previous) state.setState({ unexpectedId: null });
    }, [connecting, unexpected]);
    if (lesson?.id === lessonIds.safety) {
      return (
        <SafetyEvidence
          key={snapshot.sessionId}
          snapshot={snapshot}
          targets={current.safetyTargets}
          onTargetsChange={(safetyTargets) => state.setState({ safetyTargets })}
          openMeasurement={openers.openSafetyMeasurement}
          formatReading={openers.formatSafetyReading}
          expanded={current.expanded}
          onToggle={() => state.setState(({ expanded }) => ({ expanded: !expanded }))}
          focusRequest={current.focusRequest}
          hintStep={current.hintStep}
          onHint={() => state.setState(({ hintStep }) => ({ hintStep: Math.min(3, hintStep + 1) }))}
          reflected={current.reflected}
          onReflect={() => state.setState({ reflected: true })}
        />
      );
    }
    return (
      <GuidePanel
        key={current.step}
        lesson={lesson}
        target={target}
        practice={practice}
        connected={connected}
        readingBeep={reading?.beep}
        unexpected={!!unexpected && (connecting || !current.manualHint)}
        manualHelp={current.manualHint}
        onUncertain={() => state.setState({ hintStep: 1, manualHint: true })}
        progress={progress}
        focusRequest={current.focusRequest}
        expanded={current.expanded}
        onToggle={() => state.setState(({ expanded }) => ({ expanded: !expanded }))}
        hintStep={current.hintStep}
        onHint={() => state.setState(({ hintStep }) => ({ hintStep: Math.min(3, hintStep + 1) }))}
        confirmationLabel={confirmationLabel}
        onConfirm={() =>
          state.setState({
            confirmed: true,
            choosingPin: false,
            ...(lesson?.id === lessonIds.ground &&
              target.kind === 'pin' && { groundPin: target.pin }),
          })
        }
        onChooseOther={() => {
          state.setState({ choosingPin: true, hintStep: 0 });
          const session = useSessionStore.getState();
          session.setSelection({ items: [] });
          session.setToolId('select');
        }}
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
          const selection = useSessionStore((s) => s.selection);
          if (!current.visible) return null;
          const lesson = lessons[current.step];
          if (lesson?.id === lessonIds.safety) {
            if (current.hintStep < 3) return null;
            const row = safetyHintRow(safetyRows(snapshot, current.safetyTargets));
            const target =
              row?.at && row.ref
                ? { kind: 'pair' as const, at: row.at, ref: row.ref }
                : row?.at && { kind: 'pin' as const, pin: row.at };
            return target ? (
              <GuideTargetLayer snapshot={snapshot} target={target} zoom={zoom} />
            ) : null;
          }
          if (
            !lesson ||
            (current.step !== pinStep &&
              current.step !== groundStep &&
              lesson.id !== lessonIds.continuity &&
              lesson.id !== lessonIds.connect &&
              lesson.id !== lessonIds.trace)
          )
            return null;
          if (current.step > groundStep && current.hintStep < 2) return null;
          const target = lessonTargets(
            snapshot,
            selection,
            current.groundPin,
            practiceFor(snapshot),
            current,
          ).get(lesson.id);
          if (!target || (lesson.id === lessonIds.continuity && target.kind !== 'pair'))
            return null;
          const { waitingForPick, needsConfirmation } = pinStatus(current, target, selection);
          if (current.hintStep < 2 && waitingForPick) return null;
          const mark =
            current.hintStep === 2
              ? 'area'
              : needsConfirmation && current.hintStep < 2
                ? 'confirm'
                : 'target';
          const markedTarget =
            lesson.id === lessonIds.trace && mark === 'target'
              ? traceHintTarget(snapshot, target)
              : target;
          return (
            <GuideTargetLayer snapshot={snapshot} target={markedTarget} zoom={zoom} mark={mark} />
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
