// Generic helper utilities shared across services.
// Start small; add domain-agnostic helpers here over time.

export const pick = (obj, keys) => {
  if (!obj) return {};
  return keys.reduce((acc, key) => {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      acc[key] = obj[key];
    }
    return acc;
  }, {});
};

export const omit = (obj, keys) => {
  if (!obj) return {};
  const keySet = new Set(keys);
  return Object.entries(obj).reduce((acc, [key, value]) => {
    if (!keySet.has(key)) {
      acc[key] = value;
    }
    return acc;
  }, {});
};

