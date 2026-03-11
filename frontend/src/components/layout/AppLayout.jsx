import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: '⬡' },
  { to: '/comments',  label: 'Comments',  icon: '◈' },
  { to: '/offenders', label: 'Offenders', icon: '⚠' },
  { to: '/social',    label: 'Social',    icon: '◉' },
  { to: '/settings',  label: 'Settings',  icon: '⚙' },
];

export default function AppLayout() {
  const { user, org, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <div style={styles.root}>
      {/* Sidebar */}
      <aside style={styles.sidebar}>
        <div style={styles.brand}>
          <span style={styles.brandIcon}>⬡</span>
          <div>
            <div style={styles.brandName}>ShieldX</div>
            <div style={styles.brandOrg}>{org?.name}</div>
          </div>
        </div>

        <nav style={styles.nav}>
          {NAV_ITEMS.map(({ to, label, icon }) => (
            <NavLink
              key={to} to={to}
              style={({ isActive }) => ({ ...styles.navItem, ...(isActive ? styles.navActive : {}) })}
            >
              <span style={styles.navIcon}>{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>

        <div style={styles.sidebarBottom}>
          <div style={styles.planBadge}>
            <span style={styles.planDot} />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', textTransform: 'uppercase' }}>
              {org?.plan} plan
            </span>
          </div>
          <div style={styles.userRow}>
            <div>
              <div style={styles.userName}>{user?.name}</div>
              <div style={styles.userRole}>{user?.role}</div>
            </div>
            <button onClick={handleLogout} style={styles.logoutBtn} title="Logout">↩</button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main style={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}

const styles = {
  root:    { display: 'flex', height: '100vh', overflow: 'hidden' },
  sidebar: {
    width: '220px', flexShrink: 0,
    background: 'var(--bg2)',
    borderRight: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column',
    padding: '0',
    overflow: 'hidden',
  },
  brand: {
    display: 'flex', alignItems: 'center', gap: '12px',
    padding: '24px 20px 20px',
    borderBottom: '1px solid var(--border)',
  },
  brandIcon: { fontSize: '24px', color: 'var(--accent)', lineHeight: 1 },
  brandName: { fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '16px', letterSpacing: '-0.02em' },
  brandOrg:  { fontSize: '11px', color: 'var(--muted)', marginTop: '1px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '130px' },
  nav:       { flex: 1, padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: '2px', overflowY: 'auto' },
  navItem:   {
    display: 'flex', alignItems: 'center', gap: '10px',
    padding: '9px 12px', borderRadius: 'var(--radius)',
    color: 'var(--muted)', fontSize: '14px', fontWeight: 500,
    transition: 'all 0.15s', textDecoration: 'none',
  },
  navActive: { background: 'rgba(0,212,170,0.1)', color: 'var(--accent)', borderLeft: '2px solid var(--accent)' },
  navIcon:   { fontSize: '16px', width: '18px', textAlign: 'center' },
  sidebarBottom: { padding: '16px', borderTop: '1px solid var(--border)' },
  planBadge: {
    display: 'flex', alignItems: 'center', gap: '6px',
    padding: '4px 10px', borderRadius: '100px',
    background: 'rgba(0,212,170,0.08)', border: '1px solid rgba(0,212,170,0.2)',
    marginBottom: '12px', width: 'fit-content',
    color: 'var(--accent)',
  },
  planDot:   { width: '6px', height: '6px', borderRadius: '50%', background: 'var(--accent)' },
  userRow:   { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  userName:  { fontSize: '13px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '130px' },
  userRole:  { fontSize: '11px', color: 'var(--muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase' },
  logoutBtn: {
    background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer',
    fontSize: '18px', padding: '4px', borderRadius: '4px', transition: 'color 0.15s',
  },
  main: { flex: 1, overflowY: 'auto', background: 'var(--bg)' },
};
