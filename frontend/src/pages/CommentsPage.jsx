import { useState, useEffect, useCallback } from 'react';
import { commentsAPI } from '../services/api';

const STATUSES = ['', 'pending', 'flagged', 'approved', 'removed'];

export default function CommentsPage() {
  const [comments, setComments] = useState([]);
  const [meta, setMeta] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ status: '', page: 1, limit: 20 });
  const [reviewing, setReviewing] = useState({});

  const fetchComments = useCallback(() => {
    setLoading(true);
    const params = { ...filters };
    if (!params.status) delete params.status;
    commentsAPI.list(params)
      .then(r => { setComments(r.data.comments); setMeta(r.data.meta); })
      .catch(e => setError(e.response?.data?.message || 'Failed to load'))
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => { fetchComments(); }, [fetchComments]);

  const review = async (id, status) => {
    setReviewing(p => ({ ...p, [id]: true }));
    try {
      await commentsAPI.review(id, status);
      fetchComments();
    } catch (e) {
      alert(e.response?.data?.message || 'Action failed');
    } finally {
      setReviewing(p => ({ ...p, [id]: false }));
    }
  };

  const exportCSV = () => {
    const headers = ['ID', 'Author', 'Content', 'Score', 'Status', 'Created'];
    const rows = comments.map(c => [
      c._id, c.authorUsername,
      `"${c.content.replace(/"/g, '""')}"`,
      c.moderation?.score ?? '',
      c.status,
      new Date(c.createdAt).toISOString(),
    ]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'shieldx-comments.csv';
    a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div style={styles.page} className="fade-in">
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Comments</h2>
          <p style={styles.subtitle}>{meta.total?.toLocaleString() ?? 0} total records</p>
        </div>
        <div style={styles.actions}>
          <select
            className="input" style={{ width: '140px' }}
            value={filters.status}
            onChange={e => setFilters(p => ({ ...p, status: e.target.value, page: 1 }))}
          >
            {STATUSES.map(s => <option key={s} value={s}>{s || 'All statuses'}</option>)}
          </select>
          <button className="btn btn-secondary" onClick={exportCSV}>↓ Export CSV</button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px' }}><div className="spinner" /></div>
        ) : comments.length === 0 ? (
          <div className="empty"><p>No comments found</p></div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Author</th>
                  <th>Content</th>
                  <th>Score</th>
                  <th>Categories</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {comments.map(c => (
                  <tr key={c._id}>
                    <td>
                      <div style={{ fontSize: '13px', fontWeight: 500 }}>{c.authorUsername}</div>
                      <div className="muted mono" style={{ fontSize: '10px' }}>{c.authorExternalId}</div>
                    </td>
                    <td style={{ maxWidth: '260px' }}>
                      <span className="truncate" style={{ display: 'block', fontSize: '13px', maxWidth: '240px' }}>{c.content}</span>
                    </td>
                    <td>
                      {c.moderation?.score != null ? (
                        <ScoreBar score={c.moderation.score} />
                      ) : <span className="muted">—</span>}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px' }}>
                        {(c.moderation?.categories || []).map(cat => (
                          <span key={cat} style={styles.catChip}>{cat}</span>
                        ))}
                      </div>
                    </td>
                    <td><span className={`badge badge-${c.status}`}>{c.status}</span></td>
                    <td style={{ fontSize: '11px', color: 'var(--muted)' }}>
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                    <td>
                      {(c.status === 'pending' || c.status === 'flagged') && (
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button
                            className="btn btn-sm btn-secondary"
                            disabled={reviewing[c._id]}
                            onClick={() => review(c._id, 'approved')}
                          >✓</button>
                          <button
                            className="btn btn-sm btn-danger"
                            disabled={reviewing[c._id]}
                            onClick={() => review(c._id, 'removed')}
                          >✕</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {meta.pages > 1 && (
        <div style={styles.pagination}>
          <button
            className="btn btn-ghost btn-sm"
            disabled={filters.page <= 1}
            onClick={() => setFilters(p => ({ ...p, page: p.page - 1 }))}
          >← Prev</button>
          <span style={{ fontSize: '13px', color: 'var(--muted)' }}>
            Page {meta.page} of {meta.pages}
          </span>
          <button
            className="btn btn-ghost btn-sm"
            disabled={filters.page >= meta.pages}
            onClick={() => setFilters(p => ({ ...p, page: p.page + 1 }))}
          >Next →</button>
        </div>
      )}
    </div>
  );
}

const ScoreBar = ({ score }) => {
  const pct = Math.round(score * 100);
  const color = pct >= 70 ? 'var(--red)' : pct >= 40 ? 'var(--orange)' : 'var(--green)';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
      <div style={{ width: '48px', height: '4px', background: 'var(--border2)', borderRadius: '2px', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: '2px' }} />
      </div>
      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color }}>{pct}%</span>
    </div>
  );
};

const styles = {
  page: { padding: '32px', display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1200px' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: '22px', marginBottom: '4px' },
  subtitle: { color: 'var(--muted)', fontSize: '14px' },
  actions: { display: 'flex', gap: '10px', alignItems: 'center' },
  pagination: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px' },
  catChip: {
    fontSize: '10px', fontFamily: 'var(--font-mono)', padding: '1px 6px',
    background: 'var(--bg3)', border: '1px solid var(--border2)',
    borderRadius: '3px', color: 'var(--muted)',
  },
};
