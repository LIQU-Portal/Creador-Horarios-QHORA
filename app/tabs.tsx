export function Tabs<T extends string>({ label, items, current, onChange, className }: {
  label: string;
  items: readonly { id: T; label: string }[];
  current: T;
  onChange: (value: T) => void;
  className: string;
}) {
  return <div className={className} role="tablist" aria-label={label}>
    {items.map(({ id, label }, index) => <button key={id} id={`tab-${id}`} role="tab"
      aria-selected={current === id} aria-controls={`panel-${id}`} tabIndex={current === id ? 0 : -1}
      onClick={() => onChange(id)} onKeyDown={(event) => {
        const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        const next = items[(target + items.length) % items.length].id;
        onChange(next);
        document.getElementById(`tab-${next}`)?.focus();
      }}>{label}</button>)}
  </div>;
}
