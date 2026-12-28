import { WORK_LOG } from '../../config/timeline';

/** Where each job starts typing. The first one has longer; the others share the rest evenly. */
export const jobStarts = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    i === 0
      ? WORK_LOG.firstJob
      : WORK_LOG.secondJob +
        ((i - 1) * (WORK_LOG.lastJob - WORK_LOG.secondJob)) / Math.max(1, count - 2)
  );
