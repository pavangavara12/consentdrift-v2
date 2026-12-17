import React from 'react';

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helper?: string;
}

export const FormInput: React.FC<FormInputProps> = ({
  label,
  error,
  helper,
  className = '',
  id,
  ...props
}) => {
  const inputId = id || label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7]"
      >
        {label}
      </label>
      <input
        id={inputId}
        className={`w-full bg-white dark:bg-[#181D19] border ${
          error ? 'border-[#BD5148]' : 'border-[#E8E7DE] dark:border-[#2A322B]'
        } rounded-[8px] px-3.5 py-2 text-sm text-[#202720] dark:text-[#F0EFE7] placeholder-[#777F76] focus:outline-none focus:border-[#174D32] transition ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-[#BD5148]">{error}</p>}
      {!error && helper && <p className="text-xs text-[#777F76]">{helper}</p>}
    </div>
  );
};
