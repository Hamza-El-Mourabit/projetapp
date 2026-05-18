import React, { useEffect, useState } from 'react';
import { getAnalytics, getSubmissions } from '../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';

// ─── Greeting ─────────────────────────────────────────────────────────────────
function greeting() {
    const h = new Date().getHours();
    if (h < 5)  return 'Bonne nuit';
    if (h < 12) return 'Bonjour';
    if (h < 18) return 'Bon après-midi';
    return 'Bonsoir';
}

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ label, value, sub, icon, accent, trend }) {
    return (
        <div style={statCard(accent)} className="anim-fade-up">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}>
                    <div style={statLabel}>{label}</div>
                    <div style={statValue}>{value}</div>
                    {sub && <div style={statSub}>{sub}</div>}
                </div>
                <div style={iconBox(accent)}>{icon}</div>
            </div>
            {trend !== undefined && (
                <div style={trendRow}>
                    <div style={progressTrack}>
                        <div style={{ ...progressFill, width: `${Math.min(100, trend)}%`, background: accent }} />
                    </div>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                        {trend}%
                    </span>
                </div>
            )}
        </div>
    );
}

// ─── Chart tooltip ────────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label }) {
    if (!active || !payload?.length) return null;
    return (
        <div style={tooltip}>
            <div style={{ color: 'var(--text-muted)', fontSize: '11px', marginBottom: '3px' }}>{label}</div>
            <div style={{ fontWeight: 700, color: 'var(--blue)', fontSize: '15px', fontVariantNumeric: 'tabular-nums' }}>
                {payload[0].value} pts
            </div>
        </div>
    );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────
const Sk = ({ w = '100%', h = '20px', r = '8px' }) => (
    <div className="skeleton" style={{ width: w, height: h, borderRadius: r }} />
);

// ─── Language dot ─────────────────────────────────────────────────────────────
const LANG_COLORS = {
    Python: '#3B82F6', Java: '#F59E0B', 'C++': '#EF4444',
    JavaScript: '#F59E0B', C: '#6366F1', Go: '#0EA5E9', Rust: '#F97316',
};
function LangBadge({ lang }) {
    const color = LANG_COLORS[lang] || 'var(--text-muted)';
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px',
            fontWeight: 600, color, background: color + '14', padding: '2px 8px',
            borderRadius: '9999px', border: `1px solid ${color}30` }}>
            {lang}
        </span>
    );
}

// ─── Score badge ──────────────────────────────────────────────────────────────
function ScoreBadge({ score }) {
    const cls = score >= 80 ? 'badge-success' : score >= 50 ? 'badge-warning' : 'badge-error';
    return <span className={`badge ${cls}`} style={{ fontVariantNumeric: 'tabular-nums' }}>{score}/100</span>;
}

// ─── Quick action card ────────────────────────────────────────────────────────
function ActionCard({ tab, label, desc, accent, icon, onClick }) {
    const [hov, setHov] = useState(false);
    return (
        <button
            style={actionCard(hov, accent)}
            onClick={() => onClick(tab)}
            onMouseEnter={() => setHov(true)}
            onMouseLeave={() => setHov(false)}
        >
            <div style={actionIcon(accent)}>{icon}</div>
            <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text)', marginBottom: '3px' }}>{label}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.4 }}>{desc}</div>
            <div style={actionArrow(hov, accent)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                </svg>
            </div>
        </button>
    );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function Dashboard({ setActiveTab, user }) {
    const [analytics, setAnalytics] = useState(null);
    const [subs, setSubs]           = useState([]);
    const [loading, setLoading]     = useState(true);

    useEffect(() => {
        (async () => {
            setLoading(true);
            const [anRes, subRes] = await Promise.all([getAnalytics(), getSubmissions()]);
            if (anRes.data)  setAnalytics(anRes.data);
            if (subRes.data) setSubs(subRes.data.slice(0, 6));
            setLoading(false);
        })();
    }, []);

    const firstName = user?.name?.split(' ')[0] || 'Étudiant';
    const avgScore  = analytics?.avg_score ?? 0;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

            {/* ── Hero banner ──────────────────────────────────────────────── */}
            <div style={hero} className="anim-fade-up">
                {/* Animated grid */}
                <div style={heroBg} />
                {/* Moving orbs */}
                <div style={{ position:'absolute', top:'-60px', right:'5%', width:'320px', height:'320px', borderRadius:'50%', background:'radial-gradient(circle, rgba(37,99,235,0.28), transparent 65%)', pointerEvents:'none', animation:'float 9s ease-in-out infinite' }} />
                <div style={{ position:'absolute', bottom:'-80px', right:'25%', width:'220px', height:'220px', borderRadius:'50%', background:'radial-gradient(circle, rgba(14,165,233,0.18), transparent 65%)', pointerEvents:'none', animation:'float 12s ease-in-out infinite reverse' }} />
                <div style={{ position:'absolute', top:'20%', right:'0', width:'180px', height:'180px', borderRadius:'50%', background:'radial-gradient(circle, rgba(99,102,241,0.15), transparent 70%)', pointerEvents:'none' }} />

                <div style={{ position: 'relative', zIndex: 1 }}>
                    <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: 600, marginBottom: '10px', letterSpacing: '0.08em', textTransform: 'uppercase', display:'flex', alignItems:'center', gap:'7px' }}>
                        <div style={{ width:6, height:6, borderRadius:'50%', background:'#34D399', boxShadow:'0 0 6px rgba(52,211,153,0.6)' }} />
                        {greeting()}
                    </div>
                    <h1 style={{ fontSize: '32px', fontWeight: 800, color: '#fff', margin: '0 0 6px', letterSpacing: '-0.8px', lineHeight: 1.1 }}>
                        {firstName}
                        {user?.level && (
                            <span style={{ ...levelChip, ...LEVEL_STYLES[user.level] }}>
                                {user.level}
                            </span>
                        )}
                    </h1>
                    <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.45)', margin: '0 0 28px', maxWidth: '400px', lineHeight: 1.65 }}>
                        Chaque exercice vous rapproche de l'excellence.{' '}
                        <span style={{ color: 'rgba(255,255,255,0.7)', fontWeight: 500 }}>Continuez votre progression.</span>
                    </p>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <button onClick={() => setActiveTab('exercises')}
                            style={{ display:'flex', alignItems:'center', gap:'8px', padding:'10px 20px', borderRadius:'10px', border:'none', cursor:'pointer', fontFamily:'inherit', fontSize:'13px', fontWeight:700, color:'#fff', background:'linear-gradient(135deg, #2563EB, #1D4ED8)', boxShadow:'0 8px 20px rgba(37,99,235,0.4)', transition:'all 0.2s' }}
                            onMouseEnter={e => { e.currentTarget.style.transform='translateY(-1px)'; e.currentTarget.style.boxShadow='0 12px 28px rgba(37,99,235,0.5)'; }}
                            onMouseLeave={e => { e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='0 8px 20px rgba(37,99,235,0.4)'; }}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                            Nouvel exercice
                        </button>
                        <button onClick={() => setActiveTab('chat')}
                            style={{ display:'flex', alignItems:'center', gap:'8px', padding:'10px 20px', borderRadius:'10px', border:'1px solid rgba(255,255,255,0.14)', cursor:'pointer', fontFamily:'inherit', fontSize:'13px', fontWeight:600, color:'rgba(255,255,255,0.75)', background:'rgba(255,255,255,0.06)', backdropFilter:'blur(8px)', transition:'all 0.2s' }}
                            onMouseEnter={e => { e.currentTarget.style.background='rgba(255,255,255,0.1)'; e.currentTarget.style.color='#fff'; }}
                            onMouseLeave={e => { e.currentTarget.style.background='rgba(255,255,255,0.06)'; e.currentTarget.style.color='rgba(255,255,255,0.75)'; }}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
                            Tuteur IA
                        </button>
                        <button onClick={() => setActiveTab('tp-guide')}
                            style={{ display:'flex', alignItems:'center', gap:'8px', padding:'10px 20px', borderRadius:'10px', border:'1px solid rgba(52,211,153,0.25)', cursor:'pointer', fontFamily:'inherit', fontSize:'13px', fontWeight:600, color:'#34D399', background:'rgba(52,211,153,0.08)', backdropFilter:'blur(8px)', transition:'all 0.2s' }}
                            onMouseEnter={e => { e.currentTarget.style.background='rgba(52,211,153,0.14)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background='rgba(52,211,153,0.08)'; }}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                            Assistant TP
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Stat cards ───────────────────────────────────────────────── */}
            {loading ? (
                <div style={statsGrid}>
                    {[1,2,3,4].map(i => (
                        <div key={i} className="card"><Sk h="90px" /></div>
                    ))}
                </div>
            ) : (
                <div style={statsGrid} className="stagger">
                    <StatCard
                        label="Exercices réalisés"
                        value={analytics?.total_exercises ?? 0}
                        sub="exercices au total"
                        accent="var(--blue)"
                        trend={Math.min(100, (analytics?.total_exercises ?? 0) * 5)}
                        icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>}
                    />
                    <StatCard
                        label="Score moyen"
                        value={avgScore}
                        sub="points / 100"
                        accent="var(--cyan)"
                        trend={avgScore}
                        icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
                    />
                    <StatCard
                        label="Taux de réussite"
                        value={`${analytics?.success_rate ?? 0}%`}
                        sub="soumissions ≥ 50 pts"
                        accent="var(--emerald)"
                        trend={analytics?.success_rate ?? 0}
                        icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><polyline points="20 6 9 17 4 12"/></svg>}
                    />
                    <StatCard
                        label="Sessions TP"
                        value={analytics?.total_tp_sessions ?? 0}
                        sub="sessions enregistrées"
                        accent="var(--amber)"
                        trend={Math.min(100, (analytics?.total_tp_sessions ?? 0) * 10)}
                        icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>}
                    />
                </div>
            )}

            {/* ── Chart + activity ─────────────────────────────────────────── */}
            <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '20px' }}>

                {/* Chart */}
                <div className="card anim-fade-up" style={{ padding: '24px' }}>
                    <div style={rowBetween}>
                        <h2 className="section-title">Progression des scores</h2>
                        <span className="badge badge-neutral">7 derniers jours</span>
                    </div>
                    <div style={{ marginTop: '20px' }}>
                        {loading ? (
                            <Sk h="220px" r="10px" />
                        ) : analytics?.score_progression?.length > 0 ? (
                            <div style={{ height: '220px' }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={analytics.score_progression}
                                        margin={{ top: 4, right: 4, bottom: 0, left: -28 }}>
                                        <defs>
                                            <linearGradient id="blueGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%"  stopColor="#2563EB" stopOpacity={0.18}/>
                                                <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" vertical={false}/>
                                        <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94A3B8', fontFamily: 'Inter' }}
                                            axisLine={false} tickLine={false}/>
                                        <YAxis tick={{ fontSize: 10, fill: '#94A3B8', fontFamily: 'Inter' }}
                                            axisLine={false} tickLine={false} domain={[0, 100]}/>
                                        <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#E2E8F0', strokeWidth: 1 }}/>
                                        <Area type="monotone" dataKey="score"
                                            stroke="#2563EB" strokeWidth={2.5}
                                            fill="url(#blueGrad)"
                                            dot={{ r: 3.5, fill: '#2563EB', strokeWidth: 0 }}
                                            activeDot={{ r: 5.5, fill: '#2563EB', strokeWidth: 2, stroke: '#fff' }}
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            <div className="empty-state" style={{ padding: '32px 0' }}>
                                <div className="empty-state-icon">
                                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5">
                                        <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
                                        <line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>
                                    </svg>
                                </div>
                                <span>Commencez un exercice pour voir votre progression.</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Recent submissions */}
                <div className="card anim-fade-up" style={{ padding: '24px' }}>
                    <div style={rowBetween}>
                        <h2 className="section-title">Dernières soumissions</h2>
                        <button className="btn btn-ghost btn-sm" onClick={() => setActiveTab('analytics')}>
                            Tout voir
                        </button>
                    </div>
                    <div style={{ marginTop: '16px' }}>
                        {loading ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {[1,2,3,4].map(i => <Sk key={i} h="46px" r="8px"/>)}
                            </div>
                        ) : subs.length === 0 ? (
                            <div className="empty-state" style={{ padding: '28px 0' }}>
                                <div className="empty-state-icon">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5">
                                        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
                                        <polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/>
                                    </svg>
                                </div>
                                <span>Aucune soumission pour l'instant.</span>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
                                {subs.map((sub, idx) => (
                                    <div key={sub.id} style={{
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                        padding: '10px 0',
                                        borderBottom: idx < subs.length - 1 ? '1px solid var(--border)' : 'none',
                                    }}>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text)' }}>
                                                Ex. #{sub.exercise_id}
                                            </div>
                                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                                {new Date(sub.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                        </div>
                                        <ScoreBadge score={sub.score}/>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Quick action cards ───────────────────────────────────────── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                <ActionCard
                    tab="exercises" onClick={setActiveTab}
                    label="Exercices IA"
                    desc="Générer un exercice personnalisé à votre niveau"
                    accent="#2563EB"
                    icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>}
                />
                <ActionCard
                    tab="chat" onClick={setActiveTab}
                    label="Tuteur IA"
                    desc="Posez n'importe quelle question de programmation"
                    accent="#0EA5E9"
                    icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>}
                />
                <ActionCard
                    tab="analytics" onClick={setActiveTab}
                    label="Analytics"
                    desc="Consultez vos statistiques et votre évolution"
                    accent="#10B981"
                    icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>}
                />
            </div>
        </div>
    );
}

// ─── Level config ─────────────────────────────────────────────────────────────

const LEVEL_ICONS  = { 'Débutant': '', 'Intermédiaire': '', 'Avancé': '' };
const LEVEL_STYLES = {
    'Débutant':      { background: 'rgba(16,185,129,0.18)',  color: '#34D399', border: '1px solid rgba(52,211,153,0.3)' },
    'Intermédiaire': { background: 'rgba(245,158,11,0.18)',  color: '#FCD34D', border: '1px solid rgba(252,211,77,0.3)' },
    'Avancé':        { background: 'rgba(139,92,246,0.2)',   color: '#A78BFA', border: '1px solid rgba(167,139,250,0.3)' },
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const hero = {
    background: 'linear-gradient(145deg, #020617 0%, #0A1628 40%, #0D1F40 70%, #071222 100%)',
    borderRadius: '20px',
    padding: '40px 44px',
    position: 'relative',
    overflow: 'hidden',
    border: '1px solid rgba(255,255,255,0.07)',
    boxShadow: '0 12px 48px rgba(2,6,23,0.7), inset 0 1px 0 rgba(255,255,255,0.05)',
    minHeight: '220px',
};

const heroBg = {
    position: 'absolute', inset: 0, zIndex: 0, opacity: 0.04,
    backgroundImage: `linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px),
                      linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)`,
    backgroundSize: '40px 40px',
    pointerEvents: 'none',
};

const glow1 = { position:'absolute', right:'-60px', top:'-60px', width:'260px', height:'260px', borderRadius:'50%',
    background:'radial-gradient(circle, rgba(37,99,235,0.22), transparent 70%)', pointerEvents:'none' };
const glow2 = { position:'absolute', right:'60px', bottom:'-80px', width:'180px', height:'180px', borderRadius:'50%',
    background:'radial-gradient(circle, rgba(14,165,233,0.16), transparent 70%)', pointerEvents:'none' };
const glow3 = { position:'absolute', left:'-40px', bottom:'-40px', width:'160px', height:'160px', borderRadius:'50%',
    background:'radial-gradient(circle, rgba(99,102,241,0.12), transparent 70%)', pointerEvents:'none' };

const levelChip = {
    display: 'inline-flex', alignItems: 'center', gap: '4px',
    marginLeft: '12px', fontSize: '11px', fontWeight: 700,
    padding: '3px 10px', borderRadius: '9999px',
    verticalAlign: 'middle', letterSpacing: '0.02em',
};

const statsGrid = {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '16px',
};

const statCard = (accent) => ({
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '14px',
    padding: '20px 22px',
    boxShadow: 'var(--shadow-sm)',
    borderTop: `3px solid ${accent}`,
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s',
    cursor: 'default',
    position: 'relative',
    overflow: 'hidden',
});

const statLabel = { fontSize: '12px', color: 'var(--text-3)', fontWeight: 500, marginBottom: '6px' };
const statValue = { fontSize: '30px', fontWeight: 800, color: 'var(--text)', lineHeight: 1, letterSpacing: '-1px', fontVariantNumeric: 'tabular-nums' };
const statSub   = { fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' };

const iconBox = (accent) => ({
    width: '42px', height: '42px', borderRadius: '10px',
    background: accent + '14', color: accent,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
});

const trendRow = {
    display: 'flex', alignItems: 'center', gap: '8px',
};
const progressTrack = {
    flex: 1, height: '4px', background: 'var(--surface-alt)',
    borderRadius: '9999px', overflow: 'hidden',
};
const progressFill = {
    height: '100%', borderRadius: '9999px',
    transition: 'width 0.8s cubic-bezier(0.16, 1, 0.3, 1)',
};

const tooltip = {
    background: '#fff', border: '1px solid var(--border)',
    borderRadius: '10px', padding: '10px 14px',
    boxShadow: 'var(--shadow-md)',
};

const rowBetween = {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
};

const actionCard = (hov, accent) => ({
    background: hov ? 'var(--surface)' : 'var(--surface)',
    border: `1px solid ${hov ? accent + '40' : 'var(--border)'}`,
    borderRadius: '14px',
    padding: '22px',
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'all 0.22s var(--ease-out)',
    transform: hov ? 'translateY(-4px)' : 'none',
    boxShadow: hov ? `0 12px 32px ${accent}22, 0 0 0 1px ${accent}18, var(--shadow-md)` : 'var(--shadow-sm)',
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    fontFamily: "'Plus Jakarta Sans', sans-serif",
});

const actionIcon = (accent) => ({
    width: '40px', height: '40px', borderRadius: '10px',
    background: accent + '14', color: accent,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    marginBottom: '10px',
});

const actionArrow = (hov, accent) => ({
    position: 'absolute', top: '18px', right: '18px',
    color: hov ? accent : 'var(--text-muted)',
    transition: 'all 0.2s',
    transform: hov ? 'translateX(3px)' : 'none',
});
