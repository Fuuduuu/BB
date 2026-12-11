import { useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useEngine } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import { Button } from '@pcbk/ui';
import type { GuideProgress, LessonOpenResult, LessonSpec, LessonTarget } from '../contract';
import { guideEt as text } from './i18n/et';
import {
  lessonIds,
  measurementHow,
  pinLabel,
  projectTarget,
  hasRole,
  type GuideOpeners,
  type InspectionAnswer,
} from './lessons';
import { practiceBoard, practicePhoto } from './practice';
import { guideTools, type GuideTool } from './preferences';

type ToolChoice = { tools: GuideTool[]; saved: boolean };

function ToolSettings({
  savedTools,
  onSave,
}: {
  savedTools: ToolChoice;
  onSave(tools: GuideTool[]): void;
}) {
  const [tools, setTools] = useState(savedTools.tools);
  function save(event: FormEvent) {
    event.preventDefault();
    onSave(tools);
  }
  return (
    <form className="pcbk-guide__settings" onSubmit={save}>
      <fieldset>
        <legend>{text.toolsTitle}</legend>
        {guideTools.map((id) => (
          <label key={id} className="pcbk-guide__choice">
            <input
              type="checkbox"
              checked={tools.includes(id)}
              onChange={(event) => {
                setTools(
                  event.currentTarget.checked
                    ? [...tools, id]
                    : tools.filter((tool) => tool !== id),
                );
              }}
            />
            {text.tools[id]}
          </label>
        ))}
      </fieldset>
      <div className="pcbk-guide__actions">
        <Button type="submit" variant="primary">
          {text.saveTools}
        </Button>
      </div>
    </form>
  );
}

export function GuidePanel({
  lesson,
  target = projectTarget,
  snapshot: currentSnapshot,
  hasPowerPair = false,
  shortStopped = false,
  hintTarget = target,
  practice = false,
  connected = false,
  readingBeep,
  readingTarget,
  shortAnswer,
  onShortCheck,
  unexpected = false,
  manualHelp = false,
  onUncertain,
  progress,
  focusRequest,
  savedTools,
  meterHelp,
  openers,
  expanded,
  onToggle,
  hintStep,
  onHint,
  confirmationLabel,
  onConfirm,
  reflected,
  onReflect,
  onSaveTools,
  onMeterHelp,
  inspectionAnswer,
  onInspectionAnswer,
  onPrepared,
  onNext,
}: {
  lesson: LessonSpec | undefined;
  target?: LessonTarget;
  snapshot?: Snapshot;
  hasPowerPair?: boolean;
  shortStopped?: boolean;
  hintTarget?: LessonTarget;
  practice?: boolean;
  connected?: boolean;
  readingBeep?: boolean;
  readingTarget?: LessonTarget;
  shortAnswer?: keyof typeof text.continuity.answers;
  onShortCheck?(answer: keyof typeof text.continuity.answers): LessonOpenResult;
  unexpected?: boolean;
  manualHelp?: boolean;
  onUncertain?(): void;
  progress: GuideProgress;
  focusRequest: number;
  savedTools: ToolChoice;
  meterHelp: boolean;
  openers: GuideOpeners;
  expanded: boolean;
  onToggle(): void;
  hintStep: number;
  onHint(): void;
  confirmationLabel: string | null;
  onConfirm(): void;
  reflected: boolean;
  onReflect(): void;
  onSaveTools(tools: GuideTool[]): void;
  onMeterHelp(enabled: boolean): void;
  inspectionAnswer?: InspectionAnswer | null;
  onInspectionAnswer?(answer: InspectionAnswer): void;
  onPrepared(): void;
  onNext(): void;
}) {
  const engine = useEngine();
  const card = useRef<HTMLElement>(null);
  const heading = useRef<HTMLButtonElement>(null);
  const nextStep = useRef<HTMLButtonElement>(null);
  const previousCompletion = useRef<{ sessionId: string; lessonId?: string; done: boolean }>();
  const sectionId = useId();
  const [editingTools, setEditingTools] = useState(false);
  const [notice, setNotice] = useState('');
  const [importing, setImporting] = useState(false);
  const [outcomeShown, setOutcomeShown] = useState(false);
  const [fullHow, setFullHow] = useState(false);
  const snapshot = currentSnapshot ?? engine.snapshot();
  const { sessionId } = snapshot;
  const lessonId = lesson?.id;
  const result = progress.lessons.find((item) => item.id === lessonId);
  const done = result?.evidence.status === 'done';
  const inspecting = lessonId === lessonIds.inspect;
  const preparation = lessonId === lessonIds.prepare;
  const photo = lessonId === lessonIds.photo;
  const calibrating = lessonId === lessonIds.calibrate;
  const placing = lesson?.id === lessonIds.place;
  const needsPinNames =
    placing &&
    !hasPowerPair &&
    target.kind === 'component' &&
    snapshot.doc.components.some(({ id, kind }) => id === target.id && kind === 'connector');
  const ground = lessonId === lessonIds.ground;
  const continuity = lessonId === lessonIds.continuity;
  const connect = lessonId === lessonIds.connect;
  const power = lessonId === lessonIds.power;
  const keypoints = lessonId === lessonIds.keypoints;
  const beepLesson = connect || power || keypoints;
  const showToolSettings = !savedTools.saved || editingTools;
  const needsSafety = preparation && !done;
  const setupTool = calibrating ? text.calibrate.action : placing ? text.library : undefined;
  const anchor =
    target.kind === 'pin' ? target.pin : target.kind === 'pair' ? target.ref : undefined;
  const hint =
    hintTarget.kind === 'pin'
      ? hintTarget.pin
      : hintTarget.kind === 'pair'
        ? hintTarget.at
        : undefined;
  const headingComponentId = target.kind === 'pair' ? target.at.c : anchor?.c;
  const connector = snapshot.doc.components.find(({ id }) => id === headingComponentId);
  const missingTarget = (continuity || ground || beepLesson) && !anchor;
  const pending = result?.evidence.status === 'pending' ? result.evidence.missing : undefined;
  const missingPart =
    pending === text.missingKeyPoints ||
    pending === text.missingPracticePart('R1') ||
    pending === text.missingPracticePart('D1');

  function fill(line: string) {
    return line
      .replace('{ref}', () => connector?.ref ?? '')
      .replace('{pin}', () => (anchor ? pinLabel(snapshot, anchor) : ''))
      .replace('{at}', () => (target.kind === 'pair' ? pinLabel(snapshot, target.at) : ''))
      .replace('{hint}', () => (hint ? pinLabel(snapshot, hint) : ''));
  }

  const endSummary = text.finished(
    progress.done,
    progress.lessons.length,
    progress.lessons.filter(({ skipped, evidence }) => skipped && evidence.status !== 'done')
      .length,
  );
  const what = missingTarget ? text.missingConnector : lesson ? fill(lesson.what) : endSummary;
  const practiceAnswer = connect
    ? text.connect.help.practiceAnswer
    : power
      ? text.power.help.practiceAnswer
      : text.keypoints.help.practiceAnswer;
  const help = lesson?.helpSteps;
  const helpAnswer =
    practice && beepLesson && hint
      ? missingPart
        ? pending
        : hint.uid === anchor?.uid
          ? help?.answer
          : practiceAnswer
      : help?.answer;
  const reflection = inspecting && inspectionAnswer !== 'clear' ? undefined : lesson?.reflect;
  const foundLabel = result?.evidence.status === 'done' ? result.evidence.evidence : undefined;
  const how =
    fullHow || practice
      ? 'full'
      : beepLesson
        ? measurementHow(snapshot, target, practice)
        : ground && anchor && hasRole(snapshot, anchor, 'ground')
          ? 'short'
          : 'full';
  const shortHow = connect
    ? text.connect.shortHow
    : power
      ? text.power.shortHow
      : keypoints
        ? text.keypoints.shortHow
        : text.ground.shortHow;
  const howLines = how === 'short' ? [shortHow] : (lesson?.how ?? '').split('\n');
  if (calibrating && practice) howLines[0] = text.calibrate.practice;
  if (needsPinNames) howLines.push(text.place.namePins);

  useLayoutEffect(() => {
    if (focusRequest > 0) heading.current?.focus();
  }, [focusRequest]);

  useLayoutEffect(() => {
    const previous = previousCompletion.current;
    previousCompletion.current = { sessionId, lessonId, done };
    if (
      !lessonId ||
      !done ||
      previous?.lessonId !== lessonId ||
      previous.sessionId !== sessionId ||
      previous.done
    )
      return;

    const panel = card.current;
    if (!panel) return;
    const { activeElement, body } = panel.ownerDocument;
    if (activeElement && activeElement !== body && !panel.contains(activeElement)) return;

    const target = expanded && nextStep.current ? nextStep.current : heading.current;
    target?.focus();
  }, [sessionId, lessonId, done, expanded]);

  function showResult(action: LessonOpenResult) {
    setNotice(action.opened ? '' : action.reason);
  }

  function open(action: LessonSpec['open']) {
    showResult(action(engine.snapshot(), target));
  }

  async function importPractice() {
    if (importing) return;
    setImporting(true);
    setNotice('');
    try {
      const file = await practicePhoto();
      showResult(openers.importPhoto(snapshot, file));
    } catch {
      setNotice(text.practiceFailed);
    } finally {
      setImporting(false);
    }
  }

  function toggleSkipped() {
    if (!lesson || !result) return;
    const response = engine.execute(result.skipped ? 'guide.unskip' : 'guide.skip', {
      id: lesson.id,
    });
    setNotice(
      response.ok ? '' : response.error.code === 'read_only' ? text.readOnly : text.writeFailed,
    );
  }

  return (
    <section ref={card} className="pcbk-guide" aria-label={text.nextLesson} data-lesson={lessonId}>
      <header className="pcbk-guide__header">
        <button
          type="button"
          className="pcbk-guide__toggle"
          ref={heading}
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={sectionId}
          aria-label={`${text.title} · ${what}`}
        >
          <span className="pcbk-guide__name">{text.title}</span>
          <span className="pcbk-guide__summary" title={what}>
            {expanded && !showToolSettings ? (lesson?.title ?? endSummary) : what}
          </span>
          {expanded && lesson && !showToolSettings && (
            <span className="pcbk-guide__status" data-done={done}>
              {done ? text.done : result?.skipped ? text.skipped : text.pending}
            </span>
          )}
          <span className="pcbk-guide__chevron" aria-hidden="true" />
        </button>
      </header>
      <div id={sectionId} className="pcbk-guide__body" hidden={!expanded}>
        {showToolSettings ? (
          <ToolSettings
            savedTools={savedTools}
            onSave={(tools) => {
              onSaveTools(tools);
              setEditingTools(false);
              heading.current?.focus();
            }}
          />
        ) : lesson ? (
          <>
            <h2 className="pcbk-guide__title">{what}</h2>
            {practice && placing && <p>{practiceBoard.story}</p>}
            {practice && placing && <p>{lesson.question.text}</p>}
            <p className="pcbk-guide__why">
              <b>{text.why} · </b>
              <span>{fill(lesson.why)}</span>
            </p>
            {missingPart && <p>{pending}</p>}
            {continuity && shortAnswer && (
              <p role="status">{text.continuity.answers[shortAnswer].result}</p>
            )}
            {shortStopped && target.kind === 'pair' && (
              <>
                <p>
                  {pinLabel(snapshot, target.at)} · {pinLabel(snapshot, target.ref)}
                </p>
                <p role="alert">{text.continuity.stopped}</p>
                <p>{endSummary}</p>
              </>
            )}
            {keypoints && readingBeep === false && <p role="status">{text.keypoints.silent}</p>}
            {(connect || power || keypoints) && readingBeep !== undefined && (
              <p>
                {text.measurementLabel} · {readingBeep ? text.beeped : text.silent}
              </p>
            )}
            {(connect || power) && connected && readingTarget?.kind === 'pair' && (
              <p>
                {text.connectionLabel} · {pinLabel(snapshot, readingTarget.ref)} →{' '}
                {pinLabel(snapshot, readingTarget.at)}
              </p>
            )}
            {(preparation || !done) && !missingTarget && (
              <div className={needsSafety ? 'pcbk-guide__safety' : undefined} data-guide-how={how}>
                {how === 'target' ? (
                  <a
                    className="pcbk-guide__settings-link"
                    href={`#${sectionId}`}
                    onClick={(event) => {
                      event.preventDefault();
                      setFullHow(true);
                    }}
                  >
                    {text.showHow}
                  </a>
                ) : (
                  <ol className="pcbk-guide__how" aria-label={text.how}>
                    {howLines.map((line) => (
                      <li key={line}>{fill(line)}</li>
                    ))}
                  </ol>
                )}
                {preparation && <p>{text.safety}</p>}
              </div>
            )}
            {placing && inspectionAnswer === 'suspect' && <p>{text.place.suspectNote}</p>}
            {result?.skipped && done && <p className="pcbk-guide__skipped">{text.skipped}</p>}
            {placing && done && <p>{text.place.rotate}</p>}
            {practice && placing && (done || outcomeShown) && (
              <p>
                {practiceBoard.answer}. {practiceBoard.next}
              </p>
            )}
            {placing && (
              <details>
                <summary>{text.place.hint}</summary>
                <p>{text.place.example}</p>
              </details>
            )}
            {confirmationLabel && (
              <div className="pcbk-guide__group">
                <p>
                  {text.found}: <b className="pcbk-guide__pin">{confirmationLabel}</b>.{' '}
                  {text.confirmPin}
                </p>
                <div className="pcbk-guide__actions">
                  <Button variant="primary" onClick={onConfirm}>
                    {text.acceptPin}
                  </Button>
                </div>
              </div>
            )}
            {unexpected && (
              <p role="status">{connected ? text.connectUnexpected : text.unexpectedReading}</p>
            )}
            {help && !missingTarget && (!done || hintStep > 0) && (
              <div className="pcbk-guide__group">
                {hintStep > 0 && (
                  <ol className="pcbk-guide__hints">
                    {[help.question, help.place, helpAnswer ?? help.answer]
                      .slice(0, hintStep)
                      .map((value, i) => (
                        <li key={value}>
                          <b>{text.helpLabels[i]} · </b>
                          <span>{fill(value)}</span>
                        </li>
                      ))}
                  </ol>
                )}
                {(!done || manualHelp) && hintStep < 3 && (
                  <Button onClick={onHint}>
                    {[text.showHint, text.showPlace, text.showAnswer][hintStep]}
                  </Button>
                )}
              </div>
            )}
            {done && reflection && (
              <>
                {!inspecting && (
                  <p className="pcbk-guide__discovery">
                    <span aria-hidden="true">✓</span> {text.found}:{' '}
                    <b className="pcbk-guide__pin">{foundLabel}</b>
                  </p>
                )}
                <div className="pcbk-guide__reflect">
                  <p>
                    <b>{text.think} · </b>
                    <span>{reflection.question}</span>
                  </p>
                  {reflected ? (
                    <p>{reflection.answer}</p>
                  ) : (
                    <Button onClick={onReflect}>{text.showAnswer}</Button>
                  )}
                </div>
              </>
            )}
            {(!!lesson.hints?.length || needsPinNames) && (
              <details>
                <summary>{text.more}</summary>
                {calibrating && practice && <p>{text.calibrate.practiceShortEdge}</p>}
                {needsPinNames && <p>{text.place.polarityHelp}</p>}
                {lesson.hints?.map(({ text: hint, open: openHint }) => (
                  <p key={hint}>
                    {hint}{' '}
                    {openHint && <Button onClick={() => open(openHint)}>{text.openTool}</Button>}
                  </p>
                ))}
              </details>
            )}
            <div className="pcbk-guide__actions">
              {inspecting &&
                !done &&
                onInspectionAnswer &&
                (['suspect', 'clear'] as const).map((answer) => (
                  <Button key={answer} onClick={() => onInspectionAnswer(answer)}>
                    {text.inspect.answers[answer]}
                  </Button>
                ))}
              {needsSafety && (
                <Button variant="primary" onClick={onPrepared}>
                  {text.confirm}
                </Button>
              )}
              {photo && !done && (
                <>
                  <Button onClick={() => open(lesson.open)} disabled={importing}>
                    {text.photo.add}
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => void importPractice()}
                    disabled={importing}
                  >
                    {text.practice}
                  </Button>
                </>
              )}
              {!done && setupTool && <Button onClick={() => open(lesson.open)}>{setupTool}</Button>}
              {placing && openers.openComponentRecognition && (
                <Button onClick={() => openers.openComponentRecognition?.(engine.snapshot())}>
                  {text.place.recognize}
                </Button>
              )}
              {practice && placing && !done && !outcomeShown && (
                <Button onClick={() => setOutcomeShown(true)}>{text.showHint}</Button>
              )}
              {continuity &&
                target.kind === 'pair' &&
                onShortCheck &&
                (['beep', 'silent', 'pulse'] as const).map((answer) => (
                  <Button key={answer} onClick={() => showResult(onShortCheck(answer))}>
                    {text.continuity.answers[answer].label}
                  </Button>
                ))}
              {ground && !done && !confirmationLabel && target.kind === 'pin' && (
                <Button onClick={() => open(lesson.open)}>{text.openNetRole}</Button>
              )}
              {power && target.kind === 'pin' && !hasRole(snapshot, target.pin, 'power') && (
                <Button
                  onClick={() =>
                    showResult(
                      openers.openNetRole?.(engine.snapshot(), target.pin)
                        ? { opened: true }
                        : { opened: false, reason: text.otherTarget },
                    )
                  }
                >
                  {text.openNetRole}
                </Button>
              )}
              {beepLesson && target.kind === 'pin' && (
                <Button onClick={() => open(lesson.open)}>{text.openContinuity}</Button>
              )}
              {beepLesson && !done && !missingTarget && (
                <Button onClick={onUncertain}>{text.uncertain}</Button>
              )}
              {!shortStopped && (!done || result?.skipped) && (
                <Button onClick={toggleSkipped}>{result?.skipped ? text.unskip : text.skip}</Button>
              )}
              {!shortStopped && (done || result?.skipped) && (
                <Button ref={nextStep} variant="primary" onClick={onNext}>
                  {text.nextLesson}
                </Button>
              )}
            </div>
          </>
        ) : (
          <p>{endSummary}</p>
        )}
        {savedTools.saved && !editingTools && (
          <footer className="pcbk-guide__footer">
            {(preparation || continuity || beepLesson) && (
              <>
                <label className="pcbk-guide__choice">
                  <input
                    type="checkbox"
                    checked={meterHelp}
                    onChange={(event) => onMeterHelp(event.currentTarget.checked)}
                  />
                  {text.meterHelp}
                </label>
                {meterHelp && (
                  <p>{preparation ? text.prepare.meterModeHelp : text.meterModeHelp}</p>
                )}
              </>
            )}
            <Button
              className="pcbk-guide__settings-link"
              variant="ghost"
              onClick={() => setEditingTools(true)}
            >
              {text.editTools}
            </Button>
          </footer>
        )}
        {notice && <p role="status">{notice}</p>}
      </div>
    </section>
  );
}
