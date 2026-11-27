import React from "react";

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className = "",
}: FormFieldProps) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex items-center justify-between">
        <label
          htmlFor={htmlFor}
          className="block text-xs sm:text-sm font-medium text-slate-800"
        >
          {label}
          {required && <span className="ml-0.5 text-rose-600">*</span>}
        </label>
        {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
      </div>

      {children}

      {error ? (
        <p className="text-xs text-rose-600 font-medium">{error}</p>
      ) : null}
    </div>
  );
}

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = "", error, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={`h-9 w-full rounded-lg border px-3 text-xs sm:text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-1 ${
          error
            ? "border-rose-400 bg-rose-50/30 focus:border-rose-600 focus:ring-rose-600"
            : "border-slate-300 bg-white focus:border-slate-900 focus:ring-slate-900"
        } ${className}`}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className = "", error, children, ...props }, ref) => {
    return (
      <select
        ref={ref}
        className={`h-9 w-full rounded-lg border px-2.5 text-xs sm:text-sm text-slate-800 shadow-2xs transition-colors focus:outline-none focus:ring-1 ${
          error
            ? "border-rose-400 bg-rose-50/30 focus:border-rose-600 focus:ring-rose-600"
            : "border-slate-300 bg-white focus:border-slate-900 focus:ring-slate-900"
        } ${className}`}
        {...props}
      >
        {children}
      </select>
    );
  }
);
Select.displayName = "Select";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className = "", error, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={`w-full rounded-lg border p-3 text-xs sm:text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-1 ${
          error
            ? "border-rose-400 bg-rose-50/30 focus:border-rose-600 focus:ring-rose-600"
            : "border-slate-300 bg-white focus:border-slate-900 focus:ring-slate-900"
        } ${className}`}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";
