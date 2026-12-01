import { createContext, useContext } from 'react';

export const DailyContext = createContext(null);

export const useDaily = () => {
  const ctx = useContext(DailyContext);
  if (!ctx) throw new Error('useDaily must be used inside <DailyProvider>');
  return ctx;
};

export const countItems = (items) =>
  Object.keys(items).reduce((total, key) => total + items[key], 0);

/** The percentage a plan saves against the one-off price. */
export const SAVINGS_PERCENT = 12;
