import { beforeEach, expect, test } from 'vitest';
import { parseViewState } from '@pcbk/contracts';
import { useViewStore } from './view-store';

beforeEach(() => useViewStore.getState().reset());

test('navigator visibility round trip preserves stored width', () => {
  const store = useViewStore.getState();
  store.setNavigatorWidth(395);
  store.setNavigatorOpen(false);
  expect(store.getView()).toMatchObject({ navigatorOpen: false, navigatorWidth: 395 });
  const saved = store.getView();
  store.restore(null);
  expect(store.getView()).toMatchObject({ navigatorOpen: true, navigatorWidth: 300 });
  store.restore(saved);
  expect(store.getView()).toMatchObject({ navigatorOpen: false, navigatorWidth: 395 });
  store.setNavigatorOpen(true);
  expect(store.getView()).toMatchObject({ navigatorOpen: true, navigatorWidth: 395 });
});

test('old view restore opens navigator and resets transient context visibility', () => {
  const store = useViewStore.getState();
  store.setNavigatorOpen(false);
  store.openSelected();
  store.restore(parseViewState({ navigatorWidth: 375, contextOpen: true }));
  expect(useViewStore.getState()).toMatchObject({
    navigatorOpen: true,
    navigatorWidth: 375,
    panelTab: 'board',
    boardTab: 'components',
  });
});

test('computed context visibility is transient and does not change saved panel preference', () => {
  const store = useViewStore.getState();
  store.restore({ ...store.getView(), contextOpen: false, navigatorTab: 'nets' });
  store.setPanelTab('library');
  expect(store.getView().navigatorTab).toBe('library');
  store.setNavigatorOpen(false);
  store.openSelected();
  expect(useViewStore.getState()).toMatchObject({ panelTab: 'selected', navigatorOpen: true });
  expect(store.getView()).toMatchObject({ navigatorTab: 'nets', contextOpen: false });
  expect(store.getView()).not.toHaveProperty('panelTab');
  store.restore(store.getView());
  expect(useViewStore.getState()).toMatchObject({ panelTab: 'board', boardTab: 'nets' });
  store.setNavigatorTab('library');
  store.restore(store.getView());
  expect(useViewStore.getState().panelTab).toBe('library');
});

test('reset restores navigator preference and clears computed context visibility', () => {
  const store = useViewStore.getState();
  store.setNavigatorOpen(false);
  store.setPanelTab('selected');
  store.reset();
  expect(useViewStore.getState()).toMatchObject({ navigatorOpen: true, panelTab: 'board' });
  store.openSelected();
  store.restore(null);
  expect(useViewStore.getState().panelTab).toBe('board');
});
