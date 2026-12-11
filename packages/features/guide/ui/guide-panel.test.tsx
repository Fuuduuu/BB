// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { newBoardDoc } from '@pcbk/domain';
import { pinKey } from '@pcbk/domain/rules';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import { guideProgress } from '../contract';
import {
  click,
  componentId,
  enterGroundLesson,
  finishInspection,
  header,
  lesson,
  mountGuide,
  next,
  pin,
  selectPin,
} from './guide-panel-test-helpers';
import { guideEt as text } from './i18n/et';
import { createLessons, lessonIds, lessonTargets } from './lessons';
import { practiceBoard } from './practice';

function board(photo = true, placed = true, pad = true) {
  const doc = newBoardDoc('Harjutus');
  if (photo) {
    doc.photos.push({
      id: 'photo_led',
      name: practiceBoard.photoName,
      widthPx: 1200,
      heightPx: 760,
      side: 'top',
      transform: 'none',
    });
    doc.activePhotoId = 'photo_led';
    doc.scale.calibrated = true;
  }
  doc.guide.skipped.push(lessonIds.continuity);
  doc.components.push({
    id: componentId,
    ref: 'J1',
    kind: 'connector',
    marking: '',
    value: '',
    note: '',
    dnp: false,
    identified: true,
    pins: [
      { id: pin.p, uid: pin.uid, name: '+', nc: false },
      { id: '2', uid: 'pin_j1_2', name: '−', nc: false },
    ],
    ...(placed && {
      board: {
        footprint: 'area',
        params: { w: 12, h: 4 },
        center: { x: 160, y: 100 },
        side: 'top',
        rotationDeg: 0,
        scaleX: 1,
        scaleY: 1,
        customPads: pad
          ? {
              '1': { local: { x: 0, y: 0 }, shape: 'circle', sizeMm: 1.6, through: true },
              '2': { local: { x: 4, y: 0 }, shape: 'circle', sizeMm: 1.6, through: true },
            }
          : {},
      },
    }),
  });
  return doc;
}

function mount(doc = board()) {
  return mountGuide(doc);
}

afterEach(() => {
  cleanup();
  useSessionStore.getState().reset('');
  useViewStore.getState().reset();
  localStorage.clear();
  vi.unstubAllGlobals();
});

test('guide_panel_keeps_why_and_how_when_target_changes', async () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const { engine, svg, layers } = mount();
  await enterGroundLesson();

  fireEvent.click(screen.getByRole('tab', { name: 'Valitud' }));
  const heading = header();
  const why = lesson().getByText(text.ground.why);
  const how = lesson().getByText('Ühenda multimeetri must sond − klemmiga.');
  const highlight = svg.querySelector('[data-layer="guide.target"]');
  expect(screen.queryByText('Katse omadused')).toBeNull();
  expect(highlight?.textContent).toContain('J1.2');
  expect(highlight?.getAttribute('pointer-events')).toBe('none');
  expect(layers.find(({ id }) => id === 'guide.target')?.hits).toBeUndefined();

  selectPin();
  expect(header()).toBe(heading);
  expect(lesson().getByText(text.ground.why)).toBe(why);
  expect(lesson().getByText('Ühenda multimeetri must sond − klemmiga.')).toBe(how);
  expect(
    heading.compareDocumentPosition(screen.getByRole('heading', { name: 'Katse Mõõda' })) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    heading.compareDocumentPosition(screen.getByText('Katse omadused')) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(svg.querySelector('[data-layer="guide.target"]')).toBe(highlight);

  act(() => engine.replace({ ...engine.snapshot(), doc: board(true, false), rev: 1 }));
  expect(svg.querySelector('[data-layer="guide.target"]')).toBeNull();
  expect(lesson().getByText(text.ground.why)).toBe(why);
});

test('guide_topbar_returns_keyboard_focus_to_current_lesson', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const showModal = HTMLDialogElement.prototype.showModal;
  const close = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  try {
    const { svg } = mount();
    act(() => useViewStore.getState().setNavigatorOpen(false));
    const top = screen.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ });
    top.focus();
    expect(document.activeElement).toBe(top);
    // jsdom does not dispatch the native button click for Enter.
    if (fireEvent.keyDown(top, { key: 'Enter' })) fireEvent.click(top, { detail: 0 });
    const heading = () => header();
    expect(document.activeElement).toBe(heading());

    fireEvent.click(screen.getByRole('tab', { name: 'Teek' }));
    expect(lesson().getByRole('button', { name: /Vaata plaat enne mõõtmist silmaga üle/ })).toBe(
      heading(),
    );
    const search = screen.getByRole('textbox', { name: 'Otsing' }) as HTMLInputElement;
    search.focus();
    fireEvent.change(search, { target: { value: 'pistik' } });
    fireEvent.keyDown(search, { key: 'Escape' });
    expect(search.value).toBe('');
    expect(document.activeElement).toBe(search);
    fireEvent.keyDown(search, { key: 'Escape' });
    expect(document.activeElement).toBe(svg);

    fireEvent.keyDown(svg, { key: 'k', ctrlKey: true });
    const dialog = within(screen.getByRole('dialog', { name: 'Käsud' }));
    const command = dialog.getByRole('combobox');
    fireEvent.change(command, { target: { value: 'jooksva tunni' } });
    expect(dialog.getByRole('option', { name: /Mine jooksva tunni juurde/ })).toBeDefined();
    fireEvent.keyDown(command, { key: 'Enter' });
    expect(document.activeElement).toBe(heading());
    expect(screen.queryByRole('dialog', { name: 'Käsud' })).toBeNull();
    fireEvent.keyDown(heading(), { key: 'Escape' });
    expect(document.activeElement).toBe(svg);
  } finally {
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = close;
  }
});

test('guide_progress_button_toggles_box_and_keeps_lesson_state', async () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const { execute } = mount();
  const top = screen.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ });
  const box = () => screen.queryByRole('region', { name: text.nextLesson });
  expect(box()).toBeNull();
  const initiallyPressed = top.getAttribute('aria-pressed');

  await enterGroundLesson();
  const heading = header();
  const title = heading.getAttribute('aria-label');
  const openedPressed = top.getAttribute('aria-pressed');
  fireEvent.click(heading);
  expect(heading.getAttribute('aria-expanded')).toBe('false');
  top.focus();
  fireEvent.click(top);
  expect(box()).toBeNull();
  expect(document.activeElement).toBe(top);
  expect(top.getAttribute('aria-pressed')).toBe('false');
  expect(initiallyPressed).toBe('false');
  expect(openedPressed).toBe('true');

  fireEvent.click(top);
  expect(header().getAttribute('aria-label')).toBe(title);
  expect(header().getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(header());
  expect(top.getAttribute('aria-pressed')).toBe('true');
  expect(execute).not.toHaveBeenCalled();
});

test('guide_progress_button_opens_box_when_navigator_hidden', async () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const { svg, execute } = mount();
  const top = screen.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ });
  const box = () => screen.queryByRole('region', { name: text.nextLesson });
  const target = () => svg.querySelector('[data-layer="guide.target"]');

  await enterGroundLesson();
  const title = header().getAttribute('aria-label');
  fireEvent.click(header());
  expect(header().getAttribute('aria-expanded')).toBe('false');
  expect(top.getAttribute('aria-pressed')).toBe('true');

  act(() => useViewStore.getState().setNavigatorOpen(false));
  expect(box()).toBeNull();
  expect(top.getAttribute('aria-pressed')).toBe('false');
  expect(target()?.textContent).toContain('J1.2');

  fireEvent.click(top);
  expect(useViewStore.getState().navigatorOpen).toBe(true);
  expect(box()).not.toBeNull();
  expect(top.getAttribute('aria-pressed')).toBe('true');
  expect(header().getAttribute('aria-label')).toBe(title);
  expect(header().getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(header());

  fireEvent.click(top);
  expect(box()).toBeNull();
  expect(top.getAttribute('aria-pressed')).toBe('false');
  expect(target()).toBeNull();
  expect(execute).not.toHaveBeenCalled();
});

test('guide_return_to_lesson_never_hides_box', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const { svg } = mount();
  const top = screen.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ });
  const box = () => screen.queryByRole('region', { name: text.nextLesson });
  const showModal = HTMLDialogElement.prototype.showModal;
  const close = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };

  function returnToLesson() {
    fireEvent.keyDown(svg, { key: 'k', ctrlKey: true });
    const dialog = within(screen.getByRole('dialog', { name: 'Käsud' }));
    const command = dialog.getByRole('combobox');
    fireEvent.change(command, { target: { value: 'jooksva tunni' } });
    expect(dialog.getByRole('option', { name: /Mine jooksva tunni juurde/ })).toBeDefined();
    fireEvent.keyDown(command, { key: 'Enter' });
    expect(document.activeElement).toBe(header());
  }

  try {
    fireEvent.click(top);
    returnToLesson();
    expect(box()).not.toBeNull();

    fireEvent.click(top);
    expect(box()).toBeNull();
    returnToLesson();
    expect(box()).not.toBeNull();
  } finally {
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = close;
  }
});

test('guide_target_layer_hidden_while_box_hidden', async () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const { svg } = mount();
  const top = screen.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ });
  const target = () => svg.querySelector('[data-layer="guide.target"]');

  await enterGroundLesson();
  expect(target()?.textContent).toContain('J1.2');
  fireEvent.click(top);
  expect(target()).toBeNull();

  fireEvent.click(top);
  expect(target()?.textContent).toContain('J1.2');
});

test('guide_moves_focus_to_next_step_when_lesson_completes', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const { engine, openers } = mount(board(false, false));
  const initial = engine.snapshot();
  const photographed = board(true, false);
  click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
  finishInspection();
  click(lesson(), text.confirm);
  next();

  const addPhoto = () => {
    const button = lesson().getByRole('button', { name: text.photo.add });
    button.focus();
    fireEvent.click(button);
    expect(document.activeElement).toBe(button);
  };

  addPhoto();
  expect(openers.openPhoto).toHaveBeenCalledWith(initial, { kind: 'project' });
  act(() => engine.replace({ ...initial, doc: photographed, rev: 1 }));
  expect(lesson().queryByRole('button', { name: text.photo.add })).toBeNull();
  expect(document.activeElement).toBe(lesson().getByRole('button', { name: text.nextLesson }));

  act(() => engine.replace({ ...initial, rev: 2 }));
  addPhoto();
  fireEvent.click(screen.getByRole('tab', { name: 'Teek' }));
  const outside = screen.getByRole('textbox', { name: 'Otsing' });
  outside.focus();
  expect(document.activeElement).toBe(outside);
  act(() => engine.replace({ ...initial, doc: photographed, rev: 3 }));
  expect(lesson().getByRole('button', { name: text.nextLesson })).toBeDefined();
  expect(document.activeElement).toBe(outside);
});

test('guide_calibrate_lesson_follows_photo_scale', async () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const doc = board(true, false);
  doc.scale = { ...doc.scale, pxPerMm: 10, calibrated: false };
  const { engine, openers } = mount(doc);
  const initial = engine.snapshot();
  click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
  finishInspection();
  click(lesson(), text.confirm);
  next();
  next();

  const how = () => lesson().getByRole('list', { name: text.how });
  await lesson().findByText('Harjutusplaadi pikk serv on 10,66 cm.');
  expect(within(how()).getAllByRole('listitem')[0]?.textContent).toBe(
    'Harjutusplaadi pikk serv on 10,66 cm.',
  );
  expect(lesson().getByText(text.pending)).toBeDefined();
  click(lesson(), 'Kalibreeri mõõtkava');
  expect(openers.openCalibration).toHaveBeenCalledWith(initial, { kind: 'project' });
  expect(engine.snapshot()).toBe(initial);
  expect(lesson().getByText(text.pending)).toBeDefined();

  act(() =>
    engine.replace({
      ...initial,
      doc: { ...doc, scale: { ...doc.scale, calibrated: true } },
      rev: 1,
    }),
  );
  expect(lesson().getByText(text.done)).toBeDefined();

  const ownPhoto = { ...doc, photos: [{ ...doc.photos[0]!, id: 'own' }], activePhotoId: 'own' };
  act(() => engine.replace({ ...initial, doc: ownPhoto, rev: 2 }));
  expect(lesson().getByText(text.pending)).toBeDefined();
  expect(within(how()).getAllByRole('listitem')[0]?.textContent).toBe(
    'Mõõda joonlauaga plaadi pikk serv.',
  );
  const aligned = { ...ownPhoto, scale: { ...doc.scale, pxPerMm: 14, calibrated: true } };
  act(() => engine.replace({ ...initial, doc: aligned, rev: 3 }));
  expect(lesson().getByText(text.done)).toBeDefined();
});

test('guide_place_lesson_shows_rotate_line_after_first_placement', async () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const { engine } = mount(board(true, false));
  const initial = engine.snapshot();
  click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
  finishInspection();
  click(lesson(), text.confirm);
  next();
  next();
  next();
  await lesson().findByText(practiceBoard.story);
  const rotate = 'Vale nurk? Vajuta Esc ja siis R.';
  expect(lesson().queryByText(rotate)).toBeNull();

  act(() => engine.replace({ ...initial, doc: board(), rev: 1 }));
  expect(lesson().getByText(rotate)).toBeDefined();
  act(() => engine.replace({ ...initial, doc: board(), rev: 2 }));
  expect(lesson().getByText(rotate)).toBeDefined();
  next();
  expect(lesson().queryByText(rotate)).toBeNull();
});
test('guide_setup_lessons_open_owner_tools_and_follow_document_evidence', async () => {
  localStorage.setItem('pcbk.guide.tools', '{"multimeter":false}');
  const { engine, openers, execute } = mount(board(false, false));
  const initial = engine.snapshot();
  click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
  const tools = lesson().getByRole('checkbox', { name: /^Multimeeter/ }) as HTMLInputElement;
  expect(tools.checked).toBe(true);
  expect(localStorage.getItem('pcbk.guide.tools')).toBe('{"multimeter":false}');
  expect(lesson().queryByRole('button', { name: 'Kinnitan' })).toBeNull();
  click(lesson(), 'Salvesta tööriistade valik');
  expect(localStorage.getItem('pcbk.guide.tools')).toBe('["multimeter"]');
  finishInspection();
  expect(lesson().getByText(text.safety)).toBeDefined();
  click(lesson(), 'Kinnitan');
  expect(engine.snapshot()).toBe(initial);
  next();

  click(lesson(), 'Lisa foto');
  expect(openers.openPhoto).toHaveBeenCalledWith(initial, { kind: 'project' });
  expect(lesson().queryByText(text.more)).toBeNull();
  expect(engine.snapshot().rev).toBe(initial.rev);

  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      blob: async () => new Blob(['synthetic'], { type: 'image/png' }),
    })),
  );
  click(lesson(), 'Kasuta harjutusplaati');
  await waitFor(() =>
    expect(openers.importPhoto).toHaveBeenCalledWith(
      initial,
      expect.objectContaining({ name: 'led-board.png', type: 'image/png' }),
    ),
  );
  expect(lesson().getByText('Tegemata')).toBeDefined();
  const imported = board(true, false);
  imported.scale.calibrated = false;
  act(() => engine.replace({ ...initial, doc: imported, rev: 1 }));
  expect(lesson().getByText('Tehtud')).toBeDefined();
  next();

  const uncalibrated = engine.snapshot();
  click(lesson(), text.calibrate.action);
  expect(openers.openCalibration).toHaveBeenCalledWith(uncalibrated, { kind: 'project' });
  expect(engine.snapshot()).toBe(uncalibrated);
  act(() => engine.replace({ ...initial, doc: board(true, false), rev: 2 }));
  next();
  const photographed = engine.snapshot();
  await lesson().findByText(practiceBoard.story);
  expect(lesson().getByText('Kust plaat toite saab?')).toBeDefined();
  click(lesson(), 'Ava Teek');
  expect(openers.openLibrary).toHaveBeenCalledWith(photographed);
  expect(engine.snapshot().rev).toBe(photographed.rev);
  const placed = board();
  placed.guide.skipped = [];
  act(() => engine.replace({ ...initial, doc: placed, rev: 3 }));
  expect(lesson().getByText('Tehtud')).toBeDefined();
  next();

  expect(lesson().getByRole('button', { name: 'Piiksub' })).toBeDefined();
  fireEvent.click(lesson().getByRole('checkbox', { name: 'Multimeetri juhis' }));
  expect(localStorage.getItem('pcbk.guide.meterHelp')).toBe('off');
  expect(lesson().getByText('Tegemata')).toBeDefined();
  const ready = { ...initial, doc: board(), rev: 4 };
  ready.doc.guide.skipped = ['components.pins'];
  const targets = lessonTargets(ready, { items: [] });
  const progress = guideProgress(ready, createLessons(openers), targets, { prepared: false });
  expect(progress.lessons).toHaveLength(10);
  expect(progress.lessons.some(({ skipped }) => skipped)).toBe(false);
  expect(progress.lessons.slice(0, 6).map(({ evidence }) => evidence.status)).toEqual([
    'pending',
    'pending',
    'done',
    'done',
    'done',
    'pending',
  ]);
  act(() => engine.replace(ready));
  expect(lesson().getByText('Tegemata')).toBeDefined();
  expect(lesson().queryByText('Vahele jäetud')).toBeNull();
  expect(engine.snapshot().doc.guide.skipped).toEqual(['components.pins']);
  expect(execute).not.toHaveBeenCalled();

  act(() => engine.replace({ ...ready, sessionId: 'session-reopened' }));
  click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
  expect(
    lesson().getByRole('heading', { name: 'Vaata plaat enne mõõtmist silmaga üle.' }),
  ).toBeDefined();
});

test('guide_card_stays_above_tabs_and_respects_collapse', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  mount();
  fireEvent.click(screen.getByRole('tab', { name: 'Plaat' }));
  click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
  finishInspection();
  const card = screen.getByRole('region', { name: text.nextLesson });
  const primaryTabs = screen.getByRole('tab', { name: 'Teek' }).closest('[role=tablist]')!;
  expect(card.compareDocumentPosition(primaryTabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Plaat' }).getAttribute('aria-selected')).toBe('true');
  fireEvent.click(header());
  expect(header().getAttribute('aria-expanded')).toBe('false');
  expect(lesson().queryByRole('button', { name: text.confirm })).toBeNull();
  selectPin();
  for (const name of ['Teek', 'Valitud', 'Plaat']) {
    fireEvent.click(screen.getByRole('tab', { name: new RegExp(name) }));
    expect(screen.getByRole('region', { name: text.nextLesson })).toBe(card);
    expect(header().getAttribute('aria-expanded')).toBe('false');
    expect(Boolean(screen.queryByRole('heading', { name: 'Katse Mõõda' }))).toBe(
      name === 'Valitud',
    );
  }
  header().focus();
  if (fireEvent.keyDown(header(), { key: 'Enter' })) fireEvent.click(header(), { detail: 0 });
  expect(header().getAttribute('aria-expanded')).toBe('true');
  expect(lesson().getByText(text.prepare.why)).toBeDefined();
  expect(screen.getAllByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ })).toHaveLength(1);

  const voltageHelp = 'Vali multimeetril alalispinge (V⎓).';
  const instructions = [
    'Eemalda toide ja patarei.',
    'Kontrolli multimeetriga (V⎓) suure kondensaatori klemmidel, et pinget pole. Ära lühista klemme.',
    'Vajuta „Kinnitan“.',
  ];
  const mainsWarning =
    'Võrgutoitega (230 V) plaadi puhul lõpeb juhendatud õpe siin: kasuta harjutusplaati.';
  fireEvent.click(lesson().getByText('Täpsemaks', { exact: true }));
  const meter = lesson().getByRole('checkbox', { name: 'Multimeetri juhis' });
  for (const enabled of [true, false]) {
    expect(
      lesson()
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(instructions);
    expect(lesson().getByText(mainsWarning)).toBeDefined();
    expect(Boolean(lesson().queryByText(voltageHelp))).toBe(enabled);
    fireEvent.click(meter);
  }
  expect(card.textContent).not.toMatch(/\d+\/\d+/);
});

test('guide_hint_ladder_reveals_steps_in_order', async () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const { engine, execute } = mount();
  const original = engine.snapshot();
  await enterGroundLesson();
  const answers = [
    text.ground.help.question,
    text.ground.help.place,
    text.ground.help.answer.replace('{pin}', 'J1.2'),
  ];
  const buttons = [text.showHint, text.showPlace, text.showAnswer];
  for (const [i, button] of buttons.entries()) {
    expect(lesson().queryByText(answers[i]!)).toBeNull();
    click(lesson(), button);
    for (const answer of answers.slice(0, i + 1)) expect(lesson().getByText(answer)).toBeDefined();
  }
  expect(lesson().queryByText(text.done)).toBeNull();
  expect(lesson().queryByText(text.ground.reflect.question)).toBeNull();
  expect(engine.snapshot()).toBe(original);
  const gnd = { ...pin, p: '2', uid: 'pin_j1_2' };
  const doc = {
    ...original.doc,
    roles: [{ id: 'ground', label: 'Maandus', kind: 'ground' as const, color: '#000000' }],
  };
  const nets = {
    ...original.derived.nets!,
    list: [
      {
        key: 'GND',
        roleId: 'ground',
        name: 'Maandus',
        nameSource: 'user' as const,
        members: [pinKey(gnd)],
        roleConflict: false,
        conflictingRoles: [],
        beepContradiction: false,
      },
    ],
    netOf: { [pinKey(gnd)]: 'GND' },
  };
  const grounded = { ...original, doc, derived: { ...original.derived, nets }, rev: 1 };
  act(() => engine.replace(grounded));
  expect(lesson().getByText(text.ground.reflect.question)).toBeDefined();
  expect(lesson().queryByText(text.ground.reflect.answer)).toBeNull();
  click(lesson(), text.showAnswer);
  expect(lesson().getByText(text.ground.reflect.answer)).toBeDefined();
  expect(engine.snapshot()).toBe(grounded);
  expect(execute).not.toHaveBeenCalled();
});
