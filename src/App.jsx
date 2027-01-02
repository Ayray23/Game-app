import Market,{MarketProvider} from "./Market";
import XoAlerts from "./hub/XoAlerts";
import "./hub/GameHubTheme.css";
import "./hub/GamePlayPolish.css";
import React from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import Mainmenu from './component/Mainmenu';
import NetworkStatus from './component/NetworkStatus';
import GameHubLoader from './component/GameHubLoader';
const Tictactoe = React.lazy(() => import('./pages/tictactoe'));
const TictactoeOnline = React.lazy(() => import('./pages/tictactoeonline'));
const TictactoeLocal = React.lazy(() => import('./pages/tictactoelocal'));
const Pool=React.lazy(()=>import('./pages/Pool'));
const ConnectFour = React.lazy(() => import('./pages/connectfour'));
import AuthPage from './pages/AuthPage';
import { AuthProvider } from './context/AuthContext';

const GameHost = React.lazy(()=>import('./hub/GameHost'));
const Hub = React.lazy(() => import('./hub/Hub'));
export default function App() {
  return (
    <AuthProvider>
    <MarketProvider><XoAlerts/>
    <React.Suspense fallback={<GameHubLoader label="Loading your games" />}><NetworkStatus className="gh-network-global" hideOnHome /><Routes>
      <Route path="/play/:gameId" element={<React.Suspense fallback={<GameHubLoader game="hub" />}><GameHost/></React.Suspense>}/>
      <Route path="/store" element={<Market/>}/>
      <Route path="/hub" element={<Hub />} />
      <Route path="/" element={<Mainmenu />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/signup" element={<AuthPage mode="signup" />} />
      <Route path="/tictactoe" element={<React.Suspense fallback={<GameHubLoader game="ttt" />}><Tictactoe /></React.Suspense>} />
      <Route path="/tictactoeonline" element={<React.Suspense fallback={<GameHubLoader game="ttt" />}><TictactoeOnline /></React.Suspense>} />
      <Route path="/tictactoelocal" element={<React.Suspense fallback={<GameHubLoader game="ttt" />}><TictactoeLocal /></React.Suspense>} />
      <Route path="/pool" element={<React.Suspense fallback={<GameHubLoader game="pool" />}><Pool /></React.Suspense>} />
      <Route path="/connect-four" element={<React.Suspense fallback={<GameHubLoader game="connect4" />}><ConnectFour /></React.Suspense>} />
      <Route path="*" element={<Mainmenu />} />
    </Routes></React.Suspense>
    </MarketProvider></AuthProvider>
  );
}
