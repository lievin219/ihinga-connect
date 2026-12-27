import { useApi } from "../hooks/useApi";
import { useI18n } from "../i18n";

export interface District {
  name: string;
  province: string;
}

export function useDistricts() {
  return useApi<{ items: District[] }>("/api/districts");
}

export function DistrictSelect({ id, value, onChange, allowAny = false, anyLabel, required = false }: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  allowAny?: boolean;
  /** Label for the empty choice when allowAny is set. */
  anyLabel?: string;
  required?: boolean;
}) {
  const { t } = useI18n();
  const { data } = useDistricts();
  const byProvince = new Map<string, District[]>();
  for (const district of data?.items ?? []) {
    byProvince.set(district.province, [...(byProvince.get(district.province) ?? []), district]);
  }

  return (
    <select id={id} value={value} onChange={(event) => onChange(event.target.value)} required={required}>
      <option value="">{allowAny ? anyLabel ?? t("field.anyDistrict") : t("field.chooseDistrict")}</option>
      {[...byProvince.entries()].map(([province, districts]) => (
        <optgroup key={province} label={province}>
          {districts.map((district) => (
            <option key={district.name} value={district.name}>{district.name}</option>
          ))}
        </optgroup>
      ))}
      {/* Keep a saved value visible even before the list loads. */}
      {value && !data && <option value={value}>{value}</option>}
    </select>
  );
}
