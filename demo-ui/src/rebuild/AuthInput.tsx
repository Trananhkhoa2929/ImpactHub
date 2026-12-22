"use client";
import { useId } from "react";
export function AuthInput({
  label,
  value,
  onChange,
  type = "text",
  hint,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  hint?: string;
  error?: string;
}) {
  const id = useId();
  return (
    <label className="rb-field" htmlFor={id}>
      <span>{label}</span>
      <input
        id={id}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-errormessage={error ? id + "-error" : undefined}
        aria-describedby={error ? id + "-error" : hint ? id + "-hint" : undefined}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && (
        <small id={id + "-hint"} className="rb-muted">
          {hint}
        </small>
      )}
      {error && (
        <small id={id + "-error"} role="alert" className="rb-error" style={{ color: "#a51b17" }}>
          {error}
        </small>
      )}
    </label>
  );
}
