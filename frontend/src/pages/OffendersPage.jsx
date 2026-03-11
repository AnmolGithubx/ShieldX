import { useState, useEffect, useCallback } from 'react';
import { offendersAPI } from '../services/api';

const LEVELS = ['', 'critical', 'high', 'medium', 'low'];
const RISK_COLORS = { critical: 'var(--red)', high: 'var(--orange)', medium: 'var(--yellow)', low: 'var(--green)' };

export default function OffendersPage() {
  const [offenders, setOffenders] = useState([]);
  const [meta, setMeta] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ level: '', status: '', page: 1, limit: 20, search: '' });
  const [acting, setActing] = useState({});

  const fetchOffenders = useCallback(() => {
    setLoading(true);
    const params = { ...filters };
    if (!params.level) delete params.level;
    if (!params.status) delete params.status;
    if (!params.search) delete params.search;
    offendersAPI.list(params)
      .then(r => { setOffenders(r.data.offenders); setMeta(r.data.meta); })
      .catch(e => setError(e.response?.data?.message || 'Failed to load'))
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => { fetchOffenders(); }, [fetchOffenders]);

  const banUser = async (id, isBanned) => {
    setActing(p => ({ ...p, [id]: true }));
    try {
      if (isBanned) await offendersAPI.unban(id);
      else await offendersAPI.ban(id);
      fetchOffenders();
    } catch (e) {
      alert(e.response?.data?.message || 'Action failed');
    } finally {
      setActing(p => ({ ...p, [id]: false }));
    }
  };

  return (
    <div style={styles.page} className="fade-in">
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Offenders</h2>
          <p style={styles.subtitle}>Sorted by risk score — highest first</p>
        </div>
        <div style={styles.filters}>
          <input
            className="input" placeholder="Search username..." style={{ width: '200px' }}
            value={filters.search}
            onChange={e => setFilters(p => ({ ...p, search: e.target.value, page: 1 }))}
          />
          <select className="input" style={{ width: '140px' }} value={filters.level}
            onChange={e => setFilters(p => ({ ...p, level: e.target.value, page: 1 }))}>
            {LEVELS.map(l => <option key={l} value={l}>{l || 'All levels'}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px' }}><div className="spinner" /></div>
        ) : offenders.length === 0 ? (
          <div className="empty"><p>No offenders found</p></div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Risk Score</th>
                  <th>Level</th>
                  <th>Flagged / Total</th>
                  <th>Avg Toxicity</th>
                  <th>Status</th>
                  <th>Last Activity</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {offenders.map(o => (
                  <tr key={o._id}>
                    <td>
                      <div style={{ fontWeight: 500, fontSize: '13px' }}>{o.username}</div>
                      <div className="muted mono" style={{ fontSize: '10px' }}>{o.externalUserId}</div>
                    </td>
                    <td><RiskBar score={o.risk?.score ?? 0} /></td>
                    <td>
                      <span className={`badge badge-${o.risk?.level}`}>{o.risk?.level}</span>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}>
                      <span style={{ color: 'var(--red)' }}>{o.stats?.flaggedComments ?? 0}</span>
                      <span className="muted"> / {o.stats?.totalComments ?? 0}</span>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--orange)' }}>
                      {((o.stats?.avgToxicityScore ?? 0) * 100).toFixed(0)}%
                    </td>
                    <td><span className={`badge badge-${o.status}`}>{o.status}</span></td>
                    <td style={{ fontSize: '11px', color: 'var(--muted)' }}>
                      {new Date(o.lastActivityAt).toLocaleDateString()}
                    </td>
                    <td>
                      <button
                        className={`btn btn-sm ${o.status === 'banned' ? 'btn-secondary' : 'btn-danger'}`}
                        disabled={acting[o._id]}
                        onClick={() => banUser(o._id, o.status === 'banned')}
                      >
                        {acting[o._id] ? '...' : o.status === 'banned' ? 'Unban' : 'Ban'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {meta.pages > 1 && (
        <div style={styles.pagination}>
          <button className="btn btn-ghost btn-sm" disabled={filters.page <= 1}
            onClick={() => setFilters(p => ({ ...p, page: p.page - 1 }))}>← Prev</button>
          <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Page {meta.page} of {meta.pages}</span>
          <button className="btn btn-ghost btn-sm" disabled={filters.page >= meta.pages}
            onClick={() => setFilters(p => ({ ...p, page: p.page + 1 }))}>Next →</button>
        </div>
      )}
    </div>
  );
}

const RiskBar = ({ score }) => {
  const color = score >= 75 ? 'var(--red)' : score >= 50 ? 'var(--orange)' : score >= 25 ? 'var(--yellow)' : 'var(--green)';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <div style={{ width: '60px', height: '4px', background: 'var(--border2)', borderRadius: '2px', overflow: 'hidden' }}>
        <div style={{ width: `${score}%`, height: '100%', background: color, borderRadius: '2px' }} />
      </div>
      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color }}>{score}</span>
    </div>
  );
};

const styles = {
  page: { padding: '32px', display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1200px' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: '22px', marginBottom: '4px' },
  subtitle: { color: 'var(--muted)', fontSize: '14px' },
  filters: { display: 'flex', gap: '10px' },
  pagination: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px' },
};
