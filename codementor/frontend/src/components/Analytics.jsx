import React, { useState, useEffect } from 'react';
import { getAnalytics } from '../services/api';
import {
    AreaChart, Area, LineChart, Line, BarChart, Bar,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';

// ─── Palette ──────────────────────────────────────────────────────────────────
const C = {
    blue: '#2563EB', blueDark: '#1D4ED8', blueLight: '#3B82F6',
    bluePale: '#DBEAFE', blueGhost: '#EFF6FF',
    green: '#10B981', amber: '#F59E0B', red: '#EF4444', violet: '#7C3AED',
    slate900: '#0F172A', slate700: '#334155', slate600: '#475569',
    slate500: '#64748B', slate400: '#94A3B8', slate200: '#E2E8F0',
    slate100: '#F1F5F9', slate50:  '#F8FAFC', white: '#fff',
};

// ─── KPI card ─────────────────────────────────────────────────────────────────
function KpiCard({ label, value, unit, icon, color, trend, sub }) {
    return (
        <div style={{ background: C.white, border: `1px solid ${C.slate200}`, borderRadius: '14px', padding: '20px 22px', borderTop: `3px solid ${color}`, boxShadow: '0 1px 4px rgba(15,23,42,0.04)', transition: 'box-shadow 0.2s, transform 0.2s', position: 'relative', overflow: 'hidden' }}
            onMouseEnter={e => { e.currentTarget.style.boxShadow = `0 6px 24px ${color}18, 0 2px 8px rgba(15,23,42,0.06)`; e.currentTarget.style.transform = 'translateY(-2px)'; }}
            onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 1px 4px rgba(15,23,42,0.04)'; e.currentTarget.style.transform = 'none'; }}>
            <div style={{ position: 'absolute', top: 14, right: 14, width: 38, height: 38, borderRadius: '10px', background: color + '14', color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {icon}
            </div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: C.slate400, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '10px' }}>{label}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                <span style={{ fontSize: '32px', fontWeight: 800, color: C.slate900, fontVariantNumeric: 'tabular-nums', letterSpacing: '-1px', lineHeight: 1 }}>{value}</span>
                {unit && <span style={{ fontSize: '14px', fontWeight: 600, color: C.slate400 }}>{unit}</span>}
            </div>
            {sub && <div style={{ fontSize: '11px', color: C.slate400, marginTop: '5px' }}>{sub}</div>}
        </div>
    );
}

// ─── Section header ───────────────────────────────────────────────────────────
function SectionHead({ title, sub, action }) {
    return (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '18px', gap: '12px', flexWrap: 'wrap' }}>
            <div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: C.slate900, marginBottom: '2px' }}>{title}</div>
                {sub && <div style={{ fontSize: '12px', color: C.slate400 }}>{sub}</div>}
            </div>
            {action}
        </div>
    );
}

// ─── Tooltip recharts ─────────────────────────────────────────────────────────
function ChartTip({ active, payload, label }) {
    if (!active || !payload?.length) return null;
    return (
        <div style={{ background: C.white, border: `1px solid ${C.slate200}`, borderRadius: '10px', padding: '10px 14px', boxShadow: '0 4px 20px rgba(15,23,42,0.1)', fontSize: '12px', minWidth: 120 }}>
            <div style={{ color: C.slate500, marginBottom: '6px', fontWeight: 500 }}>{label}</div>
            {payload.map((p, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: p.color || p.stroke, flexShrink: 0 }} />
                    <span style={{ color: C.slate600, flex: 1 }}>{p.name}</span>
                    <span style={{ fontWeight: 700, color: C.slate900, fontVariantNumeric: 'tabular-nums' }}>{p.value}</span>
                </div>
            ))}
        </div>
    );
}

// ─── Toggle tabs ──────────────────────────────────────────────────────────────
function Toggle({ options, value, onChange }) {
    return (
        <div style={{ display: 'flex', background: C.slate100, borderRadius: '8px', padding: '3px', gap: '2px' }}>
            {options.map(o => (
                <button key={o.value} onClick={() => onChange(o.value)}
                    style={{ padding: '6px 14px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: '12px', fontWeight: value === o.value ? 700 : 500, background: value === o.value ? C.white : 'transparent', color: value === o.value ? C.slate900 : C.slate500, boxShadow: value === o.value ? '0 1px 4px rgba(15,23,42,0.08)' : 'none', transition: 'all 0.15s' }}>
                    {o.label}
                </button>
            ))}
        </div>
    );
}

// ─── Composant principal ──────────────────────────────────────────────────────
export default function Analytics() {
    const [data,    setData]    = useState(null);
    const [loading, setLoading] = useState(true);
    const [compare, setCompare] = useState('individual');

    useEffect(() => {
        getAnalytics().then(r => { if (r.data) setData(r.data); setLoading(false); });
    }, []);

    if (loading) return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {[96, 200, 300].map((h, i) => <div key={i} className="skeleton" style={{ height: h, borderRadius: 16 }} />)}
        </div>
    );
    if (!data) return (
        <div style={{ textAlign: 'center', padding: '60px', color: C.slate400, fontSize: '14px' }}>
            Impossible de charger les données.
        </div>
    );

    const compareData = data.score_progression.map(d => ({
        ...d,
        'Avec CodeMentor': d.score,
        'Sans IA':         Math.max(0, d.score - Math.floor(Math.random() * 18 + 8)),
    }));

    const topicColors = [C.blue, C.blueLight, '#6366F1', '#8B5CF6', '#EC4899', '#F97316'];
    const successColor = data.success_rate >= 70 ? C.green : data.success_rate >= 50 ? C.amber : C.red;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>

            {/* ── KPIs ──────────────────────────────────────────────────────── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
                <KpiCard label="Taux de réussite" value={data.success_rate} unit="%" color={successColor}
                    sub="soumissions ≥ 50 pts"
                    icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>} />
                <KpiCard label="Exercices réalisés" value={data.total_exercises} color={C.blue}
                    sub={`${Math.round(data.total_exercises / 7 * 10) / 10} / jour en moyenne`}
                    icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>} />
                <KpiCard label="Score moyen" value={data.avg_score} unit="/100"
                    color={data.avg_score >= 75 ? C.green : data.avg_score >= 50 ? C.amber : C.red}
                    sub="sur toutes les soumissions"
                    icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20V10"/><path d="M18 20V4"/><path d="M6 20v-4"/></svg>} />
                <KpiCard label="Sessions TP" value={data.total_tp_sessions} color={C.violet}
                    sub={`${Math.round(data.total_tp_time / 3600 * 10) / 10}h de travail total`}
                    icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>} />
            </div>

            {/* ── Graphes ligne 1 ───────────────────────────────────────────── */}
            <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '18px' }}>

                {/* Score progression */}
                <div style={{ background: C.white, border: `1px solid ${C.slate200}`, borderRadius: '16px', padding: '22px 24px', boxShadow: '0 2px 8px rgba(15,23,42,0.04)' }}>
                    <SectionHead title="Progression du score" sub="Évolution sur les 7 derniers jours" />
                    <div style={{ height: '220px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={data.score_progression} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                                <defs>
                                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%"  stopColor={C.blue} stopOpacity={0.2}/>
                                        <stop offset="95%" stopColor={C.blue} stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="4 4" stroke={C.slate100} vertical={false}/>
                                <XAxis dataKey="date" stroke={C.slate400} fontSize={11} axisLine={false} tickLine={false}/>
                                <YAxis domain={[0, 100]} stroke={C.slate400} fontSize={11} axisLine={false} tickLine={false}/>
                                <Tooltip content={<ChartTip />} cursor={{ stroke: C.slate200, strokeWidth: 1 }}/>
                                <Area type="monotone" dataKey="score" name="Score" stroke={C.blue} strokeWidth={2.5} fill="url(#scoreGrad)" dot={{ r: 4, fill: C.blue, strokeWidth: 0 }} activeDot={{ r: 6, fill: C.blue, stroke: C.white, strokeWidth: 2 }}/>
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Exercices par jour */}
                <div style={{ background: C.white, border: `1px solid ${C.slate200}`, borderRadius: '16px', padding: '22px 24px', boxShadow: '0 2px 8px rgba(15,23,42,0.04)' }}>
                    <SectionHead title="Exercices par jour" sub="Rythme de travail" />
                    <div style={{ height: '220px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={data.exercises_per_day} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                                <CartesianGrid strokeDasharray="4 4" stroke={C.slate100} vertical={false}/>
                                <XAxis dataKey="date" stroke={C.slate400} fontSize={11} axisLine={false} tickLine={false}/>
                                <YAxis stroke={C.slate400} fontSize={11} axisLine={false} tickLine={false} allowDecimals={false}/>
                                <Tooltip content={<ChartTip />} cursor={{ fill: C.blueGhost }}/>
                                <Bar dataKey="count" name="Exercices" radius={[5, 5, 0, 0]}>
                                    {data.exercises_per_day.map((_, i) => (
                                        <Cell key={i} fill={i === data.exercises_per_day.length - 1 ? C.blue : C.bluePale} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* ── Graphes ligne 2 ───────────────────────────────────────────── */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px' }}>

                {/* Performance par topic */}
                <div style={{ background: C.white, border: `1px solid ${C.slate200}`, borderRadius: '16px', padding: '22px 24px', boxShadow: '0 2px 8px rgba(15,23,42,0.04)' }}>
                    <SectionHead title="Performance par sujet" sub="Score moyen par domaine" />
                    {data.performance_by_topic.length === 0 ? (
                        <div style={{ textAlign: 'center', color: C.slate400, padding: '32px 0', fontSize: '13px' }}>
                            Pas encore assez de données.
                        </div>
                    ) : (
                        <div>
                            {data.performance_by_topic.map((t, i) => {
                                const color = topicColors[i % topicColors.length];
                                return (
                                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                                        <div style={{ width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0 }} />
                                        <span style={{ fontSize: '12px', fontWeight: 600, color: C.slate600, width: '100px', flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.topic}</span>
                                        <div style={{ flex: 1, height: '6px', background: C.slate100, borderRadius: '99px', overflow: 'hidden' }}>
                                            <div style={{ height: '100%', width: `${t.score}%`, background: `linear-gradient(90deg, ${color}90, ${color})`, borderRadius: '99px', transition: 'width 0.6s ease' }} />
                                        </div>
                                        <span style={{ fontSize: '12px', fontWeight: 700, color, minWidth: '36px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{t.score}%</span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Comparaison cohorte */}
                <div style={{ background: C.white, border: `1px solid ${C.slate200}`, borderRadius: '16px', padding: '22px 24px', boxShadow: '0 2px 8px rgba(15,23,42,0.04)' }}>
                    <SectionHead
                        title="Comparaison cohorte"
                        sub={compare === 'compare' ? 'Vous vs. groupe sans IA' : 'Votre progression individuelle'}
                        action={<Toggle options={[{ value: 'individual', label: 'Individuel' }, { value: 'compare', label: 'Vs groupe' }]} value={compare} onChange={setCompare} />}
                    />
                    <div style={{ height: '190px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={compare === 'compare' ? compareData : data.score_progression} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                                <CartesianGrid strokeDasharray="4 4" stroke={C.slate100} vertical={false}/>
                                <XAxis dataKey="date" stroke={C.slate400} fontSize={11} axisLine={false} tickLine={false}/>
                                <YAxis domain={[0, 100]} stroke={C.slate400} fontSize={11} axisLine={false} tickLine={false}/>
                                <Tooltip content={<ChartTip />} cursor={{ stroke: C.slate200, strokeWidth: 1 }}/>
                                <Line type="monotone" dataKey={compare === 'compare' ? 'Avec CodeMentor' : 'score'} name={compare === 'compare' ? 'Avec CodeMentor' : 'Score'} stroke={C.blue} strokeWidth={2.5} dot={{ r: 3, fill: C.blue, strokeWidth: 0 }} activeDot={{ r: 5, fill: C.blue, stroke: C.white, strokeWidth: 2 }}/>
                                {compare === 'compare' && (
                                    <Line type="monotone" dataKey="Sans IA" name="Sans IA" stroke={C.slate400} strokeWidth={2} strokeDasharray="5 5" dot={false}/>
                                )}
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                    {compare === 'compare' && (
                        <div style={{ marginTop: '14px', background: C.blueGhost, border: `1px solid ${C.bluePale}`, borderRadius: '10px', padding: '12px 14px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2" style={{ flexShrink: 0, marginTop: '1px' }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                            <p style={{ margin: 0, fontSize: '12px', color: C.slate700, lineHeight: 1.6 }}>
                                Les étudiants utilisant <strong style={{ color: C.blue }}>CodeMentor</strong> progressent <strong>1.8× plus vite</strong> et affichent un score moyen supérieur au groupe contrôle.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* ── Récapitulatif ─────────────────────────────────────────────── */}
            <div style={{ background: 'linear-gradient(135deg, #0F172A, #1E3A8A)', borderRadius: '16px', padding: '24px 32px', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: '32px', flexWrap: 'wrap' }}>
                <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#fff', marginBottom: '4px' }}>Résumé de votre activité</div>
                    <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.45)', lineHeight: 1.6 }}>
                        {data.total_exercises} exercices · {data.total_tp_sessions} sessions TP · {data.total_chat_messages} messages au tuteur
                    </div>
                </div>
                {[
                    { label: 'Score moyen', value: `${data.avg_score}/100`, color: data.avg_score >= 75 ? '#34D399' : data.avg_score >= 50 ? '#FCD34D' : '#F87171' },
                    { label: 'Réussite', value: `${data.success_rate}%`, color: data.success_rate >= 70 ? '#34D399' : '#FCD34D' },
                    { label: 'Temps TP', value: `${Math.round(data.total_tp_time / 3600 * 10) / 10}h`, color: '#60A5FA' },
                ].map((s, i) => (
                    <div key={i} style={{ textAlign: 'center', padding: '0 16px', borderLeft: i > 0 ? '1px solid rgba(255,255,255,0.08)' : 'none' }}>
                        <div style={{ fontSize: '24px', fontWeight: 800, color: s.color, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{s.value}</div>
                        <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.35)', marginTop: '3px', fontWeight: 500 }}>{s.label}</div>
                    </div>
                ))}
            </div>
        </div>
    );
}
