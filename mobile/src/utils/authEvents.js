const sessionExpiredListeners = new Set();

export const subscribeSessionExpired = (listener) => {
  if (typeof listener !== 'function') return () => {};
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
};

export const emitSessionExpired = () => {
  for (const listener of sessionExpiredListeners) {
    try {
      listener();
    } catch {
      // Ignore individual subscriber cleanup errors
    }
  }
};

