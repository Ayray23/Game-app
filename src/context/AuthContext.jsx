import {syncPlayer} from '../lib/playerApi';
import GameHubLoader from '../component/GameHubLoader';
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { auth, db, loadFirebaseModule } from "../firebase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function initFirebaseAuth() {
      if (!auth || !db) {
        setLoading(false);
        return;
      }

      try {
        const [authMod, firestoreMod] = await Promise.all([
          loadFirebaseModule("firebase/auth"),
          loadFirebaseModule("firebase/firestore"),
        ]);

        if (!authMod || !firestoreMod || !active) return;

        const { onAuthStateChanged } = authMod;
        const { doc, onSnapshot, runTransaction, serverTimestamp } = firestoreMod;

        let stopSync=()=>{};
        let stopProfile = () => {};
        const stopAuth = onAuthStateChanged(auth, (nextUser) => {
          if (!active) return;
          stopProfile();
          stopSync();
          // Restore cloud progress in the background; never block entering the hub on this request.
          stopSync=syncPlayer(nextUser,()=>{});
          stopProfile = () => {};
          setUser(nextUser);
          setProfile(null);

          if (!nextUser) {
            setProfile(null);
            setLoading(false);
            return;
          }

          const ref = doc(db, "players", nextUser.uid);
          stopProfile = onSnapshot(ref, async (snap) => {
            if (!active) return;
            if (snap.exists()) {
              setProfile(snap.data());
            } else {
              const fallback = {
                uid: nextUser.uid,
                username: nextUser.displayName || nextUser.email?.split("@")[0] || "Player",
                email: nextUser.email || "",
                avatar: (nextUser.displayName || nextUser.email || "P").slice(0, 1).toUpperCase(),
                totalGames: 0, wins: 0, losses: 0, draws: 0, points: 0,
                createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
              };
              try{await runTransaction(db,async tx=>{if(!(await tx.get(ref)).exists)tx.set(ref,fallback);});}
              catch{if(active)setLoading(false);}
              if(active)setProfile(fallback);
            }
            setLoading(false);
          }, () => {
            if (active) setLoading(false);
          });
        });

        return () => {
          active = false;
          stopProfile();
          stopSync();
          stopAuth();
        };
      } catch (error) {
        console.warn('Firebase auth is unavailable in this build.', error);
        setLoading(false);
        return undefined;
      }
    }

    const cleanup = initFirebaseAuth();
    return () => {
      active = false;
      void cleanup.then(stop => stop?.());
    };
  }, []);

  const value = useMemo(() => ({
    user, profile, loading,
    logout: () => (auth ? loadFirebaseModule("firebase/auth").then((mod) => mod ? mod.signOut(auth) : undefined).catch(() => undefined) : Promise.resolve()),
  }), [user, profile, loading]);

  return <AuthContext.Provider value={value}>{user && loading ? <GameHubLoader /> : <React.Fragment key={user?.uid||"guest"}>{children}</React.Fragment>}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
