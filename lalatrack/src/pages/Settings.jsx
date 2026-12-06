import {
  BellRing,
  CircleHelp,
  LogOut,
  Palette,
  ShieldCheck,
  UserRound,
} from 'lucide-react'

export default function Settings({
  currency,
  onCurrencyChange,
  theme,
  onThemeChange,
  session,
  onLogout,
}) {
  return (
    <div className="dashboard app-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><Palette size={14} /> WORKSPACE PREFERENCES</div>
          <h1>Settings</h1>
          <p>Manage your display preferences and account session.</p>
        </div>
      </div>

      <div className="settings-layout">
        <section className="panel settings-section">
          <div className="settings-section-title">
            <span className="settings-icon"><Palette size={18} /></span>
            <div><h2>Appearance & display</h2><p>Choose the color theme and how amounts are shown throughout LalaTrack.</p></div>
          </div>
          <label className="settings-row">
            <span><strong>Display currency</strong><small>Trade values are stored in USDT and converted for display.</small></span>
            <select value={currency} onChange={event => onCurrencyChange(event.target.value)}>
              <option value="PHP">PHP · Philippine peso</option>
              <option value="USD">USD · US dollar</option>
            </select>
          </label>
          <label className="settings-row">
            <span><strong>Theme</strong><small>Applies across LalaTrack and is saved in this browser.</small></span>
            <select value={theme} onChange={event => onThemeChange(event.target.value)}>
              <option value="terminal">Dark terminal</option>
              <option value="midnight">Midnight violet</option>
              <option value="light">Light</option>
              <option value="brown">Brown pastel</option>
              <option value="pink">Pink pastel</option>
            </select>
          </label>
        </section>

        <section className="panel settings-section">
          <div className="settings-section-title">
            <span className="settings-icon"><UserRound size={18} /></span>
            <div><h2>Account</h2><p>Signed in profile and session details.</p></div>
          </div>
          <div className="settings-row">
            <span><strong>Email address</strong><small>Your LalaTrack login</small></span>
            <span className="settings-value">{session?.user?.email || '—'}</span>
          </div>
          <div className="settings-row">
            <span><strong>Account status</strong><small>Authenticated cloud workspace</small></span>
            <span className="status-pill status-safe"><span className="status-dot" /> Active</span>
          </div>
          <div className="settings-actions">
            <button className="secondary-button danger-button" onClick={onLogout}>
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </section>

        <section className="panel settings-section">
          <div className="settings-section-title">
            <span className="settings-icon"><ShieldCheck size={18} /></span>
            <div><h2>Data & privacy</h2><p>Your trades are private to your signed-in account.</p></div>
          </div>
          <div className="privacy-note">
            <ShieldCheck size={18} />
            <p>Trade records are loaded from your secured LalaTrack workspace. Currency and theme preferences are stored in this browser.</p>
          </div>
        </section>

        <section className="panel settings-section help-section">
          <span className="settings-icon"><CircleHelp size={18} /></span>
          <div><h2>Need help?</h2><p>Use your Trade Journal to keep your records complete and your risk plan consistent.</p></div>
          <BellRing size={18} className="muted-icon" />
        </section>
      </div>
    </div>
  )
}
