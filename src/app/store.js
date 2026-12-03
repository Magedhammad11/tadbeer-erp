import { configureStore } from '@reduxjs/toolkit';
import posReducer, { initialPosState } from '@/features/pos/posSlice';
import { storage } from '@/lib/storage';

/**
 * Redux Toolkit store - holds client-only state that must survive reloads
 * (the POS cart and parked orders). Server data lives in TanStack Query instead.
 */
const POS_KEY = 'tadbeer.pos';

export const store = configureStore({
  reducer: {
    pos: posReducer,
  },
  preloadedState: {
    pos: { ...initialPosState, ...storage.get(POS_KEY, {}) },
  },
});

let saveTimer;
store.subscribe(() => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => storage.set(POS_KEY, store.getState().pos), 200);
});
