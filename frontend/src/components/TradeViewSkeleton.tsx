import React from 'react';

const ROW_CLASS_NAME = 'trade-skeleton-row';

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    width: '100%',
  },
  row: {
    height: '3.25rem',
    borderRadius: '8px',
    border: '1px solid var(--border)',
    background: 'var(--bg-card)',
  },
};

export interface TradeViewSkeletonProps {
  rows?: number;
  label?: string;
}

/**
 * Loading placeholder for `TradeView`'s offer list, matching the visual
 * style of `GalaxyMapSkeleton` while offers are fetching.
 */
export function TradeViewSkeleton({ rows = 3, label = 'Loading offers…' }: TradeViewSkeletonProps) {
  return (
    <div
      style={styles.container}
      role="status"
      aria-label={label}
      data-testid="trade-view-skeleton"
    >
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={ROW_CLASS_NAME} style={styles.row} aria-hidden="true" />
      ))}
    </div>
  );
}
