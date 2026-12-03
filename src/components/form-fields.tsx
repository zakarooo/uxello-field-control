import type { ReactNode } from "react";
import { AlertCircle, Save } from "lucide-react";
import { Button, Field, Input, LinkButton, Select, Textarea } from "@/components/ui";

export type Option = { value: string; label: string };

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-5 flex items-start gap-2 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

export function SuccessNotice({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div className="mb-5 rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm font-medium text-success-700">
      {message}
    </div>
  );
}

export function TextField({
  label,
  name,
  defaultValue,
  placeholder,
  required = false,
  type = "text",
  hint,
  className,
  inputMode,
}: {
  label: string;
  name: string;
  defaultValue?: string | number | null;
  placeholder?: string;
  required?: boolean;
  type?: string;
  hint?: string;
  className?: string;
  inputMode?: "text" | "numeric" | "tel" | "email" | "url";
}) {
  return (
    <Field label={label} htmlFor={name} hint={hint} className={className}>
      <Input
        id={name}
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        required={required}
        inputMode={inputMode}
      />
    </Field>
  );
}

export function SelectField({
  label,
  name,
  options,
  defaultValue,
  required = false,
  hint,
  className,
  disabled,
}: {
  label: string;
  name: string;
  options: Option[];
  defaultValue?: string | null;
  required?: boolean;
  hint?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <Field label={label} htmlFor={name} hint={hint} className={className}>
      <Select
        id={name}
        name={name}
        defaultValue={defaultValue ?? ""}
        required={required}
        disabled={disabled}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function TextAreaField({
  label,
  name,
  defaultValue,
  placeholder,
  required = false,
  rows = 3,
  hint,
  className,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  placeholder?: string;
  required?: boolean;
  rows?: number;
  hint?: string;
  className?: string;
}) {
  return (
    <Field label={label} htmlFor={name} hint={hint} className={className}>
      <Textarea
        id={name}
        name={name}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        required={required}
        rows={rows}
      />
    </Field>
  );
}

export function FormActions({
  cancelHref,
  submitLabel = "Enregistrer",
  extra,
}: {
  cancelHref: string;
  submitLabel?: string;
  extra?: ReactNode;
}) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
      <Button type="submit">
        <Save className="size-4" aria-hidden="true" />
        {submitLabel}
      </Button>
      <LinkButton href={cancelHref} variant="secondary">
        Annuler
      </LinkButton>
      {extra}
    </div>
  );
}
