import { Button } from '@pcbk/ui';
import { guideEt as text } from './i18n/et';

export function GuideProgress({
  done,
  total,
  onOpen,
}: {
  done: number;
  total: number;
  onOpen(): void;
}) {
  return (
    <Button
      className="pcbk-guide-progress"
      variant="ghost"
      onClick={onOpen}
      aria-label={`${text.title} · ${text.count(done, total)}`}
    >
      <span>{text.title}</span>
      <span className="pcbk-guide-progress__count"> · {text.count(done, total)}</span>
    </Button>
  );
}
