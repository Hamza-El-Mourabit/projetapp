import React, { useState, useEffect, useRef } from 'react';
import { stopTPSession, getLiveTPEvents, addManualTPEvent, getTPSessions, importTPJson } from '../services/api';

// ─── Formatage mm:ss ──────────────────────────────────────────────────────────
function fmtTime(s) {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    return `${m}:${(s % 60).toString().padStart(2, '0')}`;
}

// ─── Badge d'événement ────────────────────────────────────────────────────────
const EVT_STYLES = {
    active_window: { bg: '#EFF6FF', color: '#2563EB', label: 'Fenêtre' },
    file_modified:  { bg: '#ECFDF5', color: '#059669', label: 'Fichier' },
    compilation:    { bg: '#FFFBEB', color: '#D97706', label: 'Compilation' },
    manual:         { bg: '#F5F3FF', color: '#7C3AED', label: 'Note' },
    help:           { bg: '#FFF1F2', color: '#E11D48', label: 'Aide' },
    bug:            { bg: '#FEF2F2', color: '#DC2626', label: 'Bug' },
};

function EvtBadge({ type }) {
    const s = EVT_STYLES[type] || { bg: '#F1F5F9', color: '#64748B', label: type };
    return (
        <span style={{ background: s.bg, color: s.color, fontSize: '10px', fontWeight: 700,
            padding: '2px 8px', borderRadius: '9999px', whiteSpace: 'nowrap' }}>
            {s.label}
        </span>
    );
}

// ─── Ligne d'événement ────────────────────────────────────────────────────────
function EvtRow({ ev }) {
    const desc = ev.type === 'active_window' ? `Fenêtre : ${ev.data?.window || '—'}`
               : ev.type === 'file_modified'  ? `Fichier : ${ev.data?.file || '—'}`
               : ev.type === 'compilation'     ? `Processus : ${ev.data?.process || '—'}`
               : ev.data?.description || '—';
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 12px',
            borderRadius: '8px', background: '#fff', border: '1px solid #F1F5F9',
            transition: 'border-color 0.12s' }}>
            <span style={{ fontSize: '15px', flexShrink: 0 }}>{ev.icon || '📌'}</span>
            <span style={{ fontSize: '11px', color: '#94A3B8', width: '58px', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                {new Date(ev.time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
            <EvtBadge type={ev.type} />
            <span style={{ flex: 1, fontSize: '13px', color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {desc}
            </span>
        </div>
    );
}

// ─── Composant principal ──────────────────────────────────────────────────────
export default function TPTracker({ autoSession, onSessionChange }) {
    const [session,      setSession]      = useState(null);
    const [events,       setEvents]       = useState([]);
    const [duration,     setDuration]     = useState(0);
    const [patterns,     setPatterns]     = useState(null);
    const [pastSessions, setPastSessions] = useState([]);
    const [manualType,   setManualType]   = useState('manual');
    const [manualDesc,   setManualDesc]   = useState('');
    const [importJson,   setImportJson]   = useState('');
    const [stopping,     setStopping]     = useState(false);

    const timerRef = useRef(null);
    const pollRef  = useRef(null);
    const startTs  = useRef(null);

    // Sync avec la session auto-démarrée depuis App.jsx
    useEffect(() => {
        if (autoSession && !session) {
            setSession(autoSession);
            startTs.current = autoSession.resumed
                ? Date.now() - 0   // session reprise, durée inconnue
                : Date.now();
        }
    }, [autoSession]);

    // Démarrer le timer et le polling quand session devient active
    useEffect(() => {
        if (!session) return;

        clearInterval(timerRef.current);
        clearInterval(pollRef.current);

        // Timer
        const base = startTs.current || Date.now();
        timerRef.current = setInterval(() => {
            setDuration(Math.floor((Date.now() - base) / 1000));
        }, 1000);

        // Polling des événements toutes les 3s
        pollRef.current = setInterval(async () => {
            const live = await getLiveTPEvents(session.session_id);
            if (live.data?.events) setEvents(live.data.events.slice().reverse());
        }, 3000);

        return () => {
            clearInterval(timerRef.current);
            clearInterval(pollRef.current);
        };
    }, [session?.session_id]);

    useEffect(() => {
        loadSessions();
        return () => {
            clearInterval(timerRef.current);
            clearInterval(pollRef.current);
        };
    }, []);

    const loadSessions = async () => {
        const res = await getTPSessions();
        if (res.data) setPastSessions(res.data);
    };

    const stopSession = async () => {
        if (!session) return;
        setStopping(true);
        clearInterval(timerRef.current);
        clearInterval(pollRef.current);

        const res = await stopTPSession(session.session_id);
        if (res.data) {
            setEvents(res.data.timeline?.slice().reverse() || []);
            setPatterns(res.data.patterns || null);
        }
        setSession(null);
        onSessionChange?.(null);
        setDuration(0);
        setStopping(false);
        loadSessions();
    };

    const handleManualEvent = async () => {
        if (!manualDesc.trim() || !session) return;
        await addManualTPEvent(session.session_id, { event_type: manualType, event_data: { description: manualDesc } });
        setManualDesc('');
    };

    const handleImport = async () => {
        if (!importJson.trim() || !session) return;
        const res = await importTPJson({ session_id: session.session_id, json_data: importJson, format_type: 'mixed' });
        if (res.data) { setEvents(res.data.slice().reverse()); setImportJson(''); }
    };

    const isActive = !!session;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

            {/* ── Statut de session ─────────────────────────────────────────── */}
            <div className="card" style={{ padding: '20px 24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        {/* Dot pulsant */}
                        <div style={{ position: 'relative', flexShrink: 0 }}>
                            <div style={{
                                width: '12px', height: '12px', borderRadius: '50%',
                                background: isActive ? '#10B981' : '#94A3B8',
                                boxShadow: isActive ? '0 0 0 3px rgba(16,185,129,0.2)' : 'none',
                                animation: isActive ? 'glowPulse 2s ease-in-out infinite' : 'none',
                            }} />
                        </div>

                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '2px' }}>
                                <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text)' }}>
                                    {isActive ? 'Session active' : 'Session terminée'}
                                </span>
                                {isActive && (
                                    <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 8px',
                                        borderRadius: '9999px', background: '#ECFDF5', color: '#059669',
                                        border: '1px solid #A7F3D0' }}>
                                        LIVE
                                    </span>
                                )}
                            </div>
                            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
                                {isActive
                                    ? (session.resumed
                                        ? 'Session reprise automatiquement à la connexion'
                                        : 'Démarrée automatiquement à votre connexion')
                                    : 'La session redémarrera à votre prochaine connexion'
                                }
                            </p>
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        {isActive && (
                            <div style={{ textAlign: 'right' }}>
                                <div style={{ fontSize: '26px', fontWeight: 800, color: 'var(--blue)',
                                    fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.5px', lineHeight: 1 }}>
                                    {fmtTime(duration)}
                                </div>
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>durée</div>
                            </div>
                        )}
                        {isActive && (
                            <button
                                onClick={stopSession}
                                disabled={stopping}
                                className="btn btn-danger"
                                style={{ padding: '9px 18px' }}
                            >
                                {stopping ? (
                                    <><span className="spinner-dark spinner-sm" />Arrêt…</>
                                ) : (
                                    <>
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                                            <rect x="6" y="6" width="12" height="12" rx="2"/>
                                        </svg>
                                        Terminer la session
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Grille principale ─────────────────────────────────────────── */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>

                {/* Flux d'événements */}
                <div className="card" style={{ padding: '20px 24px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--text)' }}>
                            Flux d'activités
                        </h3>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{events.length} événements</span>
                    </div>

                    {/* Ajout manuel */}
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                        <select
                            className="select"
                            style={{ width: '140px', flexShrink: 0, padding: '8px 30px 8px 10px', fontSize: '13px' }}
                            value={manualType}
                            onChange={e => setManualType(e.target.value)}
                            disabled={!isActive}
                        >
                            <option value="manual">Note</option>
                            <option value="help">Aide</option>
                            <option value="bug">Bug</option>
                        </select>
                        <input
                            className="input"
                            style={{ fontSize: '13px', padding: '8px 12px' }}
                            placeholder="Décrire l'événement…"
                            value={manualDesc}
                            onChange={e => setManualDesc(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') handleManualEvent(); }}
                            disabled={!isActive}
                        />
                        <button
                            className="btn btn-secondary btn-sm"
                            onClick={handleManualEvent}
                            disabled={!isActive || !manualDesc.trim()}
                            style={{ flexShrink: 0 }}
                        >
                            + Ajouter
                        </button>
                    </div>

                    {/* Feed */}
                    <div style={{ maxHeight: '380px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}
                        className="dark-scroll">
                        {events.length === 0 ? (
                            <div className="empty-state" style={{ padding: '32px 0' }}>
                                <div className="empty-state-icon">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5">
                                        <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                                    </svg>
                                </div>
                                <span>{isActive ? 'En attente d\'activité…' : 'Aucun événement enregistré.'}</span>
                            </div>
                        ) : (
                            events.map((ev, i) => <EvtRow key={i} ev={ev} />)
                        )}
                    </div>
                </div>

                {/* Colonne droite */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

                    {/* Analyse de comportement (après stop) */}
                    {patterns && (
                        <div className="card" style={{ padding: '18px 20px' }}>
                            <h3 style={{ margin: '0 0 12px', fontSize: '14px', fontWeight: 700, color: 'var(--text)' }}>
                                Analyse comportementale
                            </h3>
                            {patterns.stagnation?.length > 0 && (
                                <div style={patternRow('var(--warning-bg)', 'var(--warning-border)', 'var(--warning)')}>
                                    ⚠️ <strong>Stagnation</strong> ({patterns.stagnation.length}×) — Bloqué sans coder &gt;5 min
                                </div>
                            )}
                            {patterns.compile_loop?.length > 0 && (
                                <div style={patternRow('var(--info-bg)', 'var(--info-border)', 'var(--blue)')}>
                                    🔄 <strong>Boucle compilation</strong> ({patterns.compile_loop.length}×)
                                </div>
                            )}
                            {patterns.rapid_edits?.length > 0 && (
                                <div style={patternRow('var(--success-bg)', 'var(--success-border)', 'var(--success)')}>
                                    ⚡ <strong>Forte activité</strong> de codage détectée
                                </div>
                            )}
                            {patterns.research_phase?.length > 0 && (
                                <div style={patternRow('var(--surface-alt)', 'var(--border)', 'var(--text-3)')}>
                                    🌐 <strong>Recherche</strong> ({patterns.research_phase.length}×) — Navigateur &gt;3 min
                                </div>
                            )}
                        </div>
                    )}

                    {/* Import JSON */}
                    <div className="card" style={{ padding: '18px 20px' }}>
                        <h3 style={{ margin: '0 0 12px', fontSize: '14px', fontWeight: 700, color: 'var(--text)' }}>
                            Import JSON
                        </h3>
                        <textarea
                            className="input"
                            style={{ height: '90px', resize: 'vertical', fontFamily: 'var(--font-mono)', fontSize: '12px', padding: '10px' }}
                            placeholder='[{"time": "...", "active_window": "VS Code"}]'
                            value={importJson}
                            onChange={e => setImportJson(e.target.value)}
                            disabled={!isActive}
                        />
                        <button
                            className="btn btn-secondary"
                            style={{ width: '100%', marginTop: '10px', fontSize: '13px' }}
                            onClick={handleImport}
                            disabled={!isActive || !importJson.trim()}
                        >
                            Importer
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Historique ────────────────────────────────────────────────── */}
            <div className="card" style={{ padding: '20px 24px' }}>
                <h3 style={{ margin: '0 0 16px', fontSize: '14px', fontWeight: 700, color: 'var(--text)' }}>
                    Historique des sessions
                </h3>
                <div className="table-wrap">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Statut</th>
                                <th>Durée</th>
                                <th>Événements</th>
                            </tr>
                        </thead>
                        <tbody>
                            {pastSessions.map(s => (
                                <tr key={s.id}>
                                    <td>{new Date(s.date).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                                    <td>
                                        <span className={`badge ${s.status === 'active' ? 'badge-success' : 'badge-neutral'}`}>
                                            {s.status === 'active' ? '● Actif' : 'Terminé'}
                                        </span>
                                    </td>
                                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.floor(s.duration / 60)} min</td>
                                    <td>{s.events_count}</td>
                                </tr>
                            ))}
                            {pastSessions.length === 0 && (
                                <tr>
                                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '28px' }}>
                                        Aucune session passée.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

const patternRow = (bg, border, color) => ({
    background: bg,
    border: `1px solid ${border}`,
    borderRadius: '8px',
    padding: '10px 12px',
    fontSize: '12px',
    color: 'var(--text-2)',
    marginBottom: '8px',
    lineHeight: 1.5,
});
