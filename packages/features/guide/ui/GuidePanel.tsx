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
  onSaveTools(tools: GuideTool[]): void;
  onMeterHelp(enabled: boolean): void;
  onPrepared(): void;
  onNext(): void;
}) {
  const engine = useEngine();
  const heading = useRef<HTMLHeadingElement>(null);
  const sectionId = useId();
  const [editingTools, setEditingTools] = useState(false);
  const [notice, setNotice] = useState('');
  const [importing, setImporting] = useState(false);
  const [outcomeShown, setOutcomeShown] = useState(false);
  const snapshot = engine.snapshot();
  const practice = isPracticeBoard(snapshot);
  const lessonIndex = progress.lessons.findIndex((item) => item.id === lesson?.id);
  const result = progress.lessons[lessonIndex];
  const total = progress.lessons.length;
  const step = lessonIndex === -1 ? total : lessonIndex + 1;
  const done = result?.evidence.status === 'done';
  const preparation = lesson?.id === lessonIds.prepare;
  const photo = lesson?.id === lessonIds.photo;
  const placing = lesson?.id === lessonIds.place;
  const pins = lesson?.id === lessonIds.pins;
  const showToolSettings = !savedTools.saved || editingTools;
  const needsSafety = preparation && !done;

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
    <section className="pcbk-guide" aria-labelledby={sectionId}>
      <header className="pcbk-guide__header">
        <div className="pcbk-guide__heading-row">
          <span className="pcbk-guide__name">{text.title}</span>
          <span className="pcbk-guide__step">
            {text.step} {step}/{total}
          </span>
          <span className="pcbk-guide__dots" aria-hidden="true">
            {progress.lessons.map((item) => (
              <span
                key={item.id}
                className="pcbk-guide__dot"
                data-status={
                  item.evidence.status === 'done' ? 'done' : item.skipped ? 'skipped' : 'pending'
                }
                data-current={item === result || undefined}
              />
            ))}
          </span>
        </div>
        <div className="pcbk-guide__heading-row">
          <h2 id={sectionId} tabIndex={-1} ref={heading} className="pcbk-guide__label">
            {text.nextLesson}
          </h2>
          {!showToolSettings && lesson && (
            <div className="pcbk-guide__statuses">
              <span className="pcbk-guide__status" data-status={done ? 'done' : 'pending'}>
                {done ? text.done : text.pending}
              </span>
              {result?.skipped && (
                <span className="pcbk-guide__status" data-status="skipped">
                  {text.skipped}
                </span>
              )}
            </div>
          )}
        </div>
      </header>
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
          <h3 className="pcbk-guide__title">{lesson.title}</h3>
          {practice && placing && <p>{practiceBoard.story}</p>}
          {practice && placing && <p>{lesson.question.text}</p>}
          <p className="pcbk-guide__lead">
            <span className="pcbk-guide__label">{text.what}</span>
            <span>{lesson.what}</span>
          </p>
          <dl className="pcbk-guide__details">
            <div className="pcbk-guide__detail">
              <dt className="pcbk-guide__label">{text.why}</dt>
              <dd>{lesson.why}</dd>
            </div>
            {needsSafety ? (
              <div className="pcbk-guide__safety">
                <dt className="pcbk-guide__label">
                  <span className="pcbk-guide__warning" aria-hidden="true">
                    ⚠
                  </span>
                  {text.how}
                </dt>{' '}
                <dd>
                  <span>{lesson.how}</span> <span>{text.safety}</span>
                </dd>
              </div>
            ) : (
              <div className="pcbk-guide__detail">
                <dt className="pcbk-guide__label">{text.how}</dt>
                <dd>{lesson.how}</dd>
              </div>
            )}
          </dl>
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
          {pins && (
            <>
              {practice ? (
                <p>{practiceBoard.next}.</p>
              ) : (
                <details>
                  <summary>{text.showHint}</summary>
                  <p>{text.selectHint}</p>
                </details>
              )}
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
            {placing && !done && <Button onClick={() => open(lesson.open)}>{text.library}</Button>}
            {practice && placing && !done && !outcomeShown && (
              <Button onClick={() => setOutcomeShown(true)}>{text.showHint}</Button>
            )}
            {pins && !done && <Button onClick={() => open(lesson.open)}>{text.ownPin}</Button>}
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
    </section>
  );
}
