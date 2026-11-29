// v0.8.0 medians from the final three M2-3-7 native runs.
export const boardBaseline = {
  workbenchAndPhoto: 997.6,
  pan: 58.69,
  zoom: 60,
  drag: 42.6,
  zoomSettleWorst: 66.7,
  projectOpen: 164.2,
  projectSave: 113.8,
};

export const gestureBudgets = {
  board: {
    pan: boardBaseline.pan * 0.97,
    zoom: boardBaseline.zoom * 0.97,
    drag: boardBaseline.drag * 0.97,
  },
  schematic: { pan: 57, zoom: 57, drag: 45 },
};
