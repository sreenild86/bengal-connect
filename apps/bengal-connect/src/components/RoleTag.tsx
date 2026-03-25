const COLOR_HEX: Record<string, string> = {
  red: '#ef4444', orange: '#f97316', yellow: '#eab308', green: '#22c55e',
  teal: '#14b8a6', blue: '#3b82f6', purple: '#a855f7', pink: '#ec4899', gray: '#6b7280',
};

function hexToRgb(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return { r, g, b };
}

export function RoleTag({
  label,
  color,
  size = 'sm',
}: {
  label: string;
  color?: string; // color name from CustomRoles table
  size?: 'xs' | 'sm';
}) {
  const hex = COLOR_HEX[color ?? 'blue'] ?? COLOR_HEX.blue;
  const { r, g, b } = hexToRgb(hex);
  const bgStyle = { backgroundColor: `rgba(${r},${g},${b},0.12)`, borderColor: `rgba(${r},${g},${b},0.3)`, color: hex };

  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold border rounded-full leading-none ${size === 'xs' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-1'}`}
      style={bgStyle}
    >
      <span className="rounded-full shrink-0" style={{ width: size === 'xs' ? 5 : 6, height: size === 'xs' ? 5 : 6, backgroundColor: hex }} />
      {label}
    </span>
  );
}

export function AdminTag({ size = 'sm' }: { size?: 'xs' | 'sm' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold border rounded-full leading-none ${size === 'xs' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-1'}`}
      style={{ backgroundColor: 'rgba(168,85,247,0.12)', borderColor: 'rgba(168,85,247,0.3)', color: '#a855f7' }}
    >
      <span className="rounded-full shrink-0" style={{ width: size === 'xs' ? 5 : 6, height: size === 'xs' ? 5 : 6, backgroundColor: '#a855f7' }} />
      Admin
    </span>
  );
}
