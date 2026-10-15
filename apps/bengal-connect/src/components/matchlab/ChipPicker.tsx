import { cn } from '@project/components/lib/utils';

export default function ChipPicker({ options, value, onChange, max }: {
  options: readonly string[]; value: string[]; onChange: (v: string[]) => void; max?: number;
}) {
  const toggle = (o: string) => {
    if (value.includes(o)) onChange(value.filter(v => v !== o));
    else if (!max || value.length < max) onChange([...value, o]);
  };
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(o => (
        <button
          key={o} type="button" onClick={() => toggle(o)}
          className={cn(
            'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
            value.includes(o) ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-muted-foreground border-border hover:border-primary/50',
          )}
        >
          {o}
        </button>
      ))}
    </div>
  );
}
