interface FilterBarProps {
  categories: string[];
  activeCategory?: string;
  onCategoryChange: (category: string) => void;
  merchants?: string[];
  activeMerchants?: string[];
  onToggleMerchant?: (merchant: string) => void;
  className?: string;
}

export default function FilterBar({
  categories,
  activeCategory,
  onCategoryChange,
  merchants = [],
  activeMerchants = [],
  onToggleMerchant,
  className = '',
}: FilterBarProps) {
  return (
    <div className={`flex flex-col gap-gutter-md ${className}`}>
      {/* Category chips */}
      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-gutter-sm">
          {categories.map((cat) => {
            const active = cat === activeCategory;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onCategoryChange(cat)}
                aria-pressed={active}
                className={`rounded-full px-3.5 py-1 font-label text-label-sm transition duration-state-change ease-state-change ${
                  active
                    ? 'bg-accent text-on-primary'
                    : 'border border-border bg-surface-secondary text-on-surface hover:bg-surface'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {/* Merchant filters */}
      {merchants.length > 0 && onToggleMerchant && (
        <div className="flex flex-wrap items-center gap-gutter-sm">
          {merchants.map((merchant) => {
            const active = activeMerchants.includes(merchant);
            return (
              <button
                key={merchant}
                type="button"
                onClick={() => onToggleMerchant(merchant)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1 font-label text-label-sm transition duration-state-change ease-state-change ${
                  active
                    ? 'bg-accent text-on-primary'
                    : 'border border-border bg-surface text-on-surface hover:bg-surface-secondary'
                }`}
              >
                {merchant}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
