import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login, loading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await login(form.email, form.password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please try again.');
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.panel} className="fade-in">
        <div style={styles.header}>
          <div style={styles.logo}>⬡</div>
          <h1 style={styles.title}>ShieldX</h1>
          <p style={styles.subtitle}>Sign in to your workspace</p>
        </div>

        {error && <div className="alert alert-error" style={{ marginBottom: '20px' }}>{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div className="input-group">
            <label className="input-label">Email</label>
            <input
              type="email" required
              className="input"
              placeholder="you@company.com"
              value={form.email}
              onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
            />
          </div>
          <div className="input-group">
            <label className="input-label">Password</label>
            <input
              type="password" required
              className="input"
              placeholder="••••••••"
              value={form.password}
              onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
            {loading ? <><div className="spinner spinner-sm" /> Signing in...</> : 'Sign In'}
          </button>
        </form>

        <p style={styles.foot}>
          No account? <Link to="/register">Create workspace</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--bg)',
    backgroundImage: 'radial-gradient(ellipse at 50% 0%, rgba(0,212,170,0.07) 0%, transparent 70%)',
    padding: '20px',
  },
  panel: {
    width: '100%', maxWidth: '400px',
    background: 'var(--bg2)', border: '1px solid var(--border)',
    borderRadius: '12px', padding: '40px',
  },
  header: { textAlign: 'center', marginBottom: '32px' },
  logo: { fontSize: '36px', color: 'var(--accent)', marginBottom: '10px' },
  title: { fontFamily: 'var(--font-mono)', fontSize: '24px', marginBottom: '6px' },
  subtitle: { color: 'var(--muted)', fontSize: '14px' },
  form: { display: 'flex', flexDirection: 'column', gap: '18px' },
  foot: { textAlign: 'center', marginTop: '24px', fontSize: '13px', color: 'var(--muted)' },
};
