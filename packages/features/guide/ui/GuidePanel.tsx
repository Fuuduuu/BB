import { useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useEngine } from '@pcbk/client';
import { Button } from '@pcbk/ui';
import type { GuideProgress, LessonOpenResult, LessonSpec, LessonTarget } from '../contract';
import { guideEt as text } from './i18n/et';
import {
  lessonIds,
  measurementHow,
  pinLabel,
  projectTarget,
  traceHow,
  traceStartLabel,
  type GuideOpeners,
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
  practice = false,
  connected = false,
  readingBeep,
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
  onChooseOther,
  reflected,
  onReflect,
  onSaveTools,
  onMeterHelp,
  onPrepared,
  onNext,
}: {
  lesson: LessonSpec | undefined;
  target?: LessonTarget;
  practice?: boolean;
  connected?: boolean;
  readingBeep?: boolean;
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
  onChooseOther(): void;
  reflected: boolean;
  onReflect(): void;
  onSaveTools(tools: GuideTool[]): void;
  onMeterHelp(enabled: boolean): void;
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
  const snapshot = engine.snapshot();
  const { sessionId } = snapshot;
  const lessonId = lesson?.id;
  const result = progress.lessons.find((item) => item.id === lessonId);
  const done = result?.evidence.status === 'done';
  const preparation = lesson?.id === lessonIds.prepare;
  const photo = lessonId === lessonIds.photo;
  const calibrating = lessonId === lessonIds.calibrate;
  const placing = lesson?.id === lessonIds.place;
  const pins = lesson?.id === lessonIds.pins;
  const ground = lesson?.id === lessonIds.ground;
  const continuity = lesson?.id === lessonIds.continuity;
  const connect = lesson?.id === lessonIds.connect;
  const trace = lesson?.id === lessonIds.trace;
  const beepLesson = continuity || connect;
  const showToolSettings = !savedTools.saved || editingTools;
  const needsSafety = preparation && !done;
  const setupTool = calibrating ? text.calibrate.action : placing ? text.library : undefined;
  function fillTarget(line: string) {
    if (pins && line.includes('{ref}')) {
      const id =
        target.kind === 'pin' ? target.pin.c : target.kind === 'component' ? target.id : null;
      const ref = snapshot.doc.components.find((component) => component.id === id)?.ref;
      return line.replace('{ref}', () => ref ?? text.pins.refFallback);
    }
    return target.kind === 'pair'
      ? line
          .replace('{ref}', () => pinLabel(snapshot, target.ref))
          .replace('{at}', () => pinLabel(snapshot, target.at))
          .replace('{start}', () => traceStartLabel(snapshot, target))
      : line.replace('{ref}', 'must sond').replace('{at}', 'teine jalg');
  }
  const missingTarget = (beepLesson || trace) && target.kind !== 'pair';
  const what =
    missingTarget && result?.evidence.status === 'pending'
      ? result.evidence.missing
      : fillTarget(lesson?.what ?? text.finished);
  const help =
    pins && !practice
      ? text.boardPinHelp
      : ground && !practice
        ? { ...text.ground.help, answer: text.ground.boardAnswer }
        : lesson?.helpSteps;
  const reflection =
    continuity && readingBeep === false ? text.continuity.reflects.silent : lesson?.reflect;
  const foundLabel = result?.evidence.status === 'done' ? result.evidence.evidence : undefined;
  const hasGround =
    ground &&
    !practice &&
    snapshot.derived.nets?.list.some(
      (net) =>
        !net.roleConflict &&
        snapshot.doc.roles.some((role) => role.id === net.roleId && role.kind === 'ground'),
    );
  const how = fullHow
    ? 'full'
    : trace
      ? traceHow(snapshot, target, practice)
      : beepLesson
        ? measurementHow(snapshot, target, practice)
        : hasGround
          ? 'short'
          : 'full';
  const shortHow = trace
    ? text.trace.shortHow
    : connect
      ? text.connect.shortHow
      : continuity
        ? text.continuity.shortHow
        : text.ground.shortHow;
  const multilineHow = calibrating || placing || pins || ground || beepLesson || trace;
  const howLines =
    how === 'short'
      ? [shortHow]
      : (lesson?.how ?? '').split(multilineHow ? '\n' : /(?<=[.!?])\s+/u);
  if (calibrating && practice) howLines[0] = text.calibrate.practice;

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
            {expanded && !showToolSettings ? (lesson?.title ?? text.done) : what}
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
              <span>{fillTarget(lesson.why)}</span>
            </p>
            {connect && readingBeep !== undefined && (
              <p>
                {text.measurementLabel} · {readingBeep ? text.beeped : text.silent}
              </p>
            )}
            {connect && connected && (
              <p>
                {text.connectionLabel} · {fillTarget('{ref} → {at}')}
              </p>
            )}
            {(!done || trace) && !missingTarget && (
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
                      <li key={line}>{fillTarget(line)}</li>
                    ))}
                  </ol>
                )}
                {needsSafety && <p>{text.safety}</p>}
              </div>
            )}
            {result?.skipped && done && <p className="pcbk-guide__skipped">{text.skipped}</p>}
            {placing && done && <p>{text.place.rotate}</p>}
            {practice && placing && (done || outcomeShown) && (
              <p>
                {practiceBoard.answer}. {practiceBoard.next}.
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
                  <Button onClick={onChooseOther}>{text.chooseOther}</Button>
                </div>
              </div>
            )}
            {connect && unexpected && <p role="status">{text.connectUnexpected}</p>}
            {help && (!done || hintStep > 0) && (
              <div className="pcbk-guide__group">
                {hintStep > 0 && (
                  <ol className="pcbk-guide__hints">
                    {[help.question, help.place, help.answer].slice(0, hintStep).map((value, i) => (
                      <li key={value}>
                        <b>{text.helpLabels[i]} · </b>
                        <span>{missingTarget && i === 2 ? what : fillTarget(value)}</span>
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
                <p className="pcbk-guide__discovery">
                  <span aria-hidden="true">✓</span> {text.found}:{' '}
                  <b className="pcbk-guide__pin">{foundLabel}</b>
                </p>
                <div className="pcbk-guide__reflect">
                  <p>
                    <b>{text.think} · </b>
                    <span>{reflection.question}</span>
                  </p>
                  {reflected ? (
                    <p>{pins && !practice ? text.boardPinAnswer : reflection.answer}</p>
                  ) : (
                    <Button onClick={onReflect}>{text.showAnswer}</Button>
                  )}
                </div>
              </>
            )}
            {!!lesson.hints?.length && (
              <details>
                <summary>{text.more}</summary>
                {lesson.hints.map(({ text: hint, open: openHint }) => (
                  <p key={hint}>
                    {hint}{' '}
                    {openHint && <Button onClick={() => open(openHint)}>{text.openTool}</Button>}
                  </p>
                ))}
              </details>
            )}
            <div className="pcbk-guide__actions">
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
              {pins && !done && !confirmationLabel && (
                <Button onClick={() => open(lesson.open)}>{text.ownPin}</Button>
              )}
              {ground && !done && !confirmationLabel && target.kind === 'pin' && (
                <Button onClick={() => open(lesson.open)}>{text.openNetRole}</Button>
              )}
              {beepLesson && !done && target.kind === 'pair' && (
                <Button onClick={() => open(lesson.open)}>{text.openContinuity}</Button>
              )}
              {beepLesson && <Button onClick={onUncertain}>{text.uncertain}</Button>}
              {trace && !done && target.kind === 'pair' && (
                <Button onClick={() => open(lesson.open)}>{text.openTrace}</Button>
              )}
              {!preparation && (!done || result?.skipped) && (
                <Button onClick={toggleSkipped}>{result?.skipped ? text.unskip : text.skip}</Button>
              )}
              {(done || (result?.skipped && !preparation)) && (
                <Button ref={nextStep} variant="primary" onClick={onNext}>
                  {text.nextLesson}
                </Button>
              )}
            </div>
          </>
        ) : (
          <p>{text.finished}</p>
        )}
        {savedTools.saved && !editingTools && (
          <footer className="pcbk-guide__footer">
            {pins && (
              <>
                <label className="pcbk-guide__choice">
                  <input
                    type="checkbox"
                    checked={meterHelp}
                    onChange={(event) => onMeterHelp(event.currentTarget.checked)}
                  />
                  {text.meterHelp}
                </label>
                {meterHelp && <p>{text.selectHint}</p>}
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
