import Market,{MarketProvider} from "./Market";
import XoAlerts from "./hub/XoAlerts";
import "./hub/GameHubTheme.css";
import React from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import Mainmenu from './component/Mainmenu';
import NetworkStatus from './component/NetworkStatus';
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
export default function App() {
  return (
    <AuthProvider>
    <MarketProvider><XoAlerts/>
    <React.Suspense fallback={<main role="status">Loading…</main>}><NetworkStatus className="gh-network-global" hideOnHome /><Routes>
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
