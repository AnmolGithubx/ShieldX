import { useState, useEffect } from 'react';
import { analyticsAPI } from '../services/api';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell,
} from 'recharts';

const RISK_COLORS = { low: '#34d399', medium: '#fbbf24', high: '#fb923c', critical: '#f43f5e' };

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    analyticsAPI.dashboard()
      .then(r => setData(r.data.dashboard))
      .catch(e => setError(e.response?.data?.message || 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader />;
  if (error) return <div style={styles.page}><div className="alert alert-error">{error}</div></div>;

  const { comments, offenders, recentActivity, dailyVolume, usage } = data;
  const totalComments = Object.values(comments).reduce((a, b) => a + b, 0);
  const flagRate = totalComments > 0 ? ((comments.flagged / totalComments) * 100).toFixed(1) : 0;

  const riskData = Object.entries(offenders).map(([level, count]) => ({ level, count }));

  return (
    <div style={styles.page} className="fade-in">
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Dashboard</h2>
          <p style={styles.subtitle}>Real-time moderation overview</p>
        </div>
      </div>

      {/* Stat cards */}
      <div style={styles.statGrid}>
        <StatCard label="Total Comments" value={totalComments.toLocaleString()} sub="all time" />
        <StatCard label="Flagged" value={comments.flagged?.toLocaleString() ?? 0} sub={`${flagRate}% flag rate`} color="var(--red)" />
        <StatCard label="Pending Review" value={comments.pending?.toLocaleString() ?? 0} sub="awaiting moderator" color="var(--yellow)" />
        <StatCard label="Monthly Usage" value={`${usage.commentsProcessed?.toLocaleString()}`}
          sub={usage.limit ? `/ ${usage.limit.toLocaleString()} (${usage.utilizationPct}%)` : 'Unlimited'} color="var(--accent)" />
      </div>

      {/* Charts row */}
      <div style={styles.chartsRow}>
        <div className="card" style={{ flex: 2 }}>
          <h3 style={styles.cardTitle}>Comment Volume — 30 days</h3>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={dailyVolume} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#00d4aa" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#00d4aa" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="flagGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="_id" tick={{ fill: 'var(--muted)', fontSize: 10 }} />
              <YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} />
              <Tooltip contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--text)', fontSize: '12px' }} />
              <Area type="monotone" dataKey="total" stroke="#00d4aa" fill="url(#totalGrad)" strokeWidth={2} name="Total" />
              <Area type="monotone" dataKey="flagged" stroke="#f43f5e" fill="url(#flagGrad)" strokeWidth={2} name="Flagged" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card" style={{ flex: 1 }}>
          <h3 style={styles.cardTitle}>Offenders by Risk</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={riskData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="level" tick={{ fill: 'var(--muted)', fontSize: 10, textTransform: 'capitalize' }} />
              <YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} />
              <Tooltip contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--text)', fontSize: '12px' }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {riskData.map((entry) => (
                  <Cell key={entry.level} fill={RISK_COLORS[entry.level] || 'var(--accent)'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent flagged activity */}
      <div className="card">
        <h3 style={styles.cardTitle}>Recent Flagged Comments</h3>
        {recentActivity.length === 0 ? (
          <div className="empty"><p>No flagged comments yet</p></div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Content</th>
                  <th>Score</th>
                  <th>Status</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {recentActivity.map(c => (
                  <tr key={c._id}>
                    <td><span className="mono" style={{ fontSize: '12px' }}>{c.authorUsername}</span></td>
                    <td style={{ maxWidth: '300px' }}><span className="truncate" style={{ display: 'block', maxWidth: '280px', fontSize: '13px' }}>{c.content}</span></td>
                    <td><ToxicityBadge score={c.moderation?.score} /></td>
                    <td><span className={`badge badge-${c.status}`}>{c.status}</span></td>
                    <td style={{ fontSize: '12px', color: 'var(--muted)' }}>{timeAgo(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

const ToxicityBadge = ({ score }) => {
  if (score == null) return <span className="muted">—</span>;
  const pct = Math.round(score * 100);
  const color = pct >= 70 ? 'var(--red)' : pct >= 40 ? 'var(--orange)' : 'var(--green)';
  return <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color }}>{pct}%</span>;
};

const StatCard = ({ label, value, sub, color = 'var(--text)' }) => (
  <div className="stat-card">
    <div className="stat-label">{label}</div>
    <div className="stat-value" style={{ color }}>{value}</div>
    {sub && <div className="stat-sub">{sub}</div>}
  </div>
);

const PageLoader = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '80px' }}>
    <div className="spinner" />
  </div>
);

const timeAgo = (date) => {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

const styles = {
  page: { padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '1200px' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: '22px', marginBottom: '4px' },
  subtitle: { color: 'var(--muted)', fontSize: '14px' },
  statGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' },
  chartsRow: { display: 'flex', gap: '16px' },
  cardTitle: { fontFamily: 'var(--font-mono)', fontSize: '13px', letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: '16px' },
};
