import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Exercises from './components/Exercises';
import Editor from './components/Editor';
import Chat from './components/Chat';
import PromptLab from './components/PromptLab';
import Analytics from './components/Analytics';
import TPTracker from './components/TPTracker';
import AdminTimeline from './components/AdminTimeline';
import AdminPanel from './components/AdminPanel';
import TPGuide from './components/TPGuide';
import Auth from './components/Auth';
import MFASetup from './components/MFASetup';
import { getMe } from './services/api';
import { startTPSession, stopTPSession, getTPSessions } from './services/api';
import './styles/global.css';

// ─── Page metadata ────────────────────────────────────────────────────────────
const PAGE_META = {
    dashboard:      { title: 'Dashboard',           sub: 'Votre progression en un coup d\'œil',         icon: 'grid',      color: '#2563EB' },
    exercises:      { title: 'Exercices IA',         sub: 'Exercices générés et adaptés à votre niveau', icon: 'layers',    color: '#0EA5E9' },
    editor:         { title: 'Éditeur de code',      sub: 'Écrivez, exécutez et soumettez du code',      icon: 'code',      color: '#6366F1' },
    chat:           { title: 'Tuteur IA',             sub: 'Posez vos questions à GPT-4o',                icon: 'chat',      color: '#10B981' },
    prompt:         { title: 'Analyse de Prompts',   sub: 'Qualité de vos messages analysée en temps réel', icon: 'spark',  color: '#F59E0B' },
    analytics:      { title: 'Analytics',            sub: 'Statistiques détaillées de votre progression', icon: 'bar',      color: '#10B981' },
    tp:             { title: 'Suivi TP',              sub: 'Timeline de vos sessions de travaux pratiques', icon: 'clock',   color: '#F59E0B' },
    'tp-guide':     { title: 'Assistant TP Guidé',   sub: 'Guidage socratique sans donner la solution',   icon: 'guide',    color: '#8B5CF6' },
    'admin-panel':  { title: 'Panneau Admin',        sub: 'Gestion des étudiants et supervision',         icon: 'admin',    color: '#EF4444' },
    'admin-timeline':{ title: 'Code Timeline',       sub: 'Analyse des habitudes de rédaction',           icon: 'timeline', color: '#F43F5E' },
};

// ─── SVG Icons ────────────────────────────────────────────────────────────────
const PageIcon = ({ name, size = 18 }) => {
    const icons = {
        grid:     <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
        layers:   <><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></>,
        code:     <><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></>,
        chat:     <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>,
        spark:    <path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/>,
        bar:      <><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></>,
        clock:    <><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></>,
        guide:    <><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></>,
        admin:    <><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></>,
        timeline: <><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/><circle cx="12" cy="7" r="2"/><circle cx="6" cy="13" r="2"/><circle cx="18" cy="8" r="2"/></>,
    };
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            {icons[name]}
        </svg>
    );
};

// ─── Page header ──────────────────────────────────────────────────────────────
function PageHeader({ tab }) {
    const meta = PAGE_META[tab];
    if (!meta || tab === 'dashboard') return null;

    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            marginBottom: '6px',
            paddingBottom: '20px',
            borderBottom: '1px solid var(--border)',
        }}>
            <div style={{
                width: '42px', height: '42px',
                borderRadius: '11px',
                background: meta.color + '14',
                color: meta.color,
                border: `1px solid ${meta.color}28`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
            }}>
                <PageIcon name={meta.icon} size={18} />
            </div>
            <div>
                <h1 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text)', margin: 0, letterSpacing: '-0.3px', lineHeight: 1.2 }}>
                    {meta.title}
                </h1>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '3px 0 0', lineHeight: 1.4 }}>
                    {meta.sub}
                </p>
            </div>
        </div>
    );
}

// ─── App ──────────────────────────────────────────────────────────────────────
function App() {
    const [user,          setUser]          = useState(null);
    const [authLoading,   setAuthLoading]   = useState(true);
    const [activeTab,     setActiveTab]     = useState('dashboard');
    const [pageKey,       setPageKey]       = useState(0);
    const [selectedExercise, setSelectedExercise] = useState(null);
    const [showMFA,       setShowMFA]       = useState(false);
    const [tpSession,     setTpSession]     = useState(null);

    useEffect(() => {
        checkAuth();
        const handleUnauthorized = () => handleLogout();
        window.addEventListener('unauthorized', handleUnauthorized);
        return () => window.removeEventListener('unauthorized', handleUnauthorized);
    }, []);

    // Auto-démarre une session TP dès que l'étudiant est authentifié
    const initTPSession = async () => {
        // 1. Chercher une session active existante (GET, pas besoin de CSRF)
        const listRes = await getTPSessions();
        if (listRes.data) {
            const existing = listRes.data.find(s => s.status === 'active');
            if (existing) {
                setTpSession({ session_id: existing.id, started_at: existing.date, resumed: true });
                return;
            }
        }
        // 2. Aucune session active → en démarrer une nouvelle
        const res = await startTPSession({ watch_path: '.' });
        if (res.data?.session_id) {
            setTpSession(res.data);
        }
    };

    const checkAuth = async () => {
        const res = await getMe();
        if (res.data) {
            setUser(res.data.user);
            initTPSession();
        }
        setAuthLoading(false);
    };

    const handleLogout = async () => {
        if (tpSession?.session_id) {
            try { await stopTPSession(tpSession.session_id); } catch (_) {}
        }
        setTpSession(null);
        setUser(null);
    };

    const handleTabChange = (tab) => {
        if (tab === activeTab) return;
        setActiveTab(tab);
        setPageKey(k => k + 1);
    };

    const handleSelectExercise = (ex) => {
        setSelectedExercise(ex);
        handleTabChange('editor');
    };

    const renderContent = () => {
        switch (activeTab) {
            case 'dashboard':      return <Dashboard setActiveTab={handleTabChange} user={user} />;
            case 'exercises':      return <Exercises onSelectExercise={handleSelectExercise} />;
            case 'editor':         return <Editor exercise={selectedExercise} />;
            case 'chat':           return <Chat />;
            case 'prompt':         return <PromptLab />;
            case 'analytics':      return <Analytics />;
            case 'tp':             return <TPTracker autoSession={tpSession} onSessionChange={setTpSession} />;
            case 'admin-timeline': return <AdminTimeline />;
            case 'admin-panel':    return <AdminPanel />;
            case 'tp-guide':       return <TPGuide />;
            default:               return <Dashboard setActiveTab={handleTabChange} user={user} />;
        }
    };

    // ── Loading screen ────────────────────────────────────────────────────────
    if (authLoading) {
        return (
            <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                height: '100vh', background: 'var(--bg)',
                flexDirection: 'column', gap: '20px',
            }}>
                {/* Animated logo */}
                <div style={{ position: 'relative' }}>
                    <div style={{
                        width: '52px', height: '52px', borderRadius: '14px',
                        background: 'linear-gradient(135deg, #2563EB 0%, #0EA5E9 100%)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 8px 32px rgba(37,99,235,0.35)',
                        animation: 'float 2.4s ease-in-out infinite',
                    }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
                            <polyline points="16 18 22 12 16 6"/>
                            <polyline points="8 6 2 12 8 18"/>
                        </svg>
                    </div>
                    {/* Glow ring */}
                    <div style={{
                        position: 'absolute', inset: '-6px',
                        borderRadius: '20px',
                        background: 'radial-gradient(circle, rgba(37,99,235,0.14), transparent 70%)',
                        animation: 'glowPulse 2s ease-in-out infinite',
                    }} />
                </div>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.3px', marginBottom: '6px' }}>
                        <span style={{ color: 'var(--blue)' }}>Code</span>Mentor
                    </div>
                    <div className="dots-loader" style={{ justifyContent: 'center' }}>
                        <span /><span /><span />
                    </div>
                </div>
            </div>
        );
    }

    if (!user) return <Auth onLogin={(userData) => { setUser(userData); initTPSession(); }} />;

    return (
        <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg)' }}>
            {showMFA && (
                <MFASetup
                    user={user}
                    onUpdate={setUser}
                    onClose={() => setShowMFA(false)}
                />
            )}

            <Sidebar
                activeTab={activeTab}
                setActiveTab={handleTabChange}
                user={user}
                onLogout={handleLogout}
                onShowMFA={() => setShowMFA(true)}
                tpActive={!!tpSession}
            />

            <main style={{
                flex: 1,
                marginLeft: 'var(--sidebar-w)',
                minHeight: '100vh',
                display: 'flex',
                flexDirection: 'column',
            }}>
                {/* Topbar */}
                <div style={{
                    position: 'sticky', top: 0, zIndex: 50,
                    background: 'rgba(244,246,250,0.85)',
                    backdropFilter: 'blur(12px)',
                    WebkitBackdropFilter: 'blur(12px)',
                    borderBottom: '1px solid var(--border)',
                    padding: '0 32px',
                    height: '52px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                }}>
                    {/* Breadcrumb */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--text-muted)' }}>
                        <span style={{ fontWeight: 500 }}>CodeMentor</span>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                        <span style={{ fontWeight: 600, color: 'var(--text-2)' }}>
                            {PAGE_META[activeTab]?.title || 'Dashboard'}
                        </span>
                    </div>

                    {/* Right: user info pill */}
                    <div style={{
                        display: 'flex', alignItems: 'center', gap: '8px',
                        padding: '4px 12px 4px 6px',
                        borderRadius: 'var(--r-full)',
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        boxShadow: 'var(--shadow-xs)',
                        cursor: 'default',
                    }}>
                        <div style={{
                            width: '24px', height: '24px', borderRadius: '6px',
                            background: 'linear-gradient(135deg, #2563EB, #0EA5E9)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '10px', fontWeight: 700, color: '#fff', letterSpacing: '0.04em',
                        }}>
                            {(user?.name || 'U').split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase()}
                        </div>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-2)' }}>
                            {user?.name?.split(' ')[0] || 'Utilisateur'}
                        </span>
                        {user?.level && (
                            <span style={{
                                fontSize: '10px', fontWeight: 700,
                                padding: '2px 7px', borderRadius: 'var(--r-full)',
                                background: user.level === 'Avancé' ? 'rgba(139,92,246,.12)' : user.level === 'Intermédiaire' ? 'rgba(245,158,11,.12)' : 'rgba(16,185,129,.12)',
                                color: user.level === 'Avancé' ? '#8B5CF6' : user.level === 'Intermédiaire' ? '#D97706' : '#059669',
                            }}>
                                {user.level}
                            </span>
                        )}
                    </div>
                </div>

                {/* Page content */}
                <div style={{ flex: 1, padding: '28px 32px 40px', maxWidth: '1400px', width: '100%' }}>
                    <div key={pageKey} className="anim-fade-up" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                        <PageHeader tab={activeTab} />
                        {renderContent()}
                    </div>
                </div>
            </main>
        </div>
    );
}

export default App;
