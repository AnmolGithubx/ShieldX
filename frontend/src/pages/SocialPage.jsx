import { useState, useEffect, useCallback } from 'react';
import { socialAPI } from '../services/api';

const PLATFORMS = {
  youtube: {
    label: 'YouTube',
    icon: '▶',
    color: '#ff0000',
    description: 'Moderate comments on your channel videos',
    fields: [
      { key: 'apiKey', label: 'Google API Key', placeholder: 'AIzaSy...', help: 'Google Cloud Console → Enable YouTube Data API v3 → Create API Key' },
      { key: 'channelId', label: 'Channel ID', placeholder: 'UCxxxxxx...', help: 'YouTube Studio → Settings → Channel → Advanced → Channel ID' },
    ],
  },
  reddit: {
    label: 'Reddit',
    icon: '🤖',
    color: '#ff4500',
    description: 'Moderate comments on your subreddit',
    fields: [
      { key: 'clientId', label: 'App Client ID', placeholder: 'xxxxxxxxxxxx', help: 'reddit.com/prefs/apps → Create app (script type) → Client ID' },
      { key: 'clientSecret', label: 'App Client Secret', placeholder: 'xxxxxxxxxxxx', help: 'Same page, under "secret"' },
      { key: 'subreddit', label: 'Subreddit', placeholder: 'r/yoursubreddit', help: 'The subreddit to monitor (e.g. r/gaming)' },
    ],
  },
  twitter: {
    label: 'Twitter / X',
    icon: '✕',
    color: '#1da1f2',
    description: 'Moderate replies and mentions',
    fields: [
      { key: 'bearerToken', label: 'Bearer Token', placeholder: 'AAAA...', help: 'developer.twitter.com → Your App → Keys and Tokens → Bearer Token' },
      { key: 'twitterUsername', label: 'Twitter Username', placeholder: '@yourhandle', help: 'The account whose mentions to monitor' },
    ],
  },
  facebook: {
    label: 'Facebook',
    icon: 'f',
    color: '#1877f2',
    description: 'Moderate comments on your Page posts',
    fields: [
      { key: 'pageAccessToken', label: 'Page Access Token', placeholder: 'EAAxxxxxx...', help: 'developers.facebook.com → Your App → Tools → Graph API Explorer → Get Page Token' },
      { key: 'pageId', label: 'Page ID', placeholder: '123456789', help: 'Facebook Page → About → Page ID at the bottom' },
    ],
  },
  instagram: {
    label: 'Instagram',
    icon: '◈',
    color: '#e1306c',
    description: 'Moderate comments on your Business/Creator posts',
    fields: [
      { key: 'pageAccessToken', label: 'Facebook Page Access Token', placeholder: 'EAAxxxxxx...', help: 'Same token as Facebook (Instagram uses Facebook Graph API). Needs instagram_basic permission.' },
      { key: 'instagramAccountId', label: 'Instagram Account ID', placeholder: '17841xxxxxx', help: 'GET /{page-id}?fields=instagram_business_account using your Page token' },
    ],
  },
};

const STATUS_COLORS = { active: 'var(--green)', error: 'var(--red)', paused: 'var(--muted)' };

export default function SocialPage() {
  const [accounts, setAccounts] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(null); // platform key being set up
  const [formData, setFormData] = useState({});
  const [intervalMin, setIntervalMin] = useState(30);
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    try {
      const [accRes, jobRes] = await Promise.all([
        socialAPI.list(),
        socialAPI.getAllJobs(),
      ]);
      setAccounts(accRes.data.accounts);
      setJobs(jobRes.data.jobs);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const connectedPlatforms = new Set(accounts.map(a => a.platform));

  const openConnect = (platform) => {
    setConnecting(platform);
    setFormData({});
    setIntervalMin(30);
    setError('');
    setSuccess('');
  };

  const handleConnect = async (e) => {
    e.preventDefault();
    setSaving(true); setError(''); setSuccess('');
    try {
      await socialAPI.create({
        platform: connecting,
        label: PLATFORMS[connecting].label,
        credentials: formData,
        fetchConfig: { intervalMinutes: intervalMin, maxCommentsPerFetch: 100 },
      });
      setSuccess(`${PLATFORMS[connecting].label} connected successfully!`);
      setConnecting(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to connect account');
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async (id, platform) => {
    if (!confirm(`Disconnect ${PLATFORMS[platform]?.label}? Fetching will stop.`)) return;
    try {
      await socialAPI.remove(id);
      setSuccess(`${PLATFORMS[platform]?.label} disconnected.`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to disconnect');
    }
  };

  const handleFetch = async (id, platform) => {
    setFetching(p => ({ ...p, [id]: true }));
    setError(''); setSuccess('');
    try {
      await socialAPI.triggerFetch(id);
      setSuccess(`Fetch started for ${PLATFORMS[platform]?.label}. Results will appear in Comments shortly.`);
      setTimeout(load, 3000); // refresh jobs after a moment
    } catch (err) {
      setError(err.response?.data?.message || 'Fetch failed');
    } finally {
      setFetching(p => ({ ...p, [id]: false }));
    }
  };

  const togglePause = async (account) => {
    const newStatus = account.status === 'paused' ? 'active' : 'paused';
    try {
      await socialAPI.update(account._id, { status: newStatus });
      load();
    } catch (err) {
      setError('Failed to update status');
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div style={styles.page} className="fade-in">
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Connected Accounts</h2>
          <p style={styles.subtitle}>Connect social platforms to automatically fetch and moderate comments</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* Platform cards */}
      <div style={styles.platformGrid}>
        {Object.entries(PLATFORMS).map(([key, platform]) => {
          const account = accounts.find(a => a.platform === key);
          const isConnected = !!account;
          return (
            <PlatformCard
              key={key}
              platformKey={key}
              platform={platform}
              account={account}
              isConnected={isConnected}
              fetching={fetching[account?._id]}
              onConnect={() => openConnect(key)}
              onDisconnect={() => handleDisconnect(account._id, key)}
              onFetch={() => handleFetch(account._id, key)}
              onTogglePause={() => togglePause(account)}
            />
          );
        })}
      </div>

      {/* Connect modal */}
      {connecting && (
        <Modal title={`Connect ${PLATFORMS[connecting].label}`} onClose={() => setConnecting(null)}>
          <div style={{ marginBottom: '20px' }}>
            <div style={styles.setupGuide}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--accent)' }}>Setup Guide</span>
              {PLATFORMS[connecting].fields.map(f => (
                <div key={f.key} style={{ marginTop: '8px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                    {f.label}:
                  </span>{' '}
                  <span style={{ fontSize: '12px', color: 'var(--text)' }}>{f.help}</span>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleConnect} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {PLATFORMS[connecting].fields.map(f => (
              <div key={f.key} className="input-group">
                <label className="input-label">{f.label}</label>
                <input
                  type="text" required
                  className="input"
                  placeholder={f.placeholder}
                  value={formData[f.key] || ''}
                  onChange={e => setFormData(p => ({ ...p, [f.key]: e.target.value }))}
                />
              </div>
            ))}

            <div className="input-group">
              <label className="input-label">Auto-fetch interval (minutes)</label>
              <select
                className="input"
                value={intervalMin}
                onChange={e => setIntervalMin(parseInt(e.target.value))}
              >
                <option value={5}>Every 5 minutes</option>
                <option value={15}>Every 15 minutes</option>
                <option value={30}>Every 30 minutes</option>
                <option value={60}>Every hour</option>
                <option value={360}>Every 6 hours</option>
                <option value={1440}>Once a day</option>
              </select>
            </div>

            {error && <div className="alert alert-error" style={{ fontSize: '13px' }}>{error}</div>}

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setConnecting(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? <><div className="spinner spinner-sm" /> Connecting...</> : `Connect ${PLATFORMS[connecting].label}`}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Recent fetch jobs */}
      {jobs.length > 0 && (
        <div className="card" style={{ marginTop: '8px' }}>
          <h3 style={styles.sectionTitle}>Recent Fetch Jobs</h3>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Trigger</th>
                  <th>Status</th>
                  <th>Fetched</th>
                  <th>Flagged</th>
                  <th>Duration</th>
                  <th>Started</th>
                </tr>
              </thead>
              <tbody>
                {jobs.slice(0, 20).map(job => (
                  <tr key={job._id}>
                    <td>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', textTransform: 'capitalize' }}>
                        {PLATFORMS[job.platform]?.icon} {job.platform}
                      </span>
                    </td>
                    <td><span className={`badge badge-${job.trigger === 'manual' ? 'pending' : 'approved'}`}>{job.trigger}</span></td>
                    <td>
                      <span className={`badge badge-${job.status === 'completed' ? 'approved' : job.status === 'failed' ? 'flagged' : 'pending'}`}>
                        {job.status}
                      </span>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}>{job.commentsFetched}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: job.commentsFlagged > 0 ? 'var(--red)' : 'inherit' }}>
                      {job.commentsFlagged}
                    </td>
                    <td style={{ fontSize: '12px', color: 'var(--muted)' }}>
                      {job.durationMs ? `${(job.durationMs / 1000).toFixed(1)}s` : '—'}
                    </td>
                    <td style={{ fontSize: '11px', color: 'var(--muted)' }}>
                      {new Date(job.startedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {jobs.find(j => j.status === 'failed') && (
            <div style={{ marginTop: '12px' }}>
              {jobs.filter(j => j.status === 'failed').slice(0, 3).map(j => (
                <div key={j._id} style={{ fontSize: '12px', color: 'var(--red)', marginTop: '4px' }}>
                  ⚠ {j.platform}: {j.errorMessage}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────────────────────

const PlatformCard = ({ platformKey, platform, account, isConnected, fetching, onConnect, onDisconnect, onFetch, onTogglePause }) => (
  <div style={{
    ...styles.platformCard,
    ...(isConnected ? { borderColor: 'rgba(0,212,170,0.3)', background: 'rgba(0,212,170,0.03)' } : {}),
  }}>
    <div style={styles.platformCardHeader}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ ...styles.platformIcon, background: `${platform.color}20`, color: platform.color }}>
          {platform.icon}
        </div>
        <div>
          <div style={styles.platformName}>{platform.label}</div>
          <div style={styles.platformDesc}>{platform.description}</div>
        </div>
      </div>
      {isConnected && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: STATUS_COLORS[account.status] }} />
          <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', color: STATUS_COLORS[account.status] }}>
            {account.status}
          </span>
        </div>
      )}
    </div>

    {isConnected ? (
      <>
        <div style={styles.accountStats}>
          <div style={styles.statItem}>
            <span style={styles.statItemLabel}>Last fetch</span>
            <span style={styles.statItemValue}>
              {account.lastFetchAt ? new Date(account.lastFetchAt).toLocaleString() : 'Never'}
            </span>
          </div>
          <div style={styles.statItem}>
            <span style={styles.statItemLabel}>Total fetched</span>
            <span style={styles.statItemValue}>{account.totalFetched?.toLocaleString() ?? 0}</span>
          </div>
          <div style={styles.statItem}>
            <span style={styles.statItemLabel}>Schedule</span>
            <span style={styles.statItemValue}>Every {account.fetchConfig?.intervalMinutes}m</span>
          </div>
        </div>
        {account.lastErrorMessage && (
          <div style={{ fontSize: '11px', color: 'var(--red)', marginBottom: '12px', padding: '6px 8px', background: 'rgba(244,63,94,0.07)', borderRadius: '4px' }}>
            ⚠ {account.lastErrorMessage}
          </div>
        )}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            className="btn btn-primary btn-sm"
            onClick={onFetch}
            disabled={fetching}
          >
            {fetching ? <><div className="spinner spinner-sm" /> Fetching...</> : '⟳ Fetch Now'}
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={onTogglePause}
          >
            {account.status === 'paused' ? '▶ Resume' : '⏸ Pause'}
          </button>
          <button className="btn btn-danger btn-sm" onClick={onDisconnect}>
            Disconnect
          </button>
        </div>
      </>
    ) : (
      <button className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: '8px' }} onClick={onConnect}>
        + Connect {platform.label}
      </button>
    )}
  </div>
);

const Modal = ({ title, onClose, children }) => (
  <div style={styles.modalOverlay} onClick={e => e.target === e.currentTarget && onClose()}>
    <div style={styles.modal} className="fade-in">
      <div style={styles.modalHeader}>
        <h3 style={{ fontFamily: 'var(--font-mono)', fontSize: '16px' }}>{title}</h3>
        <button onClick={onClose} style={styles.closeBtn}>✕</button>
      </div>
      <div style={{ padding: '24px' }}>{children}</div>
    </div>
  </div>
);

const PageLoader = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '80px' }}>
    <div className="spinner" />
  </div>
);

const styles = {
  page: { padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '1100px' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: '22px', marginBottom: '4px' },
  subtitle: { color: 'var(--muted)', fontSize: '14px' },
  platformGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' },
  platformCard: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px', transition: 'border-color 0.2s' },
  platformCardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' },
  platformIcon: { width: '40px', height: '40px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', fontWeight: 700, flexShrink: 0 },
  platformName: { fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '14px' },
  platformDesc: { fontSize: '12px', color: 'var(--muted)', marginTop: '2px' },
  accountStats: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', background: 'var(--bg3)', borderRadius: '6px', padding: '12px' },
  statItem: { display: 'flex', flexDirection: 'column', gap: '2px' },
  statItemLabel: { fontSize: '10px', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', color: 'var(--muted)', letterSpacing: '0.06em' },
  statItemValue: { fontSize: '12px', fontWeight: 500 },
  sectionTitle: { fontFamily: 'var(--font-mono)', fontSize: '12px', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: '16px' },
  setupGuide: { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: '6px', padding: '14px', fontSize: '12px' },
  modalOverlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '20px' },
  modal: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '12px', width: '100%', maxWidth: '520px', maxHeight: '90vh', overflowY: 'auto' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid var(--border)' },
  closeBtn: { background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', fontSize: '16px', padding: '4px 8px', borderRadius: '4px' },
};
