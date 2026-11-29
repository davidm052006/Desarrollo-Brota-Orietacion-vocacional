// ── Skeleton card ─────────────────────────────────────────────────────────────
export default function SkeletonCard() {
  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--line)',
        borderRadius: 16,
        padding: 16,
        boxShadow: 'var(--shadow)',
        display: 'flex',
        flexDirection: 'column',
        gap: 9,
      }}
      className="animate-pulse"
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 9,
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: 'var(--surface-2)',
            flexShrink: 0,
          }}
        />

        <div
          style={{
            height: 20,
            borderRadius: 999,
            background: 'var(--surface-2)',
            width: 90,
          }}
        />
      </div>

      <div
        style={{
          height: 15,
          borderRadius: 6,
          background: 'var(--surface-2)',
          width: '80%',
        }}
      />

      <div
        style={{
          height: 15,
          borderRadius: 6,
          background: 'var(--surface-2)',
          width: '55%',
        }}
      />

      <div
        style={{
          height: 12,
          borderRadius: 6,
          background: 'var(--surface-2)',
          width: '40%',
          marginTop: 6,
        }}
      />
    </div>
  );
}
