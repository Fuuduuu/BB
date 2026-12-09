import { Button } from '@pcbk/ui';
import { guideEt as text } from './i18n/et';

export function GuideProgress({
  done,
  total,
  visible,
  onToggle,
}: {
  done: number;
  total: number;
  visible: boolean;
  onToggle(): void;
}) {
  return (
    <Button
      className="pcbk-guide-progress"
      variant="ghost"
      onClick={(event) => {
        if (visible) event.currentTarget.focus();
        onToggle();
      }}
      aria-label={`${text.title} · ${text.count(done, total)}`}
      aria-pressed={visible}
    >
      <span>{text.title}</span>
      <span className="pcbk-guide-progress__count"> · {text.count(done, total)}</span>
    </Button>
  );
}
