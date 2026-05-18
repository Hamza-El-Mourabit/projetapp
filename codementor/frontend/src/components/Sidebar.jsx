import React, { useState } from 'react';
import { logout } from '../services/api';

// ─── Icons ────────────────────────────────────────────────────────────────────
const Icon = ({ name, size = 15 }) => {
    const paths = {
        dashboard: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
        exercises:  <><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></>,
        editor:     <><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></>,
        chat:       <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>,
        prompt:     <path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/>,
        analytics:  <><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></>,
        tp:         <><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></>,
        guide:      <><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></>,
        admin:      <><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></>,
        timeline:   <><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/><circle cx="12" cy="7" r="2"/><circle cx="6" cy="13" r="2"/><circle cx="18" cy="8" r="2"/></>,
        logout:     <><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>,
        chevron:    <polyline points="9 18 15 12 9 6"/>,
        lock:       <><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></>,
    };
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            {paths[name]}
        </svg>
    );
};

const NAV_ITEMS = [
    { id: 'dashboard',       icon: 'dashboard', label: 'Dashboard',         section: 'main' },
    { id: 'exercises',       icon: 'exercises', label: 'Exercices IA',      section: 'main' },
    { id: 'editor',          icon: 'editor',    label: 'Éditeur',           section: 'main' },
    { id: 'chat',            icon: 'chat',      label: 'Tuteur IA',         section: 'tools' },
    { id: 'prompt',          icon: 'prompt',    label: 'Prompt Lab',        section: 'tools' },
    { id: 'analytics',       icon: 'analytics', label: 'Analytics',         section: 'insights' },
    { id: 'tp',              icon: 'tp',        label: 'Suivi TP',          section: 'insights' },
    { id: 'tp-guide',        icon: 'guide',     label: 'Assistant TP',      section: 'insights' },
    { id: 'admin-panel',     icon: 'admin',     label: 'Admin Panel',       section: 'admin', roles: ['admin', 'instructor'] },
    { id: 'admin-timeline',  icon: 'timeline',  label: 'Code Timeline',     section: 'admin', roles: ['admin', 'instructor'] },
];

const SECTIONS = [
    { key: 'main',     label: 'Espace de travail' },
    { key: 'tools',    label: 'Outils IA' },
    { key: 'insights', label: 'Suivi' },
    { key: 'admin',    label: 'Administration' },
];

const LEVEL_COLORS = {
    'Débutant':      { bg: 'rgba(16,185,129,0.14)',  color: '#34D399' },
    'Intermédiaire': { bg: 'rgba(245,158,11,0.14)',  color: '#FCD34D' },
    'Avancé':        { bg: 'rgba(139,92,246,0.18)',  color: '#A78BFA' },
};

export default function Sidebar({ activeTab, setActiveTab, user, onLogout, onShowMFA, tpActive = false }) {
    const [hovered, setHovered] = useState(null);

    const visibleItems = NAV_ITEMS.filter(item =>
        !item.roles || item.roles.includes(user?.role)
    );

    const handleLogout = async () => {
        await onLogout?.();   // Arrête la session TP pendant que le JWT est encore valide
        await logout();        // Puis invalide le JWT côté serveur
    };

    const initials = user?.name
        ? user.name.split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase()
        : 'U';

    const levelStyle = LEVEL_COLORS[user?.level] || LEVEL_COLORS['Débutant'];

    return (
        <aside style={sidebar}>
            {/* ── Logo ──────────────────────────────────────────────────────── */}
            <div style={logoRow}>
                <div style={logoMark}>
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="16 18 22 12 16 6"/>
                        <polyline points="8 6 2 12 8 18"/>
                    </svg>
                    {/* Subtle logo glow */}
                    <div style={{
                        position: 'absolute', inset: '-4px',
                        borderRadius: '13px',
                        background: 'radial-gradient(circle, rgba(37,99,235,0.35), transparent 70%)',
                        pointerEvents: 'none',
                        animation: 'glowPulse 3s ease-in-out infinite',
                    }} />
                </div>
                <div>
                    <div style={logoName}>
                        <span style={{ color: '#60A5FA' }}>Code</span>
                        <span style={{ color: '#FFFFFF' }}>Mentor</span>
                    </div>
                    <div style={logoSub}>ENSABM · USMS</div>
                </div>
            </div>

            {/* Thin gradient separator */}
            <div style={{ height: '1px', margin: '0 16px', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.08), transparent)' }} />

            {/* ── Navigation ────────────────────────────────────────────────── */}
            <nav style={navArea} className="dark-scroll">
                {SECTIONS.map(section => {
                    const items = visibleItems.filter(i => i.section === section.key);
                    if (items.length === 0) return null;
                    return (
                        <div key={section.key} style={{ marginBottom: '6px' }}>
                            <div style={sectionLabel}>{section.label}</div>
                            {items.map(item => {
                                const isActive  = activeTab === item.id;
                                const isHovered = hovered  === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        style={navBtn(isActive, isHovered)}
                                        onClick={() => setActiveTab(item.id)}
                                        onMouseEnter={() => setHovered(item.id)}
                                        onMouseLeave={() => setHovered(null)}
                                    >
                                        {/* Accent bar */}
                                        <span style={accentBar(isActive)} />

                                        <span style={iconBox(isActive)}>
                                            <Icon name={item.icon} size={14} />
                                        </span>
                                        <span style={{
                                            fontSize: '13px',
                                            fontWeight: isActive ? 600 : 400,
                                            flex: 1,
                                            letterSpacing: isActive ? '-0.01em' : 'normal',
                                        }}>
                                            {item.label}
                                        </span>
                                        {/* Dot live pour Suivi TP */}
                                        {item.id === 'tp' && tpActive && (
                                            <span style={{
                                                width: '6px', height: '6px', borderRadius: '50%',
                                                background: '#34D399',
                                                boxShadow: '0 0 0 2px rgba(52,211,153,0.25)',
                                                flexShrink: 0,
                                                animation: 'glowPulse 2s ease-in-out infinite',
                                            }} />
                                        )}
                                        {isActive && (
                                            <span style={{ color: 'rgba(255,255,255,0.22)', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                                                <Icon name="chevron" size={12} />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    );
                })}
            </nav>

            {/* ── User card ─────────────────────────────────────────────────── */}
            <div style={{ flexShrink: 0, paddingBottom: '10px' }}>
                <div style={{ height: '1px', margin: '0 16px 8px', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.08), transparent)' }} />
                <div style={userCard}>
                    <div style={avatar}>{initials}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                            fontSize: '12.5px', fontWeight: 600, color: '#FFFFFF',
                            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                        }}>
                            {user?.name || 'Utilisateur'}
                        </div>
                        <div style={{ marginTop: '3px' }}>
                            <span style={{
                                display: 'inline-flex', alignItems: 'center',
                                padding: '1px 7px', borderRadius: '9999px',
                                fontSize: '10px', fontWeight: 600, letterSpacing: '0.02em',
                                background: levelStyle.bg, color: levelStyle.color,
                            }}>
                                {user?.level || 'Débutant'}
                            </span>
                        </div>
                    </div>

                    {/* MFA button */}
                    <button
                        style={{ ...actionBtn, color: user?.mfa_enabled ? 'rgba(52,211,153,0.7)' : 'rgba(255,255,255,0.2)' }}
                        onClick={() => onShowMFA?.()}
                        aria-label={user?.mfa_enabled ? 'MFA activé — gérer la sécurité' : 'Activer le MFA'}
                        title={user?.mfa_enabled ? 'MFA activé' : 'Activer MFA'}
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(37,99,235,0.14)'; e.currentTarget.style.color = '#60A5FA'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = user?.mfa_enabled ? 'rgba(52,211,153,0.7)' : 'rgba(255,255,255,0.2)'; }}
                    >
                        <Icon name="lock" size={14} />
                    </button>

                    {/* Logout button */}
                    <button
                        style={{ ...actionBtn, color: 'rgba(239,68,68,0.45)' }}
                        onClick={handleLogout}
                        aria-label="Se déconnecter"
                        title="Déconnexion"
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.12)'; e.currentTarget.style.color = '#F87171'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(239,68,68,0.45)'; }}
                    >
                        <Icon name="logout" size={14} />
                    </button>
                </div>
            </div>
        </aside>
    );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const sidebar = {
    width: '236px',
    background: 'linear-gradient(180deg, #070E1F 0%, #060C1A 100%)',
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    position: 'fixed',
    left: 0, top: 0,
    borderRight: '1px solid rgba(255,255,255,0.055)',
    zIndex: 100,
    fontFamily: "'Inter', sans-serif",
};

const logoRow = {
    display: 'flex',
    alignItems: 'center',
    gap: '11px',
    padding: '20px 18px 16px',
    flexShrink: 0,
};

const logoMark = {
    width: '34px', height: '34px',
    borderRadius: '9px',
    background: 'linear-gradient(135deg, #2563EB 0%, #0EA5E9 100%)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
    boxShadow: '0 4px 12px rgba(37,99,235,0.4)',
    position: 'relative',
};

const logoName = {
    fontSize: '15.5px', fontWeight: 800,
    letterSpacing: '-0.3px', lineHeight: 1.2,
};

const logoSub = {
    fontSize: '9px',
    color: 'rgba(255,255,255,0.25)',
    marginTop: '2px',
    letterSpacing: '0.09em',
    fontWeight: 600,
    textTransform: 'uppercase',
};

const navArea = {
    flex: 1,
    overflowY: 'auto',
    padding: '12px 8px 8px',
    display: 'flex',
    flexDirection: 'column',
};

const sectionLabel = {
    fontSize: '9px',
    fontWeight: 700,
    letterSpacing: '0.12em',
    color: 'rgba(255,255,255,0.2)',
    padding: '10px 12px 4px',
    textTransform: 'uppercase',
};

const navBtn = (isActive, isHovered) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    padding: '0 10px 0 0',
    height: '34px',
    borderRadius: '8px',
    cursor: 'pointer',
    border: 'none',
    width: '100%',
    textAlign: 'left',
    background: isActive
        ? 'rgba(37,99,235,0.16)'
        : isHovered
        ? 'rgba(255,255,255,0.045)'
        : 'transparent',
    color: isActive
        ? '#FFFFFF'
        : isHovered
        ? 'rgba(255,255,255,0.72)'
        : 'rgba(255,255,255,0.44)',
    transition: 'all 0.15s ease',
    position: 'relative',
    fontFamily: "'Inter', sans-serif",
    overflow: 'hidden',
    marginBottom: '1px',
});

const accentBar = (isActive) => ({
    width: '3px',
    height: isActive ? '18px' : '0px',
    borderRadius: '0 2px 2px 0',
    background: 'linear-gradient(180deg, #93C5FD, #2563EB)',
    flexShrink: 0,
    marginLeft: '-1px',
    transition: 'height 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)',
    boxShadow: isActive ? '0 0 8px rgba(147,197,253,0.5)' : 'none',
});

const iconBox = (isActive) => ({
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    width: '24px', height: '24px',
    borderRadius: '6px',
    flexShrink: 0,
    background: isActive ? 'rgba(37,99,235,0.32)' : 'transparent',
    color: isActive ? '#93C5FD' : 'inherit',
    transition: 'all 0.15s ease',
});

const userCard = {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    padding: '9px 10px',
    margin: '0 8px 2px',
    borderRadius: '10px',
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.055)',
};

const avatar = {
    width: '30px', height: '30px',
    borderRadius: '7px',
    background: 'linear-gradient(135deg, #1D4ED8, #0EA5E9)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
    fontSize: '11px', fontWeight: 700, color: '#fff',
    letterSpacing: '0.04em',
    boxShadow: '0 2px 8px rgba(37,99,235,0.3)',
};

const actionBtn = {
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    padding: '5px',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.14s ease',
    flexShrink: 0,
};
