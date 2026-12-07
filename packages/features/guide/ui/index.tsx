import { useEngine, useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import type { Selection, UiModule } from '@pcbk/ui';
import { createStore, useStore } from 'zustand';
import { guideProgress } from '../contract';
import type { LessonTarget } from '../contract';
import { GuidePanel } from './GuidePanel';
import { GuideProgress } from './GuideProgress';
import { GuideTargetLayer } from './GuideTargetLayer';
import { guideEt as text } from './i18n/et';
import { createLessons, findTargetPad, lessonIds, lessonTargets } from './lessons';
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
  const sessionDefaults = {
    prepared: false,
    step: 0,
    focusRequest: 0,
    expanded: true,
    hintStep: 0,
    reflected: false,
    entryPinUid: null as string | null,
    confirmed: false,
    choosingPin: false,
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
      target?.kind === 'pin' && target.pin.uid === current.entryPinUid && !current.confirmed;
    return { waitingForPick, needsConfirmation };
  }

  function useProgress() {
    const snapshot = useSnapshot((value) => value);
    const selection = useSessionStore((value) => value.selection);
    const current = useStore(state);
    const targets = lessonTargets(snapshot, selection);
    const progress = guideProgress(snapshot, lessons, targets, current);
    const target = targets.get(lessonIds.pins);
    const { waitingForPick, needsConfirmation } = pinStatus(current, target, selection);
    const pinLesson = progress.lessons.find((item) => item.id === lessonIds.pins);
    let confirmationLabel: string | null = null;
    if (
      pinLesson?.evidence.status === 'done' &&
      (current.step < pinStep || waitingForPick || needsConfirmation)
    ) {
      if (current.step === pinStep && needsConfirmation && !waitingForPick)
        confirmationLabel = pinLesson.evidence.evidence;
      return {
        confirmationLabel,
        progress: {
          ...progress,
          done: progress.done - 1,
          lessons: progress.lessons.map((item) =>
            item === pinLesson
              ? {
                  ...item,
                  evidence: { status: 'pending' as const, missing: text.missingPin },
                }
              : item,
          ),
        },
      };
    }
    return { confirmationLabel, progress };
  }

  function nextLesson(snapshot: Snapshot) {
    const step = state.getState().step + 1;
    const target =
      step === pinStep
        ? lessonTargets(snapshot, useSessionStore.getState().selection).get(lessonIds.pins)
        : undefined;
    state.setState({
      step,
      hintStep: 0,
      reflected: false,
      choosingPin: false,
      ...(step === pinStep && {
        entryPinUid:
          target?.kind === 'pin' && findTargetPad(snapshot, target) ? target.pin.uid : null,
        confirmed: false,
      }),
    });
  }

  function Panel() {
    const engine = useEngine();
    const current = useStore(state);
    const { progress, confirmationLabel } = useProgress();
    return (
      <GuidePanel
        key={current.step}
        lesson={lessons[current.step]}
        progress={progress}
        focusRequest={current.focusRequest}
        expanded={current.expanded}
        onToggle={() => state.setState(({ expanded }) => ({ expanded: !expanded }))}
        hintStep={current.hintStep}
        onHint={() => state.setState(({ hintStep }) => ({ hintStep: Math.min(3, hintStep + 1) }))}
        confirmationLabel={confirmationLabel}
        onConfirm={() => state.setState({ confirmed: true, choosingPin: false })}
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
          if (current.step !== pinStep) return null;
          const target = lessonTargets(snapshot, selection).get(lessonIds.pins);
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
