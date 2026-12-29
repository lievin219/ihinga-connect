import { useId, useState } from "react";
import { photoSrc } from "../api/client";
import { errorMessage } from "../hooks/useApi";
import { registerMessages, useI18n } from "../i18n";
import { isAcceptedPhoto, uploadPhoto } from "../lib/photos";
import { Alert, Button } from "./ui";

registerMessages({
  en: {
    "photo.add": "Add a photo (optional)",
    "photo.hint": "Take a photo or choose one. JPEG, PNG or WebP.",
    "photo.uploading": "Sending photo…",
    "photo.remove": "Remove photo",
    "photo.wrongType": "Choose a JPEG, PNG or WebP photo.",
    "photo.alt": "Photo",
  },
  rw: {
    "photo.add": "Ongeraho ifoto (si ngombwa)",
    "photo.hint": "Fata ifoto cyangwa uyihitemo. JPEG, PNG cyangwa WebP.",
    "photo.uploading": "Ifoto iroherezwa…",
    "photo.remove": "Kuraho ifoto",
    "photo.wrongType": "Hitamo ifoto ya JPEG, PNG cyangwa WebP.",
    "photo.alt": "Ifoto",
  },
});

/** Picks, shrinks and uploads a photo; reports the stored link (or null when removed). */
export function PhotoInput({ value, onChange, label, onBusyChange }: {
  value: string | null;
  onChange: (url: string | null) => void;
  label?: string;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!isAcceptedPhoto(file)) {
      setError(t("photo.wrongType"));
      return;
    }
    setBusy(true);
    onBusyChange?.(true);
    try {
      onChange(await uploadPhoto(file));
    } catch (caught) {
      setError(errorMessage(caught, t));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label ?? t("photo.add")}</label>
      {value ? (
        <div className="stack">
          <img className="photo-preview" src={photoSrc(value)} alt={t("photo.alt")} />
          <Button type="button" variant="ghost" onClick={() => onChange(null)}>{t("photo.remove")}</Button>
        </div>
      ) : (
        <>
          <input
            id={id}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            disabled={busy}
            onChange={(event) => { void pick(event.target.files?.[0]); event.target.value = ""; }}
          />
          <p className="hint">{busy ? t("photo.uploading") : t("photo.hint")}</p>
        </>
      )}
      {error && <Alert kind="error">{error}</Alert>}
    </div>
  );
}

/** Shows a stored photo, tapping it opens the full size. */
export function Photo({ url, alt }: { url: string; alt?: string }) {
  const { t } = useI18n();
  const src = photoSrc(url);
  return (
    <a href={src} target="_blank" rel="noreferrer noopener" className="photo-link">
      <img className="photo" src={src} alt={alt ?? t("photo.alt")} loading="lazy" />
    </a>
  );
}
