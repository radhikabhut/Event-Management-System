/**
 * components/ui/Badge.jsx — Status / Tag Badge
 */
const variants = {
  published:  'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  draft:      'bg-yellow-500/10  text-yellow-400  border-yellow-500/20',
  cancelled:  'bg-red-500/10     text-red-400     border-red-500/20',
  completed:  'bg-slate-500/10   text-slate-400   border-slate-500/20',
  confirmed:  'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  full:       'bg-red-500/10     text-red-400     border-red-500/20',
  default:    'bg-violet-500/10  text-violet-400  border-violet-500/20',
};

const Badge = ({ label, variant = 'default', className = '' }) => {
  const style = variants[variant] || variants.default;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style} ${className}`}>
      {label}
    </span>
  );
};

export default Badge;
