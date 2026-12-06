import { useSnapshot } from '@pcbk/client';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import type { UiModule } from '@pcbk/ui';
import { createStore, useStore } from 'zustand';
import { guideProgress } from '../contract';
import { GuidePanel } from './GuidePanel';
import { GuideProgress } from './GuideProgress';
import { GuideTargetLayer } from './GuideTargetLayer';
import { guideEt as text } from './i18n/et';
import { createLessons, lessonIds, lessonTargets } from './lessons';
import type { GuideOpeners } from './lessons';
import { readGuideTools, readMeterHelp, saveGuideTools, saveMeterHelp } from './preferences';
import './guide-panel.css';

export function createGuideUi(openers: GuideOpeners): UiModule {
  const lessons = createLessons(openers);
  const sessionDefaults = { prepared: false, step: 0, focusRequest: 0 };
  const state = createStore(() => ({
    ...sessionDefaults,
    savedTools: readGuideTools(),
    meterHelp: readMeterHelp(),
  }));

  function focusLesson() {
    useViewStore.getState().openSelected();
    state.setState(({ focusRequest }) => ({ focusRequest: focusRequest + 1 }));
  }

  function useProgress() {
    const snapshot = useSnapshot((value) => value);
    const selection = useSessionStore((value) => value.selection);
    const prepared = useStore(state, (value) => value.prepared);
    return guideProgress(snapshot, lessons, lessonTargets(snapshot, selection), { prepared });
  }

  function Panel() {
    const current = useStore(state);
    const progress = useProgress();
    return (
      <GuidePanel
        key={current.step}
        lesson={lessons[current.step]}
        progress={progress}
        focusRequest={current.focusRequest}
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
        onNext={() => state.setState(({ step }) => ({ step: step + 1 }))}
      />
    );
  }

  function Progress() {
    const progress = useProgress();
    return <GuideProgress done={progress.done} total={lessons.length} onOpen={focusLesson} />;
  }

  return {
    id: 'guide',
    title: text.title,
    contextPinned: [
      {
        id: 'guide.lesson',
        // Keep the lesson above the measurement form opened by a pin selection.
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
          const active = useStore(state, (s) => lessons[s.step]?.id === lessonIds.pins);
          const selection = useSessionStore((s) => s.selection);
          const target = active && lessonTargets(snapshot, selection).get(lessonIds.pins);
          return target ? (
            <GuideTargetLayer snapshot={snapshot} target={target} zoom={zoom} />
          ) : null;
        },
      },
    ],
    onSessionReset: () => state.setState(sessionDefaults),
  };
}
