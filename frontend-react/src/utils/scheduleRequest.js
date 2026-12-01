// React may clean up and replay a mount effect before the browser paints.
// Start the request after that cleanup so the discarded mount sends no request.
export function scheduleRequest(load) {
  let cancelled = false;
  queueMicrotask(() => {
    if (!cancelled) load();
  });
  return () => { cancelled = true; };
}
