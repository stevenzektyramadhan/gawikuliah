export function SkeletonBox({ className = '', height = '1rem', width = '100%' }) {
  return (
    <div
      className={`skeleton-box ${className}`}
      style={{ height, width }}
      aria-hidden="true"
    />
  );
}

export function DashboardSkeleton({ label = 'Memuat ringkasan dashboard...' }) {
  return (
    <div aria-busy="true" aria-label={label}>
      <div className="stats-grid">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="card stat-card">
            <SkeletonBox width="55%" height="0.875rem" />
            <SkeletonBox width="40%" height="2rem" />
          </div>
        ))}
      </div>
      <div className="dashboard-sections">
        {[1, 2].map((col) => (
          <div key={col} className="card">
            <SkeletonBox width="45%" height="1.25rem" />
            <div className="simple-list" style={{ marginTop: 'var(--space-4)' }}>
              <SkeletonBox height="4.5rem" />
              <SkeletonBox height="4.5rem" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardGridSkeleton({
  count = 3,
  label = 'Memuat daftar mata kuliah...',
}) {
  return (
    <div className="grid-cards" aria-busy="true" aria-label={label}>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <SkeletonBox width="70%" height="1.25rem" />
          <SkeletonBox width="50%" height="0.875rem" />
          <SkeletonBox height="4.5rem" />
          <SkeletonBox width="100%" height="2.25rem" />
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ count = 3, label = 'Memuat daftar...' }) {
  return (
    <div className="task-list" aria-busy="true" aria-label={label}>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
            <SkeletonBox width="60%" height="1.25rem" />
            <SkeletonBox width="22%" height="1.25rem" />
          </div>
          <SkeletonBox width="85%" height="0.875rem" />
          <SkeletonBox width="45%" height="0.875rem" />
        </div>
      ))}
    </div>
  );
}

export function ScheduleSkeleton({ label = 'Memuat jadwal kuliah...' }) {
  return (
    <div
      className="schedule-desktop-grid"
      style={{ display: 'grid' }}
      aria-busy="true"
      aria-label={label}
    >
      {[1, 2, 3, 4, 5, 6, 7].map((day) => (
        <div key={day} className="schedule-col">
          <SkeletonBox width="65%" height="1.125rem" />
          <SkeletonBox height="5rem" />
          <SkeletonBox height="4rem" />
        </div>
      ))}
    </div>
  );
}
