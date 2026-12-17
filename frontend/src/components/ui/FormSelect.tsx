import React from 'react';

interface SelectOption {
  value: string | number;
  label: string;
}

interface FormSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  error?: string;
}

export const FormSelect: React.FC<FormSelectProps> = ({
  label,
  options,
  error,
  className = '',
  id,
  ...props
}) => {
  const selectId = id || label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={selectId}
        className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7]"
      >
        {label}
      </label>
      <select
        id={selectId}
        className={`w-full bg-white dark:bg-[#181D19] border ${
          error ? 'border-[#BD5148]' : 'border-[#E8E7DE] dark:border-[#2A322B]'
        } rounded-[8px] px-3.5 py-2 text-sm text-[#202720] dark:text-[#F0EFE7] focus:outline-none focus:border-[#174D32] transition ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <p className="text-xs text-[#BD5148]">{error}</p>}
    </div>
  );
};
