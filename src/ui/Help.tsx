// SPDX-License-Identifier: GPL-3.0-only
/**
 * Help window: a short guide and one switch per optional feature. It replaces
 * the folder list inside the panel while it is open.
 */
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import {
  FEATURE_IDS,
  type FeatureId,
  type Features,
  defaultFeatures,
  featuresItem,
  normalizeFeatures,
  setFeature,
} from "@/lib/features";
import { type MessageKey, t } from "@/lib/i18n";
import type { EntropiaData } from "@/lib/model";
import type { PlatformAdapter } from "@/lib/platforms/types";
import { CopySettings } from "./Copies";

const LABELS: Record<FeatureId, [MessageKey, MessageKey]> = {
  search: ["featureSearch", "featureSearchDesc"],
  export: ["featureExport", "featureExportDesc"],
  longChat: ["featureLongChat", "featureLongChatDesc"],
  migrate: ["featureMigrate", "featureMigrateDesc"],
  backup: ["featureBackup", "featureBackupDesc"],
};

/** Current feature switches, kept in sync with storage. */
export function useFeatures(): [
  Features,
  (id: FeatureId, on: boolean) => void,
] {
  const [features, setFeatures] = useState<Features>(defaultFeatures());
  useEffect(() => {
    featuresItem.getValue().then((v) => setFeatures(normalizeFeatures(v)));
    return featuresItem.watch((v) => setFeatures(normalizeFeatures(v)));
  }, []);
  const toggle = (id: FeatureId, on: boolean) => {
    const next = setFeature(features, id, on);
    setFeatures(next);
    void featuresItem.setValue(next);
  };
  return [features, toggle];
}

/**
 * The frame of a window that takes the panel's place: a back button and the
 * content. The help and the bulk save's detail both use it, so they look and
 * open and close the same way.
 */
export function HelpFrame({ label, onBack, children }: { label: string; onBack: () => void; children: ComponentChildren }) {
  return (
    <div class="help" role="region" aria-label={label}>
      <button type="button" class="small ghost" onClick={onBack}>
        ← {t("helpBack")}
      </button>
      {children}
    </div>
  );
}

export function HelpWindow({
  features,
  onToggle,
  onBack,
  adapter,
  data,
}: {
  features: Features;
  onToggle: (id: FeatureId, on: boolean) => void;
  onBack: () => void;
  adapter: PlatformAdapter;
  data: EntropiaData | null;
}) {
  return (
    <HelpFrame label={t("helpTitle")} onBack={onBack}>
      <h2>{t("helpHowTitle")}</h2>
      <ul class="help-steps">
        <li>{t("helpHow1")}</li>
        <li>{t("helpHow2")}</li>
        <li>{t("helpHow3")}</li>
      </ul>
      <h2>{t("helpFeaturesTitle")}</h2>
      <p class="hint">{t("helpFeaturesHint")}</p>
      <ul class="feature-list">
        {FEATURE_IDS.map((id) => (
          <li key={id}>
            <label class="feature">
              <input
                type="checkbox"
                role="switch"
                checked={features[id]}
                onChange={(e) => onToggle(id, e.currentTarget.checked)}
              />
              <span class="feature-text">
                <strong>{t(LABELS[id][0])}</strong>
                <span class="hint">{t(LABELS[id][1])}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {features.search && <CopySettings />}
      <a
        class="help-link"
        href={t("helpPageUrl")}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("helpMore")}
      </a>
    </HelpFrame>
  );
}
