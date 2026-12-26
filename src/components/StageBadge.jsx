const STAGE_CLASS = {
  Applied: 'badge badge-neutral',
  Screening: 'badge badge-info',
  Interview: 'badge badge-brand',
  Offer: 'badge badge-warning',
  Hired: 'badge badge-success',
  Archived: 'badge badge-danger',
  Open: 'badge badge-success',
  Paused: 'badge badge-warning',
  Closed: 'badge badge-neutral',
  Scheduled: 'badge badge-brand',
  Completed: 'badge badge-success',
};

export function StageBadge({ status }) {
  const cls = STAGE_CLASS[status] || 'badge badge-neutral';
  return <span className={cls}>{status}</span>;
}
