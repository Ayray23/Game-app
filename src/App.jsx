import Market,{MarketProvider} from "./Market";
import XoAlerts from "./hub/XoAlerts";
import React from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import Mainmenu from './component/Mainmenu';
const Tictactoe = React.lazy(() => import('./pages/tictactoe'));
const Hexafall = React.lazy(() => import('./pages/hexafall'));
const TictactoeOnline = React.lazy(() => import('./pages/tictactoeonline'));
const TictactoeLocal = React.lazy(() => import('./pages/tictactoelocal'));
const Pool=React.lazy(()=>import('./pages/Pool'));
const ConnectFour = React.lazy(() => import('./pages/connectfour'));
const Wordquiz = React.lazy(() => import('./pages/wordquiz'));
import AuthPage from './pages/AuthPage';
import { AuthProvider, useAuth } from './context/AuthContext';

const GameHost = React.lazy(()=>import('./hub/GameHost'));
const Hub = React.lazy(() => import('./hub/Hub'));
function MessagesShortcut() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user || location.pathname === '/hub' || ['/login', '/signup'].includes(location.pathname)) return null;
  return (
    <Link
      to="/hub?tab=Messages"
      target="_blank"
      rel="noreferrer"
      aria-label="Open GameHub private messages in a new tab"
      style={{
        position: 'fixed', right: 16, bottom: 18, zIndex: 1000,
        display: 'inline-flex', alignItems: 'center', gap: 8,
        padding: '12px 16px', borderRadius: 999,
        background: '#172b4d', color: '#fff', textDecoration: 'none',
        border: '1px solid #49658e', boxShadow: '0 8px 28px #0005',
        font: '600 14px system-ui',
      }}
    >
      <span aria-hidden="true">✉</span> Messages
    </Link>
  );
}

export default function App() {
  return (
    <AuthProvider>
    <MarketProvider><XoAlerts/><MessagesShortcut/>
    <React.Suspense fallback={<main role="status">Loading…</main>}><Routes>
      <Route path="/play/:gameId" element={<GameHost/>}/>
      <Route path="/store" element={<Market/>}/>
      <Route path="/hub" element={<Hub />} />
      <Route path="/" element={<Mainmenu />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/signup" element={<AuthPage mode="signup" />} />
      <Route path="/tictactoe" element={<Tictactoe />} />
      <Route path="/tictactoeonline" element={<TictactoeOnline />} />
      <Route path="/tictactoelocal" element={<TictactoeLocal />} />
      <Route path="/pool" element={<Pool />} />
      <Route path="/connect-four" element={<ConnectFour />} />
      <Route path="/hexa-fall" element={<Hexafall />} />
      <Route path="/wordquiz" element={<Wordquiz />} />
      <Route path="*" element={<Mainmenu />} />
    </Routes></React.Suspense>
    </MarketProvider></AuthProvider>
  );
}
