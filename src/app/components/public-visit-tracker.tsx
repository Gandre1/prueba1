import { ReactNode, useEffect } from 'react';
import { useLocation } from 'react-router';
import { recordPublicVisit } from '../../services/publicService';

let visitRecordedInRuntime = false;
const VISIT_SESSION_KEY = 'fesc_public_visit_recorded';

export function PublicVisitTracker({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();

  useEffect(() => {
    if (visitRecordedInRuntime) return;
    visitRecordedInRuntime = true;

    try {
      if (sessionStorage.getItem(VISIT_SESSION_KEY)) return;
      sessionStorage.setItem(VISIT_SESSION_KEY, 'true');
    } catch {
      // The runtime flag still prevents duplicate tracking when storage is unavailable.
    }

    void recordPublicVisit(pathname).catch(() => undefined);
  }, [pathname]);

  return children;
}
