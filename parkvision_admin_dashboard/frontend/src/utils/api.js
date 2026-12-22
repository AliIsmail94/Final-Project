// The one place that stands in for the server.
//
// Every action the dashboard needs from the back end goes through `request`.
// Today it only waits a moment and then runs the local function, so the
// loading states can be seen. When the Node.js API exists, replace the body
// with an axios call (see docs/API_CONTRACT.md) and nothing else changes.
// Set MOCK_LATENCY_MS to 0 to turn the wait off.
export const MOCK_LATENCY_MS = 600;

export const request = (run) =>
  new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(run());
      } catch (err) {
        reject(err);
      }
    }, MOCK_LATENCY_MS);
  });
