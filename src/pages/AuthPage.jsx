import {usernameLogin,refreshLoginName} from '../lib/playerApi';
import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { auth, db, firebaseConfigured, loadFirebaseModule } from "../firebase";
import { useAuth } from "../context/AuthContext";

export default function AuthPage({ mode = "login" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading } = useAuth();
  const [form, setForm] = useState({ username: "", email: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [visible,setVisible] = useState(false);
  const isSignup = mode === "signup";

  useEffect(() => {
    if (!loading && user && !busy) navigate(location.state?.from || "/", { replace: true });
  }, [user, loading, busy, navigate, location.state]);

  const change = (e) => setForm((v) => ({ ...v, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (isSignup && form.username.trim().length < 2) return setError("Choose a username with at least 2 characters.");
    if (form.password.length < 6) return setError("Password must contain at least 6 characters.");
    if (isSignup && form.password !== form.confirm) return setError("Passwords do not match.");
    setBusy(true);
    try {
      const [authMod, firestoreMod] = await Promise.all([
        loadFirebaseModule("firebase/auth"),
        loadFirebaseModule("firebase/firestore"),
      ]);
      if (!authMod || !firestoreMod) {
        setError("Firebase authentication is unavailable in this environment.");
        return;
      }
      const {
        createUserWithEmailAndPassword,
        signInWithEmailAndPassword,
        updateProfile,
      } = authMod;
      const { doc, runTransaction, serverTimestamp } = firestoreMod;

      await authMod.setPersistence(auth,authMod.browserLocalPersistence);
      if (isSignup) {
        const cred = await createUserWithEmailAndPassword(auth, form.email.trim(), form.password);
        const username = form.username.trim().slice(0, 20);
        void authMod.sendEmailVerification(cred.user).catch(()=>{});
        await updateProfile(cred.user, { displayName: username });
        void refreshLoginName(cred.user).catch(()=>{});
        const ref=doc(db,'players',cred.user.uid);
        await runTransaction(db,async tx=>{
          const old=await tx.get(ref);
          const changes={username,avatar:username.slice(0,1).toUpperCase(),updatedAt:serverTimestamp()};
          if(old.exists())tx.update(ref,changes);
          else tx.set(ref,{...changes,uid:cred.user.uid,email:cred.user.email||'',createdAt:serverTimestamp(),totalGames:0,wins:0,losses:0,draws:0,points:0});
        });
      } else {
        const login=form.email.trim();
        if (login.indexOf('@')>0) {
          const cred=await signInWithEmailAndPassword(auth,login,form.password);
          void refreshLoginName(cred.user).catch(()=>{});
        }
        else await authMod.signInWithCustomToken(auth,await usernameLogin(login,form.password));
      }
      if(window.location.pathname===location.pathname)navigate(location.state?.from || "/");
    } catch (err) {
      const code = err?.code || "";
      const messages = {
        "auth/email-already-in-use": "That email is already registered.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/invalid-credential": form.email.trim().indexOf('@')>0
          ? "That email and password didn’t match. Use Forgot password to reset it."
          : "We couldn’t sign you in with that username. Try your registered email and password instead.",
        "auth/user-not-found": "Check your login and password.",
        "auth/wrong-password": "Check your login and password.",
        "auth/invalid-api-key": "Sign-in is misconfigured. Refresh the app and try again.",
        "auth/operation-not-allowed": "This sign-in method is unavailable.",
        "auth/user-disabled": "This account is disabled.",
        "username-unavailable": "Username login is unavailable. Try your email instead.",
        "auth/weak-password": "Use a stronger password.",
        "auth/too-many-requests": "Too many attempts. Try again later.",
        "auth/network-request-failed": "Network error. Check your connection.",
      };
      setError(messages[code] || "Sign-in could not finish. Please retry. " + (code || "Check your connection."));
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (form.email.trim().indexOf('@')<=0) return setError("Enter your email address to reset your password.");
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const authMod = await loadFirebaseModule("firebase/auth");
      if (!authMod) {
        setError("Password reset is unavailable because Firebase auth is not loaded.");
        return;
      }
      await authMod.sendPasswordResetEmail(auth, form.email.trim());
      setNotice("Password reset email sent. Check your inbox.");
    } catch (err) {
      setError(err?.code === "auth/user-not-found" ? "No account exists for that email." : "Unable to send the reset email.");
    } finally {
      setBusy(false);
    }
  };

  if (!firebaseConfigured) {
    return <main className="auth-page"><section className="auth-card">
      <Link to="/" className="auth-brand"><span>⌁</span><b>GameHub</b></Link>
      <div className="auth-heading">
        <span className="eyebrow">FIREBASE SETUP REQUIRED</span>
        <h1>Authentication is not configured yet</h1>
        <p>Add the VITE_FIREBASE_* environment variables to the project and redeploy. Guest mode is still available.</p>
      </div>
      <Link className="auth-submit" style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }} to="/">Continue as guest</Link>
    </section></main>;
  }

  return <main className="auth-page">
    <div className="auth-glow auth-glow-a" />
    <div className="auth-glow auth-glow-b" />
    <section className="auth-card">
      <Link to="/" className="auth-brand"><span>⌁</span><b>GameHub</b></Link>
      <div className="auth-heading">
        <span className="eyebrow">PLAY · CONNECT · COMPETE</span>
        <h1>{isSignup ? "Create your account" : "Welcome back"}</h1>
        <p>{isSignup ? "Create your player identity and start building your record." : "Sign in to keep your stats, scores and match history."}</p>
      </div>
      <form onSubmit={submit} className="auth-form">
        {isSignup && <label>Username<input name="username" value={form.username} onChange={change} maxLength={20} autoComplete="username" placeholder="Your gamer name" required /></label>}
        <label>{isSignup?"Email":"Email or username"}<input name="email" type={isSignup?"email":"text"} value={form.email} onChange={change} autoComplete={isSignup?"email":"username"} autoCapitalize="none" spellCheck={false} placeholder={isSignup?"you@example.com":"Email or @username"} required /></label>
        <label>Password<input name="password" type={visible ? "text" : "password"} value={form.password} onChange={change} autoComplete={isSignup ? "new-password" : "current-password"} placeholder="••••••••" required /></label>
        {isSignup && <label>Confirm password<input name="confirm" type={visible ? "text" : "password"} value={form.confirm} onChange={change} autoComplete="new-password" placeholder="••••••••" required /></label>}
        <button type="button" className="auth-link-btn" aria-pressed={visible} onClick={()=>setVisible(!visible)}>{visible ? "Hide" : "Show"} password</button>
        <small>You’ll stay signed in on this device. Log out if you share it.</small>
        {error && <div role="alert" className="auth-error">{error}</div>}
        {!isSignup && error && form.email.trim().indexOf('@')<=0 && <button type="button" className="auth-link-btn" onClick={e=>{
          const field=e.currentTarget.form.elements.namedItem('email');
          setForm(previous=>({...previous,email:''}));setError('');field.focus();
        }}>Use email instead</button>}
        {notice && <div className="auth-notice">{notice}</div>}
        <button className="auth-submit" disabled={busy}>{busy ? "Please wait…" : isSignup ? "Create account →" : "Sign in →"}</button>
      </form>
      {import.meta.env.VITE_GOOGLE_SIGN_IN === 'true' && <button className="secondary-btn" disabled={busy} onClick={async()=>{
        setBusy(true);
        try {const mod=await loadFirebaseModule('firebase/auth');await mod.setPersistence(auth,mod.browserLocalPersistence);await mod.signInWithPopup(auth,new mod.GoogleAuthProvider());}
        catch {setError('Google sign-in did not finish. Try again.');} finally {setBusy(false);}
      }}>Continue with Google</button>}
      {!isSignup && <button className="auth-link-btn" onClick={reset} disabled={busy}>Forgot password?</button>}
      <div className="auth-switch">{isSignup ? "Already have an account?" : "New to GameHub?"} <Link to={isSignup ? "/login" : "/signup"}>{isSignup ? "Sign in" : "Create account"}</Link></div>
      <Link to="/" className="auth-guest">Continue as guest</Link>
    </section>
  </main>;
}
