import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register, loading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ orgName: '', name: '', email: '', password: '' });
  const [error, setError] = useState('');

  const set = (field) => (e) => setForm(p => ({ ...p, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed.';
      const fieldErrs = err.response?.data?.errors;
      setError(fieldErrs ? fieldErrs.map(e => e.message).join(' · ') : msg);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.panel} className="fade-in">
        <div style={styles.header}>
          <div style={styles.logo}>⬡</div>
          <h1 style={styles.title}>Create Workspace</h1>
          <p style={styles.subtitle}>Set up your ShieldX organization</p>
        </div>

        {error && <div className="alert alert-error" style={{ marginBottom: '20px' }}>{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div className="input-group">
            <label className="input-label">Organization Name</label>
            <input type="text" required className="input" placeholder="Acme Corp" value={form.orgName} onChange={set('orgName')} />
          </div>
          <div className="input-group">
            <label className="input-label">Your Name</label>
            <input type="text" required className="input" placeholder="Jane Doe" value={form.name} onChange={set('name')} />
          </div>
          <div className="input-group">
            <label className="input-label">Email</label>
            <input type="email" required className="input" placeholder="you@company.com" value={form.email} onChange={set('email')} />
          </div>
          <div className="input-group">
            <label className="input-label">Password</label>
            <input type="password" required minLength={8} className="input" placeholder="Min. 8 characters" value={form.password} onChange={set('password')} />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
            {loading ? <><div className="spinner spinner-sm" /> Creating...</> : 'Create Workspace'}
          </button>
        </form>

        <p style={styles.foot}>
          Have an account? <Link to="/login">Sign in</Link>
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
    width: '100%', maxWidth: '420px',
    background: 'var(--bg2)', border: '1px solid var(--border)',
    borderRadius: '12px', padding: '40px',
  },
  header: { textAlign: 'center', marginBottom: '32px' },
  logo: { fontSize: '36px', color: 'var(--accent)', marginBottom: '10px' },
  title: { fontFamily: 'var(--font-mono)', fontSize: '22px', marginBottom: '6px' },
  subtitle: { color: 'var(--muted)', fontSize: '14px' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px' },
  foot: { textAlign: 'center', marginTop: '24px', fontSize: '13px', color: 'var(--muted)' },
};
