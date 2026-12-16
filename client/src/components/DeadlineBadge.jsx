import { useEffect, useState } from 'react';
import { getDeadlineInfo } from '../utils/date.js';

const TONE_CLASS = {
  overdue: 'badge-danger',
  soon: 'badge-warning',
  done: 'badge-success',
  normal: 'badge-neutral',
};

export function DeadlineBadge({ deadline, status }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, 60000);

    return () => clearInterval(intervalId);
  }, []);

  const info = getDeadlineInfo(deadline, status, new Date(nowMs));
  const badgeClass = TONE_CLASS[info.tone] || 'badge-neutral';

  return <span className={`badge ${badgeClass}`}>{info.text}</span>;
}

export default DeadlineBadge;
