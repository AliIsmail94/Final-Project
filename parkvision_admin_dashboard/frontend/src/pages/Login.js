import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import Banner from '../components/Banner';
import { useAuth } from '../context/AuthContext';
import '../styles/Login.css';

// Screen 09 · Admin log in. Only parking administrators can open the dashboard.
const Login = () => {
  const { admin, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState(false);
  const [offline, setOffline] = useState(false);
  const [touched, setTouched] = useState({ username: false, password: false });
  const [loading, setLoading] = useState(false);

  const missing = {
    username: !form.username.trim() ? 'Enter your e-mail' : '',
    password: !form.password ? 'Enter your password' : '',
  };
  const blur = (e) => setTouched((t) => ({ ...t, [e.target.name]: true }));

  if (admin) return <Navigate to="/" replace />;

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError(false);
    setOffline(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ username: true, password: true });
    if (missing.username || missing.password) return;
    setLoading(true);
    let ok = false;
    try {
      ok = await login(form.username, form.password);
    } catch {
      setLoading(false);
      setOffline(true);
      return;
    }
    if (ok) {
      navigate('/', { replace: true });
    } else {
      setLoading(false);
      setError(true);
    }
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit} noValidate>
        <div className="login-brand">
          <Logo size={36} />
          <div>
            <div className="login-brand-name">ParkVision AI</div>
            <div className="login-brand-sub">Admin dashboard</div>
          </div>
        </div>

        <h1 className="login-title">Sign in to manage the gate</h1>

        {offline && <Banner tone="error">Cannot reach the server. Check that the API is running and try again.</Banner>}
        {error && <Banner tone="error">Incorrect e-mail or password. Please try again.</Banner>}

        <label className="field">
          <span className="field-label">E-mail</span>
          <input
            name="username"
            type="email"
            autoComplete="email"
            autoFocus
            value={form.username}
            onChange={handleChange}
            onBlur={blur}
            aria-required="true"
            aria-invalid={error || (touched.username && !!missing.username)}
            aria-describedby={touched.username && missing.username ? 'username-error' : undefined}
            className={error || (touched.username && missing.username) ? 'input input-error' : 'input'}
          />
          {touched.username && missing.username && (
            <span className="field-error" id="username-error">{missing.username}</span>
          )}
        </label>

        <label className="field">
          <span className="field-label">Password</span>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={form.password}
            onChange={handleChange}
            onBlur={blur}
            aria-required="true"
            aria-invalid={error || (touched.password && !!missing.password)}
            aria-describedby={touched.password && missing.password ? 'password-error' : undefined}
            className={error || (touched.password && missing.password) ? 'input input-error' : 'input'}
          />
          {touched.password && missing.password && (
            <span className="field-error" id="password-error">{missing.password}</span>
          )}
          {error && <span className="field-error">Check your e-mail and password and try again</span>}
        </label>

        <button type="submit" className="btn btn-primary btn-block" disabled={loading} aria-busy={loading}>
          {loading ? 'Signing in…' : 'Log in'}
        </button>

        <p className="login-note">Access is limited to parking administrators.</p>
      </form>
    </div>
  );
};

export default Login;
