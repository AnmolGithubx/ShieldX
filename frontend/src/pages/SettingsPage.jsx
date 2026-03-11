import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { orgAPI } from '../services/api';

const PLANS = [
  { id: 'free', label: 'Free', price: '$0/mo', features: ['1,000 comments/month', 'Basic moderation', '1 team member'] },
  { id: 'pro', label: 'Pro', price: '$49/mo', features: ['50,000 comments/month', 'Advanced AI moderation', '10 team members', 'Priority support'] },
  { id: 'enterprise', label: 'Enterprise', price: '$199/mo', features: ['Unlimited comments', 'Custom AI models', 'Unlimited seats', 'SLA guarantee'] },
];

export default function SettingsPage() {
  const { user, org } = useAuth();
  const [settings, setSettings] = useState({
    toxicityThreshold: org?.settings?.toxicityThreshold ?? 0.7,
    autoban: org?.settings?.autoban ?? false,
    notifyEmail: org?.settings?.notifyEmail ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [upgrading, setUpgrading] = useState(null);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const canEdit = ['owner', 'admin'].includes(user?.role);

  const saveSettings = async (e) => {
    e.preventDefault();
    setSaving(true); setError(''); setSuccess('');
    try {
      await orgAPI.updateSettings({ settings });
      setSuccess('Settings saved successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const upgradePlan = async (planId) => {
    if (planId === org?.plan) return;
    setUpgrading(planId); setError(''); setSuccess('');
    try {
      await orgAPI.upgrade(planId);
      setSuccess(`Plan changed to ${planId}. Page will refresh.`);
      setTimeout(() => window.location.reload(), 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Plan change failed.');
    } finally {
      setUpgrading(null);
    }
  };

  return (
    <div style={styles.page} className="fade-in">
      <h2 style={styles.title}>Settings</h2>

      {success && <div className="alert alert-success">{success}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {/* Org info */}
      <div className="card">
        <h3 style={styles.sectionTitle}>Organization</h3>
        <div style={styles.infoGrid}>
          <InfoRow label="Name" value={org?.name} />
          <InfoRow label="Slug" value={org?.slug} mono />
          <InfoRow label="Plan" value={<span className={`badge badge-${org?.plan === 'free' ? 'pending' : 'approved'}`}>{org?.plan}</span>} />
          <InfoRow label="Your Role" value={<span className={`badge badge-${user?.role === 'owner' ? 'approved' : 'pending'}`}>{user?.role}</span>} />
        </div>
      </div>

      {/* API Key */}
      <div className="card">
        <h3 style={styles.sectionTitle}>API Key</h3>
        <p style={{ color: 'var(--muted)', fontSize: '13px', marginBottom: '12px' }}>
          Use this key to ingest comments from your platform via the API.
        </p>
        <div style={styles.apiKey}>
          <code style={styles.apiKeyCode}>{org?.apiKey || '—'}</code>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => { navigator.clipboard.writeText(org?.apiKey || ''); }}
          >Copy</button>
        </div>
        <p style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '8px' }}>
          Send as <code>X-API-Key</code> header to <code>POST /api/comments/ingest</code>
        </p>
      </div>

      {/* Moderation settings */}
      <div className="card">
        <h3 style={styles.sectionTitle}>Moderation Settings</h3>
        <form onSubmit={saveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="input-group">
            <label className="input-label">Toxicity Threshold ({Math.round(settings.toxicityThreshold * 100)}%)</label>
            <input
              type="range" min="0" max="1" step="0.05"
              value={settings.toxicityThreshold}
              disabled={!canEdit}
              onChange={e => setSettings(p => ({ ...p, toxicityThreshold: parseFloat(e.target.value) }))}
              style={{ accentColor: 'var(--accent)', cursor: 'pointer' }}
            />
            <p style={{ fontSize: '12px', color: 'var(--muted)' }}>
              Comments with toxicity ≥ this threshold are automatically flagged.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <input
              type="checkbox" id="autoban"
              checked={settings.autoban}
              disabled={!canEdit}
              onChange={e => setSettings(p => ({ ...p, autoban: e.target.checked }))}
              style={{ width: '16px', height: '16px', accentColor: 'var(--accent)' }}
            />
            <label htmlFor="autoban" style={{ fontSize: '14px' }}>
              Auto-ban offenders with <strong>critical</strong> risk score
            </label>
          </div>

          <div className="input-group">
            <label className="input-label">Alert Email</label>
            <input
              type="email" className="input"
              placeholder="alerts@yourcompany.com"
              value={settings.notifyEmail}
              disabled={!canEdit}
              onChange={e => setSettings(p => ({ ...p, notifyEmail: e.target.value }))}
            />
          </div>

          {canEdit && (
            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? <><div className="spinner spinner-sm" /> Saving...</> : 'Save Settings'}
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Plan selection */}
      <div className="card">
        <h3 style={styles.sectionTitle}>Subscription Plan</h3>
        <div style={styles.planGrid}>
          {PLANS.map(plan => (
            <div
              key={plan.id}
              style={{
                ...styles.planCard,
                ...(org?.plan === plan.id ? styles.planCardActive : {}),
              }}
            >
              <div style={styles.planHeader}>
                <span style={styles.planName}>{plan.label}</span>
                <span style={styles.planPrice}>{plan.price}</span>
              </div>
              <ul style={styles.planFeatures}>
                {plan.features.map(f => <li key={f} style={styles.planFeature}>✓ {f}</li>)}
              </ul>
              {canEdit && (
                <button
                  className={`btn btn-sm ${org?.plan === plan.id ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ width: '100%', justifyContent: 'center', marginTop: '16px' }}
                  disabled={org?.plan === plan.id || upgrading !== null}
                  onClick={() => upgradePlan(plan.id)}
                >
                  {upgrading === plan.id ? '...' : org?.plan === plan.id ? 'Current Plan' : 'Switch'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const InfoRow = ({ label, value, mono }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
    <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', color: 'var(--muted)', letterSpacing: '0.08em' }}>{label}</span>
    <span style={{ fontSize: '14px', ...(mono ? { fontFamily: 'var(--font-mono)', fontSize: '12px' } : {}) }}>{value}</span>
  </div>
);

const styles = {
  page: { padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '800px' },
  title: { fontSize: '22px' },
  sectionTitle: { fontFamily: 'var(--font-mono)', fontSize: '13px', letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: '20px' },
  infoGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' },
  apiKey: {
    display: 'flex', alignItems: 'center', gap: '10px',
    background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
    padding: '10px 14px',
  },
  apiKeyCode: { flex: 1, fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--accent)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  planGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' },
  planCard: { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '20px' },
  planCardActive: { border: '1px solid var(--accent)', background: 'rgba(0,212,170,0.04)' },
  planHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' },
  planName: { fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '15px' },
  planPrice: { fontFamily: 'var(--font-mono)', fontSize: '13px', color: 'var(--accent)' },
  planFeatures: { listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px' },
  planFeature: { fontSize: '12px', color: 'var(--muted)' },
};
