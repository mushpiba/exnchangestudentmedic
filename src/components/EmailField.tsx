import { useId, useState } from "react";

type Props = {
  label: string; hint: string; value: string; readOnly: boolean; onChange: (value: string) => void;
};

export function EmailField({ label, hint, value, readOnly, onChange }: Props) {
  const id = useId();
  const [invalid, setInvalid] = useState(false);
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="email" required pattern={".+@.+\\..+"} autoComplete="email" dir="ltr"
      inputMode="email" autoCapitalize="none" spellCheck={false} value={value} readOnly={readOnly}
      aria-invalid={invalid || undefined} aria-describedby={invalid ? id + "-error" : undefined}
      onBlur={(e) => setInvalid(!!e.currentTarget.value && !e.currentTarget.validity.valid)}
      onInvalid={() => setInvalid(true)}
      onChange={(e) => {
        if (invalid) setInvalid(!e.currentTarget.validity.valid);
        onChange(e.currentTarget.value);
      }} />
    {invalid && <span className="account-note" id={id + "-error"} role="alert">{hint}</span>}
  </div>;
}
