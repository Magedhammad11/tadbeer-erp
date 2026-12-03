import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);

// Dev only: any change to the mock handlers or the JSON data reloads the page,
// so the mock server restarts cleanly with the new code / data.
if (import.meta.hot) {
  import.meta.hot.accept(() => window.location.reload());
}
