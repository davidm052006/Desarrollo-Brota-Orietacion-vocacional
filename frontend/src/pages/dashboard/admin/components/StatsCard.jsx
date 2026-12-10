export default function StatsCard({ label, value }) {
  return (
    <div style={{
      background: 'var(--surface)', border: '1px solid var(--line)',
      borderRadius: 14, padding: 20,
      display: 'flex', flexDirection: 'column', gap: 12,
    }}>
      <div>
        <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{label}</div>
        <div className="font-display" style={{ fontWeight: 600, fontSize: 28, lineHeight: 1, marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      </div>
    </div>
  );
}
