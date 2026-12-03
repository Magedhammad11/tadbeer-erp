import { authHandlers } from './auth';
import { inventoryHandlers } from './inventory';
import { salesHandlers } from './sales';
import { purchaseHandlers } from './purchases';
import { partnerHandlers } from './partners';
import { financeHandlers } from './finance';
import { hrHandlers } from './hr';
import { notificationHandlers } from './notifications';
import { settingsHandlers } from './settings';
import { analyticsHandlers } from './analytics';

export const handlers = [
  ...authHandlers,
  ...inventoryHandlers,
  ...salesHandlers,
  ...purchaseHandlers,
  ...partnerHandlers,
  ...financeHandlers,
  ...hrHandlers,
  ...notificationHandlers,
  ...settingsHandlers,
  ...analyticsHandlers,
];
