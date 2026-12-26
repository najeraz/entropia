// SPDX-License-Identifier: GPL-3.0-only
/**
 * Optional parts of the panel that the person can switch off from the help
 * window. Everything is on by default; the choice is stored locally only.
 */
import { storage } from '#imports';

export const FEATURE_IDS = ['search', 'export', 'longChat', 'migrate', 'backup'] as const;
export type FeatureId = (typeof FEATURE_IDS)[number];
export type Features = Record<FeatureId, boolean>;

export const defaultFeatures = (): Features => ({
  search: true,
  export: true,
  longChat: true,
  migrate: true,
  backup: true,
});

/** Keeps known keys only; anything missing or not a boolean falls back to on. */
export function normalizeFeatures(raw: unknown): Features {
  const out = defaultFeatures();
  if (raw && typeof raw === 'object') {
    for (const id of FEATURE_IDS) {
      const v = (raw as Record<string, unknown>)[id];
      if (typeof v === 'boolean') out[id] = v;
    }
  }
  return out;
}

export const setFeature = (features: Features, id: FeatureId, on: boolean): Features => ({
  ...features,
  [id]: on,
});

export const featuresItem = storage.defineItem<Features>('local:features', {
  fallback: defaultFeatures(),
});
