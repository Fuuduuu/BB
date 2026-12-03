// @vitest-environment jsdom
import { act, fireEvent, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { useSessionStore } from '@pcbk/ui';
import { mountMeasurements, pinRef } from '../../measurements/__tests__/workspace';

test('repair_dialog_requires_affect_without_subject', () => {
  // jsdom does not implement native modal dialogs.
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  try {
    const { engine, svg } = mountMeasurements({
      seed(doc) {
        doc.measurements.push({
          id: 'msr_u1',
          at: pinRef('1'),
          atLabel: 'U1.1',
          mode: 'voltage',
          power: 'on',
          takenAt: '2026-12-01T10:00:00Z',
          source: 'manual',
          value: 5,
        });
      },
    });
    function openMenu() {
      fireEvent.keyDown(svg, { key: 'F10', shiftKey: true });
      fireEvent.click(screen.getByRole('menuitem', { name: 'Märgi remont…' }));
      const dialog = screen.getByRole('dialog', { name: 'Märgi remont' });
      expect(dialog.getAttribute('aria-modal')).toBe('true');
      return { dialog, form: within(dialog) };
    }
    const before = engine.snapshot().doc;
    const empty = openMenu();
    const save = empty.form.getByRole('button', { name: 'Salvesta' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(empty.form.getByRole('combobox', { name: 'Toiming' })).toHaveProperty('value', 'other');
    expect(empty.form.queryByRole('option', { name: 'Komponent ja selle võrgud' })).toBeNull();
    fireEvent.change(empty.form.getByRole('combobox', { name: 'Mõju' }), {
      target: { value: 'wholeBoard' },
    });
    expect(save.disabled).toBe(false);
    expect(empty.form.getByText('Märgib 1 mõõtmist „enne remonti“.')).toBeTruthy();
    fireEvent.change(empty.form.getByRole('combobox', { name: 'Mõju' }), {
      target: { value: 'nothing' },
    });
    expect(empty.form.getByText('Märgib 0 mõõtmist „enne remonti“.')).toBeTruthy();
    fireEvent(empty.dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(engine.snapshot().doc).toBe(before);

    act(() =>
      useSessionStore.getState().setSelection({ items: [{ kind: 'component', id: 'cmp_u1' }] }),
    );
    const component = openMenu();
    expect(component.form.getByRole('combobox', { name: 'Toiming' })).toHaveProperty(
      'value',
      'replaced',
    );
    expect(
      component.form.getByRole('option', { name: 'Komponent ja selle võrgud' }),
    ).toHaveProperty('selected', true);
    expect(component.form.getByText('Märgib 1 mõõtmist „enne remonti“.')).toBeTruthy();
    fireEvent.change(component.form.getByRole('textbox', { name: 'Märkus' }), {
      target: { value: 'Vahetatud katses' },
    });
    fireEvent.click(component.form.getByRole('button', { name: 'Salvesta' }));
    expect(engine.snapshot().doc.repairs).toMatchObject([
      { action: 'replaced', text: 'Vahetatud katses', affects: { component: 'cmp_u1' } },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
  } finally {
    delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal;
    delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).close;
  }
});
