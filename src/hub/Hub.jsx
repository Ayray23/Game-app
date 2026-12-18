import React from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';

// Keep old /hub links working, but send players to the original GameHub home.
// Social tools now open inside the main dashboard instead of a separate workspace.
export default function Hub() {
  const [params] = useSearchParams();
  const requested = params.get('tab');
  const tab = ['Players', 'Friends', 'Messages', 'Notifications'].includes(requested)
    ? requested
    : 'Players';
  return <Navigate to={`/?social=${tab}`} replace />;
}
