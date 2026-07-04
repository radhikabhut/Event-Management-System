/**
 * components/ui/LoadingButton.jsx — Submit Button with Loading State
 *
 * Why a dedicated component?
 *   Every form submit needs the same pattern:
 *     - Disabled while loading (prevents double-submission)
 *     - Spinner + text change to give visual feedback
 *     - Consistent primary style across all forms
 *
 * Props:
 *   isLoading  — boolean, shows spinner and disables click
 *   children   — button label text
 *   ...rest    — any valid <button> attributes (type, onClick, className override)
 */
const LoadingButton = ({ isLoading, children, className = '', ...rest }) => {
  return (
    <button
      disabled={isLoading}
      className={`
        relative w-full py-3 px-6 rounded-xl font-semibold text-sm
        bg-gradient-to-r from-violet-600 to-indigo-600
        hover:from-violet-500 hover:to-indigo-500
        text-white transition-all duration-200
        shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40
        disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:from-violet-600 disabled:hover:to-indigo-600
        focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 focus:ring-offset-slate-900
        transform hover:scale-[1.01] active:scale-[0.99]
        ${className}
      `}
      {...rest}
    >
      {isLoading ? (
        <span className="flex items-center justify-center gap-2">
          <svg
            className="animate-spin h-4 w-4 text-white"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Processing…
        </span>
      ) : (
        children
      )}
    </button>
  );
};

export default LoadingButton;
