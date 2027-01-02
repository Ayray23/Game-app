// Reuse one id while retrying the same text, so the server can drop duplicates.
export function createRequestIds(makeId = () => crypto.randomUUID()) {
  const ids = new Map();
  return {
    for(key) {
      if (!ids.has(key)) ids.set(key, makeId());
      return ids.get(key);
    },
    done(key) { ids.delete(key); },
  };
}
