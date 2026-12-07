import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useEngine } from '@pcbk/client';
import { Button, useSessionStore } from '@pcbk/ui';
import type { GuideProgress, LessonOpenResult, LessonSpec } from '../contract';
import { guideEt as text } from './i18n/et';
import { isPracticeBoard, lessonIds, lessonTargets, projectTarget } from './lessons';
import type { GuideOpeners } from './lessons';
import { practiceBoard, practicePhoto } from './practice';
import { guideTools } from './preferences';
import type { GuideTool } from './preferences';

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
  const heading = useRef<HTMLButtonElement>(null);
  const sectionId = useId();
  const [editingTools, setEditingTools] = useState(false);
  const [notice, setNotice] = useState('');
  const [importing, setImporting] = useState(false);
  const [outcomeShown, setOutcomeShown] = useState(false);
  const snapshot = engine.snapshot();
  const practice = isPracticeBoard(snapshot);
  const result = progress.lessons.find((item) => item.id === lesson?.id);
  const done = result?.evidence.status === 'done';
  const preparation = lesson?.id === lessonIds.prepare;
  const photo = lesson?.id === lessonIds.photo;
  const placing = lesson?.id === lessonIds.place;
  const pins = lesson?.id === lessonIds.pins;
  const showToolSettings = !savedTools.saved || editingTools;
  const needsSafety = preparation && !done;
  const help = pins && !practice ? text.boardPinHelp : lesson?.helpSteps;
  const reflection = lesson?.reflect;
  const foundLabel = result?.evidence.status === 'done' ? result.evidence.evidence : undefined;

  useLayoutEffect(() => {
    if (focusRequest > 0) heading.current?.focus();
  }, [focusRequest]);

  function showResult(action: LessonOpenResult) {
    setNotice(action.opened ? '' : action.reason);
  }

  function open(action: LessonSpec['open']) {
    const current = engine.snapshot();
    const { selection } = useSessionStore.getState();
    const target = lessonTargets(current, selection).get(lesson?.id ?? '') ?? projectTarget;
    showResult(action(current, target));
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
    <section className="pcbk-guide" aria-label={text.nextLesson}>
      <header className="pcbk-guide__header">
        <button
          type="button"
          className="pcbk-guide__toggle"
          ref={heading}
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={sectionId}
          aria-label={`${text.title} · ${lesson?.what ?? text.completed}`}
        >
          <span className="pcbk-guide__name">{text.title}</span>
          <span className="pcbk-guide__summary" title={lesson?.what}>
            {expanded && !showToolSettings
              ? (lesson?.title ?? text.done)
              : (lesson?.what ?? text.completed)}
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
            <h2 className="pcbk-guide__title">{lesson.what}</h2>
            {practice && placing && <p>{practiceBoard.story}</p>}
            {practice && placing && <p>{lesson.question.text}</p>}
            <p className="pcbk-guide__why">
              <b>{text.why} · </b>
              <span>{lesson.why}</span>
            </p>
            {!done && (
              <div className={needsSafety ? 'pcbk-guide__safety' : undefined}>
                <ol className="pcbk-guide__how" aria-label={text.how}>
                  {lesson.how.split(/(?<=[.!?])\s+/u).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
                {needsSafety && <p>{text.safety}</p>}
              </div>
            )}
            {result?.skipped && done && <p className="pcbk-guide__skipped">{text.skipped}</p>}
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
            {help && (!done || hintStep > 0) && (
              <div className="pcbk-guide__group">
                {hintStep > 0 && (
                  <ol className="pcbk-guide__hints">
                    {[help.question, help.place, help.answer].slice(0, hintStep).map((value, i) => (
                      <li key={value}>
                        <b>{text.helpLabels[i]} · </b>
                        <span>{value}</span>
                      </li>
                    ))}
                  </ol>
                )}
                {!done && hintStep < 3 && (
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
              {placing && !done && (
                <Button onClick={() => open(lesson.open)}>{text.library}</Button>
              )}
              {practice && placing && !done && !outcomeShown && (
                <Button onClick={() => setOutcomeShown(true)}>{text.showHint}</Button>
              )}
              {pins && !done && !confirmationLabel && (
                <Button onClick={() => open(lesson.open)}>{text.ownPin}</Button>
              )}
              {!preparation && (!done || result?.skipped) && (
                <Button onClick={toggleSkipped}>{result?.skipped ? text.unskip : text.skip}</Button>
              )}
              {(done || (result?.skipped && !preparation)) && (
                <Button variant="primary" onClick={onNext}>
                  {text.nextLesson}
                </Button>
              )}
            </div>
          </>
        ) : (
          <p>{text.completed}</p>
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
