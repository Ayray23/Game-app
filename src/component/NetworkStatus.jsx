import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getNetworkProfile, subscribeNetworkProfile } from '../lib/networkProfile';

export default function NetworkStatus({ className = '', hideOnHome = false }) {
  const location = useLocation();
  const [profile, setProfile] = useState(getNetworkProfile);
  useEffect(() => subscribeNetworkProfile(setProfile), []);
  if ((hideOnHome && location.pathname === '/') || profile.tier === 'good' || profile.tier === 'unknown') return null;
  return (
    <span className={'gh-network-pill gh-network-' + profile.tier + (className ? ' ' + className : '')}
      role="status" aria-live="polite" title="GameHub adjusts data use to protect gameplay">
      <i aria-hidden="true" />
      {profile.label}
    </span>
  );
}
