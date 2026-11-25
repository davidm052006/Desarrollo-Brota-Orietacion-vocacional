import React from 'react'

const variants = {
  primary: "bg-primary text-primary-ink hover:bg-primary-hover",
  secondary: "bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] hover:bg-[var(--surface)]",
  danger: "bg-red-500 text-white hover:bg-red-600",
  outline: "bg-transparent text-[var(--ink)] border border-[var(--line)] hover:bg-[var(--surface-2)]"
};

function Button({ children, onClick, type = "button", variant = "primary", className = "", disabled = false }) {
  const baseClasses = "inline-flex items-center justify-center gap-2 px-5 py-2.5 text-base font-semibold rounded-[var(--radius-md)] cursor-pointer transition-colors duration-150";
  const variantClass = variants[variant] || variants.primary;
  const disabledClass = disabled ? "opacity-50 cursor-not-allowed" : "";

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseClasses} ${variantClass} ${disabledClass} ${className}`}
    >
      {children}
    </button>
  )
}

export default Button
