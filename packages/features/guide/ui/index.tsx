import { useLayoutEffect } from 'react';
import { useEngine, useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import type { Selection, UiModule } from '@pcbk/ui';
import { createStore, useStore } from 'zustand';
import { guideProgress } from '../contract';
import type { LessonTarget } from '../contract';
import { GuidePanel } from './GuidePanel';
import { GuideProgress } from './GuideProgress';
import { GuideTargetLayer } from './GuideTargetLayer';
import { guideEt as text } from './i18n/et';
import {
  createLessons,
  findTargetPad,
  groundUids,
  isPracticeBoard,
  latestPairReading,
  lessonIds,
  lessonTargets,
  projectTarget,
} from './lessons';
import type { GuideOpeners } from './lessons';
import { readGuideTools, readMeterHelp, saveGuideTools, saveMeterHelp } from './preferences';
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
  const lessons = createLessons(openers);
  const pinStep = lessons.findIndex((lesson) => lesson.id === lessonIds.pins);
  const groundStep = lessons.findIndex((lesson) => lesson.id === lessonIds.ground);
  const sessionDefaults = {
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
    unexpectedId: null as string | null,
    manualHint: false,
  };
  const state = createStore(() => ({
    ...sessionDefaults,
    savedTools: readGuideTools(),
    meterHelp: readMeterHelp(),
  }));

  function focusLesson() {
    useViewStore.getState().setNavigatorOpen(true);
    state.setState(({ focusRequest }) => ({ focusRequest: focusRequest + 1 }));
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
    const targets = lessonTargets(snapshot, selection, current.groundPin);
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
      const missedGround = step === groundStep && step < current.step && !current.groundPin;
      if (step < current.step && !missedGround) return item;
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
      progress: { ...progress, done, lessons: visibleLessons },
    };
  }

  function nextLesson(snapshot: Snapshot) {
    const current = state.getState();
    const step = current.step + 1;
    const selection = useSessionStore.getState().selection;
    const targets = lessonTargets(snapshot, selection, current.groundPin);
    let groundPin = current.groundPin;
    if (current.step === groundStep) {
      const ground = targets.get(lessonIds.ground);
      const { waitingForPick, needsConfirmation } = pinStatus(current, ground, selection);
      if (
        ground?.kind === 'pin' &&
        !waitingForPick &&
        !needsConfirmation &&
        !snapshot.doc.guide.skipped.includes(lessonIds.ground) &&
        lessons[groundStep]?.evidence(snapshot, ground, current).status === 'done'
      )
        groundPin = ground.pin;
    }

    const target = targets.get(lessons[step]?.id ?? '');
    const existingPin =
      step === pinStep && target?.kind === 'pin' && findTargetPad(snapshot, target);
    state.setState({
      step,
      groundPin,
      hintStep: 0,
      reflected: false,
      choosingPin: false,
      entryPinUid: existingPin ? target.pin.uid : null,
      entryGroundUids: step === groundStep ? groundUids(snapshot) : sessionDefaults.entryGroundUids,
      confirmed: false,
      unexpectedId: null,
      manualHint: false,
    });
  }

  function Panel() {
    const engine = useEngine();
    const current = useStore(state);
    const { progress, confirmationLabel, target, snapshot } = useProgress();
    const lesson = lessons[current.step];
    const reading =
      lesson?.id === lessonIds.continuity ? latestPairReading(snapshot, target) : undefined;
    const unexpected =
      isPracticeBoard(snapshot) && reading?.beep === false ? reading.id : undefined;
    useLayoutEffect(() => {
      if (unexpected && unexpected !== state.getState().unexpectedId)
        state.setState({ unexpectedId: unexpected, hintStep: 1, manualHint: false });
    }, [unexpected]);
    return (
      <GuidePanel
        key={current.step}
        lesson={lesson}
        target={target}
        readingBeep={reading?.beep}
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
    return <GuideProgress done={progress.done} total={lessons.length} onOpen={focusLesson} />;
  }

  return {
    id: 'guide',
    title: text.title,
    contextPinned: [
      {
        id: 'guide.lesson',
        placement: 'aboveTabs',
        order: -10,
        useVisible: () => useStore(state, (s) => s.focusRequest > 0),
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
          const lesson = lessons[current.step];
          if (
            !lesson ||
            (current.step !== pinStep &&
              current.step !== groundStep &&
              lesson.id !== lessonIds.continuity)
          )
            return null;
          if (lesson.id === lessonIds.continuity && current.hintStep < 2) return null;
          const target = lessonTargets(snapshot, selection, current.groundPin).get(lesson.id);
          if (!target) return null;
          const { waitingForPick, needsConfirmation } = pinStatus(current, target, selection);
          if (current.hintStep < 2 && waitingForPick) return null;
          const mark =
            current.hintStep === 2
              ? 'area'
              : needsConfirmation && current.hintStep < 2
                ? 'confirm'
                : 'target';
          return <GuideTargetLayer snapshot={snapshot} target={target} zoom={zoom} mark={mark} />;
        },
      },
    ],
    onSessionReset: () => state.setState(sessionDefaults),
  };
}
