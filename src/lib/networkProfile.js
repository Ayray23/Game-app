const LOW_DATA_TYPES = new Set(['slow-2g', '2g']);
function connectionInfo() {
  if (typeof navigator === 'undefined') return { online: true, effectiveType: 'unknown', saveData: false, rtt: 0, downlink: 0 };
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  return {
    online: navigator.onLine !== false,
    effectiveType: connection?.effectiveType || 'unknown',
    saveData: Boolean(connection?.saveData),
    rtt: Number(connection?.rtt) || 0,
    downlink: Number(connection?.downlink) || 0,
  };
}
export function getNetworkProfile() {
  const info = connectionInfo();
  let tier = 'unknown';
  if (!info.online) tier = 'offline';
  else if (LOW_DATA_TYPES.has(info.effectiveType) || info.saveData || info.rtt > 1000 || (info.downlink > 0 && info.downlink < 0.15)) tier = 'constrained';
  else if (info.effectiveType === '3g' || info.rtt > 500 || (info.downlink > 0 && info.downlink < 0.75)) tier = 'limited';
  else if (info.effectiveType === '4g' || info.downlink >= 0.75) tier = 'good';
  return {
    ...info,
    tier,
    label: tier === 'offline' ? 'Offline' : tier === 'constrained' ? (info.effectiveType === 'slow-2g' ? 'Very slow network' : '2G · Low data') : tier === 'limited' ? '3G · Low data mode' : 'Online',
    // Do not use the uncompressed Socket.IO PCM voice relay on weak links.
    // Safari and Firefox do not report network quality ('unknown'); allow voice there.
    voiceRelayAllowed: info.online && (tier === 'good' || tier === 'unknown') && !info.saveData,
    audioBitrate: tier === 'constrained' ? 12000 : tier === 'limited' ? 18000 : 28000,
    requestTimeoutMs: tier === 'constrained' ? 25000 : tier === 'limited' ? 18000 : 12000,
    reconnectDelay: tier === 'constrained' ? 2500 : tier === 'limited' ? 1500 : 800,
    reconnectDelayMax: 15000,
    pingIntervalMs: tier === 'constrained' || tier === 'limited' || info.saveData ? 60000 : 30000,
  };
}
export function subscribeNetworkProfile(callback) {
  if (typeof window === 'undefined') return () => {};
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const update = () => callback(getNetworkProfile());
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  connection?.addEventListener?.('change', update);
  return () => {
    window.removeEventListener('online', update);
    window.removeEventListener('offline', update);
    connection?.removeEventListener?.('change', update);
  };
}
