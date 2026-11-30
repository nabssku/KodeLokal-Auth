"use client";

import * as React from "react";
import type {
  FieldErrors,
  FieldValues,
  UseFormRegister,
} from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CustomFieldDefinition } from "@/lib/custom-fields";

interface DynamicFieldRendererProps {
  fields: CustomFieldDefinition[];
  register: UseFormRegister<FieldValues>;
  errors: FieldErrors<FieldValues>;
  prefix?: string;
}

export function DynamicFieldRenderer({
  fields,
  register,
  errors,
  prefix = "",
}: DynamicFieldRendererProps) {
  const sorted = React.useMemo(
    () => [...fields].sort((a, b) => a.order - b.order),
    [fields],
  );

  if (sorted.length === 0) return null;

  return (
    <div className="space-y-4">
      {sorted.map((field) => {
        const fieldName = prefix ? `${prefix}.${field.key}` : field.key;
        const fieldError = prefix
          ? (errors[prefix] as Record<string, { message?: string }> | undefined)?.[
              field.key
            ]
          : (errors[field.key] as { message?: string } | undefined);

        if (field.type === "checkbox") {
          return (
            <div key={field.id} className="space-y-1.5">
              <label className="flex items-start gap-2.5 text-sm leading-snug text-foreground cursor-pointer">
                <Checkbox
                  id={`field-${field.key}`}
                  {...register(fieldName)}
                  className="mt-0.5"
                />
                <span>
                  {field.label}
                  {field.required ? (
                    <span className="ml-0.5 text-red-500">*</span>
                  ) : null}
                </span>
              </label>
              {field.helpText ? (
                <p className="pl-6 text-xs text-muted-foreground">
                  {field.helpText}
                </p>
              ) : null}
              {fieldError?.message ? (
                <p className="pl-6 text-xs text-red-500">{fieldError.message}</p>
              ) : null}
            </div>
          );
        }

        return (
          <div key={field.id} className="space-y-1.5">
            <Label htmlFor={`field-${field.key}`}>
              {field.label}
              {field.required ? (
                <span className="ml-0.5 text-red-500">*</span>
              ) : null}
            </Label>

            {field.type === "select" ? (
              <Select id={`field-${field.key}`} {...register(fieldName)}>
                <option value="">
                  {field.placeholder || `Pilih ${field.label.toLowerCase()}...`}
                </option>
                {(field.options ?? []).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            ) : field.type === "textarea" ? (
              <Textarea
                id={`field-${field.key}`}
                placeholder={field.placeholder}
                {...register(fieldName)}
              />
            ) : (
              <Input
                id={`field-${field.key}`}
                type={field.type}
                placeholder={field.placeholder}
                {...register(fieldName)}
              />
            )}

            {field.helpText ? (
              <p className="text-xs text-muted-foreground">{field.helpText}</p>
            ) : null}
            {fieldError?.message ? (
              <p className="text-xs text-red-500">{fieldError.message}</p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
