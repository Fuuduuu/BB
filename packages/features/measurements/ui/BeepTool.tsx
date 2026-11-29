import { useId, useLayoutEffect, useRef } from 'react';
import { useEngine, useSnapshot } from '@pcbk/client';
import type { IdGen } from '@pcbk/contracts';
import type { MeasuredPin, Vec2 } from '@pcbk/domain';
import { pinKey } from '@pcbk/domain/rules';
import {
  Button,
  CanvasHudAnchor,
  isToolKeyOrigin,
  pickHit,
  SceneText,
  useSessionStore,
  useViewStore,
} from '@pcbk/ui';
import type { CanvasTool, ToolApi, ToolSpec } from '@pcbk/ui';
import { clickedPad, probePosition, type ProbeView } from './beep-probe-position';
import {
  beepGuardSchema,
  closedBeepTarget,
  expireBeepState,
  resetBeepTool,
  useBeepStore,
} from './beep-store';
import type { ProbePad } from './beep-store';
import { contactFromItem, resolveContact } from './contacts';
import { beepEt as text, commandError } from './i18n/et';
import './beep-tool.css';

const toolId = 'measurements.beep';
const getBeep = useBeepStore.getState;
const updateBeep = useBeepStore.setState;
const clearTarget = () => updateBeep(closedBeepTarget);
const moved = (from: Vec2, to: Vec2) => Math.hypot(to.x - from.x, to.y - from.y) >= 3;

function zoomFor(state: ReturnType<typeof useViewStore.getState>, view: ProbeView): number {
  return view === 'schematic' ? (state.schematicView?.zoom ?? 1) : state.boardView.zoom;
}

function BeepOverlay({ view }: { view: ProbeView }) {
  const snapshot = useSnapshot((current) => current);
  const { anchor, anchorPad, target, targetPad, guard } = useBeepStore();
  const zoom = useViewStore((state) => zoomFor(state, view));
  const black = probePosition(snapshot, anchor, anchorPad, view);
  const red = probePosition(snapshot, guard?.pin ?? target, targetPad, view);
  if (!black) return null;
  return (
    <g pointerEvents="none">
      <circle
        cx={black.at.x}
        cy={black.at.y}
        r={black.radius + 3 / zoom}
        fill="none"
        stroke="var(--bottom)"
        strokeWidth={3}
        vectorEffect="non-scaling-stroke"
      />
      <SceneText
        x={black.at.x + black.radius + 8 / zoom}
        y={black.at.y - 5 / zoom}
        fontSize={12 / zoom}
        fill="var(--ink)"
        stroke="var(--halo)"
        strokeWidth={3}
        vectorEffect="non-scaling-stroke"
        paintOrder="stroke"
      >
        {text.anchorLabel(black.ref)}
      </SceneText>
      {red && (
        <circle
          cx={red.at.x}
          cy={red.at.y}
          r={red.radius + 2 / zoom}
          fill="none"
          stroke="var(--danger)"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      )}
    </g>
  );
}

function record(api: ToolApi, ids: IdGen, beep: boolean, connect: boolean) {
  const { anchor, target, guard } = getBeep();
  if (!anchor || !target || guard) return;
  const measurementId = ids.newId('msr');
  updateBeep({ lastMeasurementId: measurementId, error: null });
  const result = api.execute('beep.record', {
    measurementId,
    connectionId: ids.newId('con'),
    anchor,
    pin: target,
    beep,
    connect,
    takenAt: new Date().toISOString(),
  });
  if (!result.ok) {
    updateBeep({ lastMeasurementId: null, error: commandError(result.error) });
    return;
  }
  updateBeep({ target: null });
}

function recordNoBeepKey(event: KeyboardEvent, api: ToolApi, ids: IdGen): boolean {
  const { target, guard } = getBeep();
  if (
    event.key.toLowerCase() !== 'n' ||
    event.shiftKey ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    !target ||
    guard
  ) {
    return false;
  }
  if (!event.repeat) record(api, ids, false, false);
  return true;
}

function connectGuarded(api: ToolApi, ids: IdGen) {
  const snapshot = api.snapshot();
  expireBeepState(snapshot);
  const { guard } = getBeep();
  if (!guard) return;
  const { anchor, pin } = guard;
  const netOf = snapshot.derived.nets?.netOf;
  const anchorNet = netOf?.[pinKey(anchor)];
  if (anchorNet !== undefined && anchorNet === netOf?.[pinKey(pin)]) {
    clearTarget();
    return;
  }
  const result = api.execute('connections.add', {
    items: [
      {
        id: ids.newId('con'),
        a: { pin: { c: anchor.c, p: anchor.p } },
        b: { pin: { c: pin.c, p: pin.p } },
      },
    ],
    basis: 'assumed',
    skipJoined: false,
  });
  if (result.ok) clearTarget();
  else updateBeep({ error: commandError(result.error) });
}

function Action({
  label,
  shortcut,
  primary,
  run,
}: {
  label: string;
  shortcut: string;
  primary?: boolean;
  run(): void;
}) {
  return (
    <Button
      variant={primary ? 'primary' : 'secondary'}
      aria-keyshortcuts={shortcut === 'Esc' ? 'Escape' : shortcut}
      onClick={run}
    >
      <span>{label}</span>
      <kbd aria-hidden="true">{shortcut}</kbd>
    </Button>
  );
}

function BeepHud({ api, ids, view }: { api: ToolApi; ids: IdGen; view: ProbeView }) {
  const engine = useEngine();
  const snapshot = useSnapshot((current) => current);
  const { target, targetAt, targetPad, focusTarget, guard } = useBeepStore();
  const heading = useId();
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    expireBeepState(engine.snapshot());
    return engine.subscribe(expireBeepState);
  }, [engine]);
  useLayoutEffect(
    () =>
      engine.events((event) => {
        const { lastMeasurementId } = getBeep();
        if (
          event.type !== 'beep.guarded' ||
          event.sessionId !== engine.snapshot().sessionId ||
          lastMeasurementId === null
        ) {
          return;
        }
        const parsed = beepGuardSchema.safeParse(event.payload);
        if (parsed.success && parsed.data.measurementId === lastMeasurementId) {
          updateBeep({ guard: parsed.data });
        }
      }),
    [engine],
  );
  useLayoutEffect(() => {
    if (guard || focusTarget)
      panel.current?.querySelector('button')?.focus({ preventScroll: true });
    if (focusTarget) updateBeep({ focusTarget: false });
  }, [focusTarget, guard]);
  useLayoutEffect(() => {
    if (!target || guard) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return;
      if (isToolKeyOrigin(event.target, '[data-beep-hud]') && recordNoBeepKey(event, api, ids)) {
        event.preventDefault();
      }
    }
    // Only this HUD's N takes precedence over the shell's Navigator shortcut.
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [api, guard, ids, target]);

  const contact = guard?.pin ?? target;
  if (!contact) return null;
  const at = probePosition(snapshot, contact, targetPad, view)?.at;
  const position = at ?? (view === 'board' ? targetAt : null);
  if (!position) return null;
  return (
    <CanvasHudAnchor at={position}>
      <div
        ref={panel}
        className="pcbk-beep-hud"
        data-beep-hud=""
        role={guard ? 'dialog' : 'group'}
        aria-label={guard ? undefined : text.tool}
        aria-labelledby={guard ? heading : undefined}
      >
        {guard ? (
          <>
            <p id={heading}>
              {guard.reason === 'role_conflict'
                ? text.roleMerge(guard.roles)
                : text.throughComponent(guard.components)}
            </p>
            <Action
              label={text.connectAnyway}
              shortcut="Enter"
              primary
              run={() => connectGuarded(api, ids)}
            />
            <Action label={text.keepApart} shortcut="Esc" run={clearTarget} />
          </>
        ) : (
          <>
            <Action
              label={text.connect}
              shortcut="Enter"
              primary
              run={() => record(api, ids, true, true)}
            />
            <Action
              label={text.measureOnly}
              shortcut="Shift+Enter"
              run={() => record(api, ids, true, false)}
            />
            <Action label={text.noBeep} shortcut="N" run={() => record(api, ids, false, false)} />
          </>
        )}
      </div>
    </CanvasHudAnchor>
  );
}

function createBeepTool(ids: IdGen, view: ProbeView): CanvasTool {
  let gesture:
    | { contact: MeasuredPin; pad: ProbePad | null; screen: Vec2; shift: boolean; dragged: boolean }
    | undefined;
  return {
    id: toolId,
    cursor: 'crosshair',
    onPointerDown({ world, screen, shift }, api) {
      const zoom = zoomFor(useViewStore.getState(), view);
      const hit = pickHit(api.hitIndex, world, zoom, 'pin');
      const snapshot = api.snapshot();
      const contact = contactFromItem(snapshot, hit);
      gesture =
        hit && contact
          ? {
              contact,
              pad: view === 'board' ? clickedPad(snapshot, contact, hit) : null,
              screen,
              shift,
              dragged: false,
            }
          : undefined;
    },
    onPointerMove({ screen }) {
      if (gesture) gesture.dragged ||= moved(gesture.screen, screen);
    },
    onPointerUp({ screen, world }, api) {
      const finished = gesture;
      gesture = undefined;
      if (!finished || finished.dragged || moved(finished.screen, screen)) return;
      const { contact, pad, shift } = finished;
      if (!resolveContact(api.snapshot(), contact)) return;
      const { anchor } = getBeep();
      if (!anchor || shift) {
        updateBeep({ ...closedBeepTarget, anchor: contact, anchorPad: pad });
      } else if (anchor.uid !== contact.uid) {
        updateBeep({ ...closedBeepTarget, target: contact, targetAt: world, targetPad: pad });
      }
    },
    onKey(event, api) {
      if (event.altKey) return false;
      const { target, guard } = getBeep();
      if (event.key === 'Escape' && !event.shiftKey) {
        if (event.repeat) return true;
        if (target || guard) {
          clearTarget();
          return true;
        }
        resetBeepTool();
        return false;
      }
      if ((!target && !guard) || !isToolKeyOrigin(event.target, '[data-beep-hud]')) return false;
      if (event.key === 'Enter') {
        if (event.repeat) return true;
        // Let Enter activate the particular HUD button reached by Tab.
        if (
          !event.shiftKey &&
          event.target instanceof Element &&
          event.target.closest('[data-beep-hud] button')
        ) {
          return false;
        }
        if (guard) {
          if (event.shiftKey) return false;
          connectGuarded(api, ids);
        } else {
          record(api, ids, true, !event.shiftKey);
        }
        return true;
      }
      return recordNoBeepKey(event, api, ids);
    },
    overlay: () => <BeepOverlay view={view} />,
    hud: (api) => <BeepHud api={api} ids={ids} view={view} />,
    onCancel(api) {
      gesture = undefined;
      const snapshot = api.snapshot();
      const session = useSessionStore.getState();
      // A view switch replaces the canvas, but leaves the active tool and project in place.
      if (
        session.toolId === toolId &&
        session.sessionId === snapshot.sessionId &&
        useViewStore.getState().activeView !== view
      ) {
        clearTarget();
        expireBeepState(snapshot);
        return;
      }
      resetBeepTool();
    },
  };
}

export function createBeepToolSpec(ids: IdGen, view: ProbeView): ToolSpec {
  return {
    id: toolId,
    label: text.tool,
    icon: 'beep',
    key: 'B',
    group: 'measure',
    create: () => createBeepTool(ids, view),
  };
}

export function BeepHint() {
  const active = useSessionStore((session) => session.toolId === toolId);
  const { anchor, error } = useBeepStore();
  if (!active) return null;
  return (
    <span role="status">
      {anchor ? text.hintNext : text.hintStart}
      {error && ` · ${error}`}
    </span>
  );
}
