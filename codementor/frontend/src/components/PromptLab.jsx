import React, { useState, useEffect } from 'react';
import { getConversationAnalyses, getPromptProgress } from '../services/api';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, RadarChart, Radar, PolarGrid,
    PolarAngleAxis, PolarRadiusAxis, AreaChart, Area,
} from 'recharts';

// ─── Palette ──────────────────────────────────────────────────────────────────
const B = {
    900: '#0F172A', 800: '#1E293B', 700: '#334155',
    600: '#475569', 500: '#64748B', 400: '#94A3B8',
    200: '#E2E8F0', 100: '#F1F5F9', 50:  '#F8FAFC',
    blue:      '#2563EB', blueLight: '#3B82F6', bluePale:  '#DBEAFE',
    blueGhost: '#EFF6FF', blueDark:  '#1D4ED8',
    green: '#10B981', greenBg: '#ECFDF5',
    amber: '#F59E0B', amberBg: '#FFFBEB',
    red:   '#EF4444', redBg:   '#FEF2F2',
    violet: '#7C3AED', violetBg: '#F5F3FF',
};

const CTX = {
    free_chat:   { label: 'Chat libre',    color: B.blue,   bg: B.blueGhost },
    tp_exercise: { label: 'Exercice TP',   color: B.green,  bg: B.greenBg  },
    learning:    { label: 'Apprentissage', color: B.amber,  bg: B.amberBg  },
    tp_guide:    { label: 'TP Guidé',      color: B.violet, bg: B.violetBg },
};

// ─── Score ring SVG ───────────────────────────────────────────────────────────
function ScoreRing({ score, size = 56 }) {
    const color  = score >= 75 ? B.green : score >= 50 ? B.amber : B.red;
    const r      = (size / 2) - 5;
    const circ   = 2 * Math.PI * r;
    const dash   = circ * (score / 100);
    return (
        <svg width={size} height={size} style={{ flexShrink: 0, transform: 'rotate(-90deg)' }}>
            <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={B[100]} strokeWidth="5"/>
            <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="5"
                strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
                style={{ transition: 'stroke-dasharray 0.6s ease' }}/>
            <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle"
                style={{ fontSize: size * 0.24, fontWeight: 800, fill: color, fontFamily: 'inherit', transform: 'rotate(90deg)', transformOrigin: '50% 50%' }}>
                {score}
            </text>
        </svg>
    );
}

// ─── Dimension bar ────────────────────────────────────────────────────────────
function DimBar({ label, value }) {
    const pct   = value ?? 0;
    const color = pct >= 75 ? B.green : pct >= 50 ? B.amber : B.red;
    return (
        <div style={{ marginBottom: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: B[600] }}>{label}</span>
                <span style={{ fontSize: '12px', fontWeight: 700, color, fontVariantNumeric: 'tabular-nums' }}>{pct}</span>
            </div>
            <div style={{ height: '5px', background: B[100], borderRadius: '99px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${pct}%`, background: `linear-gradient(90deg, ${color}CC, ${color})`, borderRadius: '99px', transition: 'width 0.5s ease' }} />
            </div>
        </div>
    );
}

// ─── Context badge ────────────────────────────────────────────────────────────
function CtxBadge({ ctx }) {
    const c = CTX[ctx] || { label: ctx, color: B[500], bg: B[100] };
    return (
        <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '99px', background: c.bg, color: c.color, letterSpacing: '0.02em', whiteSpace: 'nowrap', border: `1px solid ${c.color}30` }}>
            {c.label}
        </span>
    );
}

// ─── Analysis card ────────────────────────────────────────────────────────────
function AnalysisCard({ a }) {
    const [open,   setOpen]   = useState(false);
    const [hov,    setHov]    = useState(false);
    const score   = a.quality_score ?? 0;
    const ctxMeta = CTX[a.context] || { color: B.blue };
    const time    = new Date(a.created_at).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

    return (
        <div
            onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
            style={{ border: `1px solid ${hov || open ? B.bluePale : B[200]}`, borderLeft: `3px solid ${ctxMeta.color}`, borderRadius: '12px', marginBottom: '8px', background: '#fff', overflow: 'hidden', transition: 'all 0.18s', boxShadow: hov || open ? '0 4px 16px rgba(37,99,235,0.08)' : '0 1px 3px rgba(15,23,42,0.04)' }}>

            {/* Row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '13px 16px', cursor: 'pointer' }} onClick={() => setOpen(o => !o)}>
                <ScoreRing score={score} size={48} />
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '5px', flexWrap: 'wrap' }}>
                        <CtxBadge ctx={a.context} />
                        <span style={{ fontSize: '11px', color: B[400] }}>{time}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '13px', color: B[700], whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.4 }}>
                        {a.message_text}
                    </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    {/* Mini dim bars */}
                    {[a.clarity, a.specificity, a.contextualization, a.structure].map((v, i) => (
                        <div key={i} style={{ width: '4px', height: '28px', borderRadius: '2px', background: B[100], position: 'relative', overflow: 'hidden' }}>
                            <div style={{ position: 'absolute', bottom: 0, width: '100%', background: v >= 75 ? B.green : v >= 50 ? B.amber : B.red, height: `${v ?? 0}%`, borderRadius: '2px', transition: 'height 0.4s' }} />
                        </div>
                    ))}
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={B[400]} strokeWidth="2" style={{ marginLeft: '4px', transition: 'transform 0.18s', transform: open ? 'rotate(180deg)' : 'none' }}>
                        <polyline points="6 9 12 15 18 9"/>
                    </svg>
                </div>
            </div>

            {/* Expanded */}
            {open && (
                <div style={{ borderTop: `1px solid ${B[100]}`, padding: '16px', background: B[50] }}>
                    <div style={{ background: '#fff', border: `1px solid ${B[200]}`, borderRadius: '8px', padding: '11px 14px', fontSize: '13px', color: B[700], marginBottom: '16px', lineHeight: 1.6, fontStyle: 'italic' }}>
                        "{a.message_text}"
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '14px' }}>
                        <div>
                            <DimBar label="Clarté"      value={a.clarity} />
                            <DimBar label="Spécificité" value={a.specificity} />
                        </div>
                        <div>
                            <DimBar label="Contextualisation" value={a.contextualization} />
                            <DimBar label="Structure"          value={a.structure} />
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: a.strengths?.length && a.weaknesses?.length ? '1fr 1fr' : '1fr', gap: '12px' }}>
                        {a.strengths?.length > 0 && (
                            <div style={{ background: B.greenBg, border: `1px solid ${B.green}30`, borderRadius: '8px', padding: '10px 12px' }}>
                                <div style={{ fontSize: '10px', fontWeight: 700, color: B.green, letterSpacing: '0.06em', marginBottom: '6px', textTransform: 'uppercase' }}>Points forts</div>
                                {a.strengths.map((s, i) => (
                                    <div key={i} style={{ display: 'flex', gap: '6px', fontSize: '12px', color: B[700], marginBottom: '3px' }}>
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={B.green} strokeWidth="2.5" style={{ flexShrink: 0, marginTop: '2px' }}><polyline points="20 6 9 17 4 12"/></svg>
                                        {s}
                                    </div>
                                ))}
                            </div>
                        )}
                        {a.weaknesses?.length > 0 && (
                            <div style={{ background: B.redBg, border: `1px solid ${B.red}30`, borderRadius: '8px', padding: '10px 12px' }}>
                                <div style={{ fontSize: '10px', fontWeight: 700, color: B.red, letterSpacing: '0.06em', marginBottom: '6px', textTransform: 'uppercase' }}>Points faibles</div>
                                {a.weaknesses.map((w, i) => (
                                    <div key={i} style={{ display: 'flex', gap: '6px', fontSize: '12px', color: B[700], marginBottom: '3px' }}>
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={B.red} strokeWidth="2.5" style={{ flexShrink: 0, marginTop: '2px' }}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                        {w}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {a.suggestions?.length > 0 && (
                        <div style={{ marginTop: '10px', background: B.blueGhost, border: `1px solid ${B.bluePale}`, borderRadius: '8px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '10px', fontWeight: 700, color: B.blue, letterSpacing: '0.06em', marginBottom: '6px', textTransform: 'uppercase' }}>Suggestions</div>
                            {a.suggestions.map((s, i) => (
                                <div key={i} style={{ display: 'flex', gap: '6px', fontSize: '12px', color: B[700], marginBottom: '3px' }}>
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={B.blue} strokeWidth="2" style={{ flexShrink: 0, marginTop: '2px' }}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                                    {s}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

// ─── Filter bar ───────────────────────────────────────────────────────────────
function FilterBar({ active, onChange, counts }) {
    const opts = [
        { key: 'all',         label: 'Tous',          color: B[600] },
        { key: 'free_chat',   label: 'Chat libre',    color: B.blue },
        { key: 'tp_guide',    label: 'TP Guidé',      color: B.violet },
        { key: 'tp_exercise', label: 'Exercice TP',   color: B.green },
        { key: 'learning',    label: 'Apprentissage', color: B.amber },
    ];
    return (
        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
            {opts.map(o => {
                const isActive = active === o.key;
                return (
                    <button key={o.key} onClick={() => onChange(o.key)}
                        style={{ padding: '5px 12px', borderRadius: '99px', cursor: 'pointer', fontFamily: 'inherit', fontSize: '12px', fontWeight: isActive ? 700 : 500, transition: 'all 0.15s', border: `1.5px solid ${isActive ? o.color : B[200]}`, background: isActive ? o.color : '#fff', color: isActive ? '#fff' : B[600] }}>
                        {o.label}
                        <span style={{ marginLeft: '4px', opacity: 0.75, fontSize: '11px' }}>({counts[o.key] ?? 0})</span>
                    </button>
                );
            })}
        </div>
    );
}

// ─── KPI card ─────────────────────────────────────────────────────────────────
function KpiCard({ label, value, icon, color, sub }) {
    return (
        <div style={{ background: '#fff', border: `1px solid ${B[200]}`, borderRadius: '14px', padding: '18px 20px', borderTop: `3px solid ${color}`, boxShadow: '0 1px 4px rgba(15,23,42,0.04)', transition: 'box-shadow 0.18s', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 12, right: 12, width: 36, height: 36, borderRadius: '9px', background: color + '14', color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {icon}
            </div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: B[400], textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>{label}</div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: B[900], fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
            {sub && <div style={{ fontSize: '11px', color: B[400], marginTop: '5px' }}>{sub}</div>}
        </div>
    );
}

// ─── Badge progression ────────────────────────────────────────────────────────
function ProgressBadge({ icon, name }) {
    return (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '7px 14px', borderRadius: '99px', background: B.blueGhost, border: `1px solid ${B.bluePale}`, fontSize: '13px', fontWeight: 600, color: B.blueDark }}>
            <span style={{ fontSize: '15px' }}>{icon}</span>
            <span>{name}</span>
        </div>
    );
}

// ─── Tooltip recharts ─────────────────────────────────────────────────────────
function ChartTip({ active, payload, label }) {
    if (!active || !payload?.length) return null;
    return (
        <div style={{ background: '#fff', border: `1px solid ${B[200]}`, borderRadius: '10px', padding: '10px 14px', boxShadow: '0 4px 16px rgba(15,23,42,0.1)', fontSize: '12px' }}>
            <div style={{ color: B[500], marginBottom: '4px' }}>{label}</div>
            {payload.map((p, i) => (
                <div key={i} style={{ fontWeight: 700, color: p.color }}>{p.name} : {p.value}</div>
            ))}
        </div>
    );
}

// ─── Composant principal ──────────────────────────────────────────────────────
export default function PromptLab() {
    const [activeTab, setActiveTab] = useState(0);
    const [analyses,  setAnalyses]  = useState([]);
    const [progress,  setProgress]  = useState(null);
    const [filter,    setFilter]    = useState('all');
    const [loading,   setLoading]   = useState(true);

    useEffect(() => {
        Promise.all([
            getConversationAnalyses({ limit: 100 }).then(r => { if (r.data) setAnalyses(r.data); }),
            getPromptProgress().then(r => { if (r.data) setProgress(r.data); }),
        ]).finally(() => setLoading(false));
    }, []);

    const filtered = filter === 'all' ? analyses : analyses.filter(a => a.context === filter);
    const counts   = {
        all:         analyses.length,
        free_chat:   analyses.filter(a => a.context === 'free_chat').length,
        tp_exercise: analyses.filter(a => a.context === 'tp_exercise').length,
        learning:    analyses.filter(a => a.context === 'learning').length,
        tp_guide:    analyses.filter(a => a.context === 'tp_guide').length,
    };

    const avgDim   = key => { const v = analyses.map(a => a[key]).filter(x => x != null); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : 0; };
    const radarData = [
        { dim: 'Clarté',      value: avgDim('clarity') },
        { dim: 'Spécificité', value: avgDim('specificity') },
        { dim: 'Contexte',    value: avgDim('contextualization') },
        { dim: 'Structure',   value: avgDim('structure') },
    ];

    const overallAvg = progress?.overall_avg ?? (analyses.length ? Math.round(analyses.reduce((s, a) => s + (a.quality_score ?? 0), 0) / analyses.length) : null);
    const lastDelta  = progress?.monthly_progress?.slice(-1)[0]?.delta ?? null;
    const bestScore  = analyses.length ? Math.max(...analyses.map(a => a.quality_score ?? 0)) : null;

    const TABS = [
        { label: 'Analyses', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg> },
        { label: 'Progression', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg> },
    ];

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>

            {/* ── Hero ──────────────────────────────────────────────────────── */}
            <div style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 60%, #1D4ED8 100%)', borderRadius: '18px', padding: '28px 36px', position: 'relative', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ position: 'absolute', top: '-60px', right: '-40px', width: '280px', height: '280px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(96,165,250,0.18), transparent 70%)', pointerEvents: 'none' }} />
                <div style={{ position: 'absolute', bottom: '-40px', left: '30%', width: '200px', height: '200px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(52,211,153,0.1), transparent 70%)', pointerEvents: 'none' }} />
                <div style={{ position: 'relative', zIndex: 1 }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'rgba(96,165,250,0.8)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '7px' }}>
                        <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#34D399', boxShadow: '0 0 6px rgba(52,211,153,0.7)' }} />
                        Analyse en temps réel
                    </div>
                    <h2 style={{ fontSize: '26px', fontWeight: 800, color: '#fff', margin: '0 0 8px', letterSpacing: '-0.5px' }}>
                        Qualité de vos <span style={{ background: 'linear-gradient(90deg, #60A5FA, #34D399)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>Prompts IA</span>
                    </h2>
                    <p style={{ color: 'rgba(255,255,255,0.48)', fontSize: '13px', margin: 0, maxWidth: '500px', lineHeight: 1.7 }}>
                        Chaque message envoyé au tuteur IA est analysé automatiquement — clarté, spécificité, contextualisation, structure.
                    </p>
                </div>
            </div>

            {/* ── KPIs ──────────────────────────────────────────────────────── */}
            {!loading && analyses.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
                    <KpiCard label="Prompts analysés" value={analyses.length}
                        color={B.blue} sub={`${counts.free_chat} chat · ${counts.tp_guide} TP guidé`}
                        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>} />
                    <KpiCard label="Score global" value={overallAvg != null ? `${overallAvg}/100` : '—'}
                        color={overallAvg >= 75 ? B.green : overallAvg >= 50 ? B.amber : B.red}
                        sub={overallAvg >= 75 ? 'Excellente qualité' : overallAvg >= 50 ? 'Qualité correcte' : 'À améliorer'}
                        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>} />
                    <KpiCard label="Progression" value={lastDelta != null ? `${lastDelta >= 0 ? '+' : ''}${lastDelta} pts` : '—'}
                        color={lastDelta >= 0 ? B.green : B.red} sub="vs mois précédent"
                        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>} />
                    <KpiCard label="Meilleur score" value={bestScore ?? '—'}
                        color={B.violet} sub="sur tous vos prompts"
                        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>} />
                </div>
            )}

            {/* ── Tabs ──────────────────────────────────────────────────────── */}
            <div style={{ display: 'flex', borderBottom: `2px solid ${B[200]}` }}>
                {TABS.map((t, i) => (
                    <button key={i} onClick={() => setActiveTab(i)}
                        style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '10px 20px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: '13px', fontWeight: activeTab === i ? 700 : 500, color: activeTab === i ? B.blue : B[500], background: 'transparent', borderBottom: `2px solid ${activeTab === i ? B.blue : 'transparent'}`, marginBottom: '-2px', transition: 'all 0.15s' }}>
                        <span style={{ color: activeTab === i ? B.blue : B[400] }}>{t.icon}</span>
                        {t.label}
                    </button>
                ))}
            </div>

            {/* ══ TAB 0 — Analyses ══════════════════════════════════════════ */}
            {activeTab === 0 && (
                loading ? <LoadingState /> :
                analyses.length === 0 ? <EmptyState icon={<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={B[400]} strokeWidth="1.5"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>} title="Aucun prompt analysé" desc="Utilisez le Chat IA ou le module d'Exercices — vos messages seront analysés automatiquement." /> :
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: '20px', alignItems: 'start' }}>

                    {/* Liste */}
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                            <FilterBar active={filter} onChange={setFilter} counts={counts} />
                            <span style={{ fontSize: '12px', color: B[400], fontWeight: 500 }}>{filtered.length} résultat{filtered.length !== 1 ? 's' : ''}</span>
                        </div>
                        {filtered.length === 0 ? (
                            <div style={{ padding: '40px', textAlign: 'center', color: B[400], background: '#fff', borderRadius: '12px', border: `1px solid ${B[200]}`, fontSize: '13px' }}>
                                Aucun message pour ce filtre.
                            </div>
                        ) : (
                            filtered.map(a => <AnalysisCard key={a.id} a={a} />)
                        )}
                    </div>

                    {/* Sidebar : profil radar */}
                    <div style={{ background: '#fff', border: `1px solid ${B[200]}`, borderRadius: '16px', padding: '20px', position: 'sticky', top: '16px', boxShadow: '0 2px 8px rgba(15,23,42,0.05)' }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: B[900], marginBottom: '4px' }}>Profil moyen</div>
                        <div style={{ fontSize: '11px', color: B[400], marginBottom: '14px' }}>Sur {analyses.length} prompts analysés</div>
                        <ResponsiveContainer width="100%" height={190}>
                            <RadarChart data={radarData} cx="50%" cy="50%" outerRadius={68}>
                                <PolarGrid stroke={B[200]} />
                                <PolarAngleAxis dataKey="dim" tick={{ fontSize: 11, fill: B[500], fontFamily: 'inherit' }} />
                                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                                <Radar dataKey="value" stroke={B.blue} fill={B.blue} fillOpacity={0.12} dot={{ r: 3, fill: B.blue }} />
                            </RadarChart>
                        </ResponsiveContainer>
                        <div style={{ marginTop: '8px', borderTop: `1px solid ${B[100]}`, paddingTop: '10px' }}>
                            {radarData.map((d, i) => {
                                const color = d.value >= 75 ? B.green : d.value >= 50 ? B.amber : B.red;
                                return (
                                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '7px' }}>
                                        <span style={{ fontSize: '12px', color: B[600], flex: 1 }}>{d.dim}</span>
                                        <div style={{ width: '60px', height: '4px', background: B[100], borderRadius: '99px', overflow: 'hidden' }}>
                                            <div style={{ height: '100%', width: `${d.value}%`, background: color, borderRadius: '99px', transition: 'width 0.5s' }} />
                                        </div>
                                        <span style={{ fontSize: '12px', fontWeight: 700, color, minWidth: '24px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{d.value}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* ══ TAB 1 — Progression ═══════════════════════════════════════ */}
            {activeTab === 1 && (
                loading ? <LoadingState /> :
                !progress || !progress.monthly_progress?.length ? (
                    <EmptyState
                        icon={<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={B[400]} strokeWidth="1.5"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>}
                        title="Pas encore de progression"
                        desc="Envoyez plusieurs messages dans le chat pour commencer à voir votre évolution mensuelle."
                    />
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>

                        {/* Graphe */}
                        <div style={{ background: '#fff', border: `1px solid ${B[200]}`, borderRadius: '16px', padding: '24px', boxShadow: '0 2px 8px rgba(15,23,42,0.04)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                                <div>
                                    <div style={{ fontSize: '15px', fontWeight: 700, color: B[900], marginBottom: '3px' }}>Évolution du score de qualité</div>
                                    <div style={{ fontSize: '12px', color: B[400] }}>{progress.total_analyses} prompts analysés au total</div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontSize: '28px', fontWeight: 800, color: B.blue, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{overallAvg ?? '—'}</div>
                                    <div style={{ fontSize: '11px', color: B[400] }}>score global</div>
                                </div>
                            </div>
                            <div style={{ height: '220px' }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={progress.monthly_progress} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                                        <defs>
                                            <linearGradient id="blueGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%"  stopColor={B.blue} stopOpacity={0.18}/>
                                                <stop offset="95%" stopColor={B.blue} stopOpacity={0}/>
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="4 4" stroke={B[100]} vertical={false}/>
                                        <XAxis dataKey="month" stroke={B[400]} fontSize={11} axisLine={false} tickLine={false}/>
                                        <YAxis domain={[0, 100]} stroke={B[400]} fontSize={11} axisLine={false} tickLine={false}/>
                                        <Tooltip content={<ChartTip />} cursor={{ stroke: B[200], strokeWidth: 1 }}/>
                                        <Area type="monotone" dataKey="avg_score" name="Score" stroke={B.blue} strokeWidth={2.5} fill="url(#blueGrad)" dot={{ r: 4, fill: B.blue, strokeWidth: 0 }} activeDot={{ r: 6, fill: B.blue, stroke: '#fff', strokeWidth: 2 }}/>
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Mois récents */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                            {progress.monthly_progress.slice(-3).map((m, i) => {
                                const isLast = i === progress.monthly_progress.slice(-3).length - 1;
                                return (
                                    <div key={i} style={{ background: isLast ? B.blueGhost : '#fff', border: `1px solid ${isLast ? B.bluePale : B[200]}`, borderRadius: '14px', padding: '18px', textAlign: 'center', transition: 'all 0.15s' }}>
                                        <div style={{ fontSize: '11px', fontWeight: 700, color: B[400], marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{m.month}</div>
                                        <div style={{ fontSize: '32px', fontWeight: 800, color: isLast ? B.blue : B[800], fontVariantNumeric: 'tabular-nums', lineHeight: 1, marginBottom: '6px' }}>{m.avg_score}</div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', fontSize: '12px', fontWeight: 700, color: m.delta >= 0 ? B.green : B.red, marginBottom: '4px' }}>
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                {m.delta >= 0 ? <polyline points="18 15 12 9 6 15"/> : <polyline points="6 9 12 15 18 9"/>}
                                            </svg>
                                            {Math.abs(m.delta)} pts
                                        </div>
                                        <div style={{ fontSize: '11px', color: B[400] }}>{m.count} messages</div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Badges */}
                        {progress.badges?.length > 0 && (
                            <div style={{ background: '#fff', border: `1px solid ${B[200]}`, borderRadius: '14px', padding: '20px', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
                                <div style={{ fontSize: '13px', fontWeight: 700, color: B[900], marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={B.blue} strokeWidth="2"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg>
                                    Badges obtenus
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                    {progress.badges.map((b, i) => <ProgressBadge key={i} icon={b.icon} name={b.name} />)}
                                </div>
                            </div>
                        )}

                        {/* Répartition contexte */}
                        {(() => {
                            const last = progress.monthly_progress.slice(-1)[0];
                            const ctx  = last?.by_context ?? {};
                            if (!ctx.free_chat && !ctx.tp_exercise && !ctx.learning) return null;
                            return (
                                <div style={{ background: '#fff', border: `1px solid ${B[200]}`, borderRadius: '14px', padding: '20px', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
                                    <div style={{ fontSize: '13px', fontWeight: 700, color: B[900], marginBottom: '16px' }}>Répartition — {last.month}</div>
                                    <DimBar label="Chat libre"    value={ctx.free_chat} />
                                    <DimBar label="Exercice TP"   value={ctx.tp_exercise} />
                                    <DimBar label="Apprentissage" value={ctx.learning} />
                                </div>
                            );
                        })()}
                    </div>
                )
            )}
        </div>
    );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function LoadingState() {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 72, borderRadius: 12 }} />)}
        </div>
    );
}

function EmptyState({ icon, title, desc }) {
    return (
        <div style={{ background: '#fff', border: `1px solid ${B[200]}`, borderRadius: '16px', padding: '60px 20px', textAlign: 'center', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
            <div style={{ width: 56, height: 56, borderRadius: '14px', background: B[50], border: `1px solid ${B[200]}`, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                {icon}
            </div>
            <div style={{ fontSize: '15px', fontWeight: 700, color: B[900], marginBottom: '8px' }}>{title}</div>
            <p style={{ color: B[500], fontSize: '13px', maxWidth: '380px', margin: '0 auto', lineHeight: 1.7 }}>{desc}</p>
        </div>
    );
}
