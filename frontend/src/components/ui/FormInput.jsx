/**
 * components/ui/FormInput.jsx — Reusable Form Input
 *
 * Why a shared input component?
 *   Login, Register, and future forms all share identical input styling.
 *   Centralising it means: change the design in one place, every form updates.
 *   Also wraps react-hook-form's register() and surfaces field errors inline.
 *
 * Props:
 *   id        — unique id for <label htmlFor> accessibility
 *   label     — visible label text
 *   type      — input type (text, email, password)
 *   register  — react-hook-form register() return value
 *   error     — react-hook-form FieldError object
 *   ...rest   — any other valid <input> attributes (placeholder, autoComplete…)
 */
const FormInput = ({ id, label, type = 'text', register, error, ...rest }) => {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-sm font-medium text-slate-300"
      >
        {label}
      </label>

      <input
        id={id}
        type={type}
        {...register}
        {...rest}
        className={`
          w-full px-4 py-3 rounded-xl
          bg-slate-800/60 border text-white text-sm
          placeholder:text-slate-500
          outline-none transition-all duration-200
          focus:ring-2 focus:ring-violet-500 focus:border-transparent
          ${error
            ? 'border-red-500/70 focus:ring-red-500'
            : 'border-slate-700/60 hover:border-slate-600'
          }
        `}
      />

      {/* Inline validation error */}
      {error && (
        <p className="text-xs text-red-400 flex items-center gap-1 mt-0.5">
          <span>⚠</span> {error.message}
        </p>
      )}
    </div>
  );
};

export default FormInput;
