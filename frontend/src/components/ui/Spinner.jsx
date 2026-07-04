/**
 * components/ui/Spinner.jsx — Reusable Loading Spinner
 */
const Spinner = ({ size = 'md', className = '' }) => {
  const sizes = { sm: 'w-5 h-5', md: 'w-8 h-8', lg: 'w-12 h-12' };
  return (
    <div className={`flex items-center justify-center ${className}`}>
      <div className={`${sizes[size]} border-[3px] border-violet-500/30 border-t-violet-500 rounded-full animate-spin`} />
    </div>
  );
};

export default Spinner;
