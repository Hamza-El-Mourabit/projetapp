import React, { useState, useEffect } from 'react';
import {
    getAdminUsers, setUserRole, getStudentOverview,
    getPlagiarismFlags, reviewPlagiarismFlag,
    getAuditLogs, getSecurityStats,
} from '../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';

// ─── Design tokens ────────────────────────────────────────────────────────────
const T = {
    blue: '#2563EB', blueDark: '#1D4ED8', blueLight: '#3B82F6',
    bluePale: '#DBEAFE', blueGhost: '#EFF6FF',
    green: '#10B981', greenBg: '#ECFDF5', greenBorder: '#A7F3D0',
    amber: '#F59E0B', amberBg: '#FFFBEB', amberBorder: '#FDE68A',
    red: '#EF4444', redBg: '#FEF2F2', redBorder: '#FECACA',
    violet: '#7C3AED', violetBg: '#F5F3FF',
    s900: '#0F172A', s700: '#334155', s600: '#475569',
    s500: '#64748B', s400: '#94A3B8', s200: '#E2E8F0',
    s100: '#F1F5F9', s50: '#F8FAFC', white: '#fff',
};

// ─── SVG icons ────────────────────────────────────────────────────────────────
const Ic = {
    users:    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>,
    search:   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
    logs:     <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>,
    shield:   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
    check:    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>,
    x:        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
    arrow:    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>,
    back:     <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>,
    lock:     <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>,
    refresh:  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>,
};

// ─── Shared components ────────────────────────────────────────────────────────

function RoleBadge({ role }) {
    const map = {
        admin:      { bg: T.redBg,     color: T.red,    border: T.redBorder },
        instructor: { bg: T.amberBg,   color: T.amber,  border: T.amberBorder },
        student:    { bg: T.blueGhost, color: T.blue,   border: T.bluePale },
    };
    const s = map[role] || map.student;
    return <span style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}`, fontSize: '10px', fontWeight: 700, padding: '2px 9px', borderRadius: '99px', letterSpacing: '0.02em' }}>{role}</span>;
}

function ScoreBadge({ score }) {
    const color = score >= 75 ? T.green : score >= 50 ? T.amber : T.red;
    const bg    = score >= 75 ? T.greenBg : score >= 50 ? T.amberBg : T.redBg;
    return <span style={{ background: bg, color, fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '6px', fontVariantNumeric: 'tabular-nums' }}>{score}/100</span>;
}

function KpiCard({ label, value, color, sub, icon }) {
    return (
        <div style={{ background: T.white, border: `1px solid ${T.s200}`, borderRadius: '14px', padding: '18px 20px', borderTop: `3px solid ${color}`, boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: T.s400, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '8px' }}>{label}</div>
                    <div style={{ fontSize: '28px', fontWeight: 800, color: T.s900, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{value}</div>
                    {sub && <div style={{ fontSize: '11px', color: T.s400, marginTop: '5px' }}>{sub}</div>}
                </div>
                {icon && <div style={{ width: 36, height: 36, borderRadius: '9px', background: color + '14', color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{icon}</div>}
            </div>
        </div>
    );
}

function TableWrap({ children }) {
    return (
        <div style={{ overflowX: 'auto', borderRadius: '12px', border: `1px solid ${T.s200}` }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                {children}
            </table>
        </div>
    );
}

function Th({ children, right }) {
    return <th style={{ textAlign: right ? 'right' : 'left', padding: '10px 14px', background: T.s50, borderBottom: `2px solid ${T.s200}`, color: T.s500, fontWeight: 700, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{children}</th>;
}

function Td({ children, right, style = {} }) {
    return <td style={{ padding: '11px 14px', borderBottom: `1px solid ${T.s100}`, verticalAlign: 'middle', textAlign: right ? 'right' : 'left', ...style }}>{children}</td>;
}

function EmptyRow({ cols, message }) {
    return <tr><td colSpan={cols} style={{ padding: '32px', textAlign: 'center', color: T.s400, fontSize: '13px' }}>{message}</td></tr>;
}

function SearchInput({ value, onChange, placeholder }) {
    return (
        <div style={{ position: 'relative', maxWidth: '320px' }}>
            <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: T.s400, display: 'flex', pointerEvents: 'none' }}>{Ic.search}</span>
            <input
                style={{ width: '100%', padding: '9px 14px 9px 36px', border: `1.5px solid ${T.s200}`, borderRadius: '9px', fontSize: '13px', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', background: T.white, color: T.s900, transition: 'border-color 0.15s' }}
                onFocus={e => e.target.style.borderColor = T.blue}
                onBlur={e => e.target.style.borderColor = T.s200}
                placeholder={placeholder} value={value} onChange={onChange}
            />
        </div>
    );
}

function UserAvatar({ name, size = 38 }) {
    const initials = name?.split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'U';
    return (
        <div style={{ width: size, height: size, borderRadius: `${size * 0.28}px`, background: 'linear-gradient(135deg, #2563EB, #0EA5E9)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.32, fontWeight: 700, flexShrink: 0, boxShadow: '0 2px 8px rgba(37,99,235,0.25)' }}>
            {initials}
        </div>
    );
}

// ─── Student detail ───────────────────────────────────────────────────────────
function StudentDetail({ student, onBack, onRoleChange }) {
    const [overview, setOverview] = useState(null);
    const [loading,  setLoading]  = useState(true);
    const [newRole,  setNewRole]  = useState(student.role);
    const [saving,   setSaving]   = useState(false);

    useEffect(() => {
        getStudentOverview(student.id).then(r => { if (r.data) setOverview(r.data); setLoading(false); });
    }, [student.id]);

    const handleRoleSave = async () => {
        setSaving(true);
        const r = await setUserRole(student.id, newRole);
        if (r.data) onRoleChange(student.id, newRole);
        setSaving(false);
    };

    const sub_avg = overview?.submissions?.length
        ? Math.round(overview.submissions.reduce((a, s) => a + (s.score || 0), 0) / overview.submissions.length) : 0;

    if (loading) return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {[80, 120, 200].map((h, i) => <div key={i} className="skeleton" style={{ height: h, borderRadius: 14 }} />)}
        </div>
    );

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }} className="anim-fade-up">
            {/* Profile header card */}
            <div style={{ background: T.white, border: `1px solid ${T.s200}`, borderRadius: '16px', padding: '20px 24px', boxShadow: '0 2px 8px rgba(15,23,42,0.05)', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <button onClick={onBack}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: `1px solid ${T.s200}`, borderRadius: '8px', padding: '7px 12px', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: T.s600, fontFamily: 'inherit', flexShrink: 0 }}>
                    {Ic.back} Retour
                </button>
                <UserAvatar name={student.name} size={44} />
                <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '17px', fontWeight: 800, color: T.s900, letterSpacing: '-0.2px' }}>{student.name}</div>
                    <div style={{ fontSize: '12px', color: T.s400, marginTop: '2px' }}>{student.email}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <RoleBadge role={student.role} />
                    <select value={newRole} onChange={e => setNewRole(e.target.value)}
                        style={{ padding: '7px 28px 7px 10px', borderRadius: '8px', border: `1.5px solid ${T.s200}`, fontFamily: 'inherit', fontSize: '12px', cursor: 'pointer', background: T.white, color: T.s900, outline: 'none', appearance: 'none' }}>
                        <option value="student">student</option>
                        <option value="instructor">instructor</option>
                        <option value="admin">admin</option>
                    </select>
                    <button onClick={handleRoleSave} disabled={saving || newRole === student.role}
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', background: newRole === student.role ? T.s100 : T.blue, color: newRole === student.role ? T.s400 : '#fff', border: 'none', borderRadius: '8px', padding: '8px 14px', fontSize: '12px', fontWeight: 700, cursor: newRole === student.role ? 'default' : 'pointer', fontFamily: 'inherit', transition: 'all 0.15s' }}>
                        {Ic.check} {saving ? 'Sauvegarde…' : 'Appliquer'}
                    </button>
                </div>
            </div>

            {/* KPIs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
                <KpiCard label="Soumissions"     value={overview?.submissions?.length ?? 0} color={T.blue} sub="total"
                    icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>} />
                <KpiCard label="Score moyen"     value={`${sub_avg}/100`} color={sub_avg >= 75 ? T.green : sub_avg >= 50 ? T.amber : T.red}
                    icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>} />
                <KpiCard label="Analyses prompt" value={overview?.prompt_progression?.length ?? 0} color={T.violet}
                    icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>} />
                <KpiCard label="Code collé"      value={`${overview?.snapshot_stats?.paste_ratio ?? 0}%`}
                    color={overview?.snapshot_stats?.paste_ratio > 50 ? T.red : T.amber}
                    sub={`${overview?.snapshot_stats?.total ?? 0} snapshots`}
                    icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>} />
            </div>

            {/* Progression prompts */}
            {(overview?.prompt_progression?.length ?? 0) > 1 && (
                <div style={{ background: T.white, border: `1px solid ${T.s200}`, borderRadius: '14px', padding: '20px 24px', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: T.s900, marginBottom: '16px' }}>Progression qualité des prompts</div>
                    <div style={{ height: '180px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={overview.prompt_progression} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                                <defs>
                                    <linearGradient id="pGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%"  stopColor={T.violet} stopOpacity={0.18}/>
                                        <stop offset="95%" stopColor={T.violet} stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="4 4" stroke={T.s100} vertical={false}/>
                                <XAxis dataKey="date" fontSize={10} stroke={T.s400} axisLine={false} tickLine={false}/>
                                <YAxis domain={[0, 100]} fontSize={10} stroke={T.s400} axisLine={false} tickLine={false}/>
                                <Tooltip contentStyle={{ borderRadius: '8px', border: `1px solid ${T.s200}`, fontSize: '12px' }}/>
                                <Area type="monotone" dataKey="score" name="Score" stroke={T.violet} strokeWidth={2.5} fill="url(#pGrad)" dot={{ r: 3, fill: T.violet, strokeWidth: 0 }} activeDot={{ r: 5, fill: T.violet, stroke: T.white, strokeWidth: 2 }}/>
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {/* Soumissions */}
            <div style={{ background: T.white, border: `1px solid ${T.s200}`, borderRadius: '14px', padding: '20px 24px', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
                <div style={{ fontSize: '14px', fontWeight: 700, color: T.s900, marginBottom: '16px' }}>Dernières soumissions</div>
                {!overview?.submissions?.length ? (
                    <div style={{ textAlign: 'center', color: T.s400, padding: '24px', fontSize: '13px' }}>Aucune soumission.</div>
                ) : (
                    <TableWrap>
                        <thead><tr><Th>Sujet</Th><Th>Langage</Th><Th right>Score</Th><Th right>Date</Th></tr></thead>
                        <tbody>
                            {overview.submissions.map(s => (
                                <tr key={s.id} onMouseEnter={e => e.currentTarget.style.background = T.s50} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                    <Td><span style={{ fontWeight: 500, color: T.s700 }}>{s.topic || `Exercice #${s.exercise_id}`}</span></Td>
                                    <Td><span style={{ background: T.blueGhost, color: T.blue, fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '6px', border: `1px solid ${T.bluePale}` }}>{s.language || '—'}</span></Td>
                                    <Td right><ScoreBadge score={s.score ?? 0} /></Td>
                                    <Td right style={{ color: T.s400, fontSize: '12px' }}>{new Date(s.created_at).toLocaleDateString('fr-FR')}</Td>
                                </tr>
                            ))}
                        </tbody>
                    </TableWrap>
                )}
            </div>
        </div>
    );
}

// ─── Students tab ─────────────────────────────────────────────────────────────
function StudentsTab() {
    const [users,    setUsers]    = useState([]);
    const [loading,  setLoading]  = useState(true);
    const [selected, setSelected] = useState(null);
    const [search,   setSearch]   = useState('');

    useEffect(() => { getAdminUsers().then(r => { if (r.data) setUsers(r.data); setLoading(false); }); }, []);

    const handleRoleChange = (id, role) => {
        setUsers(p => p.map(u => u.id === id ? { ...u, role } : u));
        if (selected?.id === id) setSelected(s => ({ ...s, role }));
    };

    if (selected) return <StudentDetail student={selected} onBack={() => setSelected(null)} onRoleChange={handleRoleChange} />;

    const filtered = users.filter(u =>
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase())
    );

    const LEVEL_COLORS = { 'Débutant': T.green, 'Intermédiaire': T.amber, 'Avancé': T.violet };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <SearchInput value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher par nom ou email…" />
                <span style={{ fontSize: '12px', color: T.s400 }}>{filtered.length} étudiant{filtered.length !== 1 ? 's' : ''}</span>
            </div>

            {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {[1,2,3,4].map(i => <div key={i} className="skeleton" style={{ height: 56, borderRadius: 10 }} />)}
                </div>
            ) : (
                <div style={{ background: T.white, border: `1px solid ${T.s200}`, borderRadius: '14px', boxShadow: '0 1px 4px rgba(15,23,42,0.04)', overflow: 'hidden' }}>
                    <TableWrap>
                        <thead>
                            <tr><Th>Étudiant</Th><Th>Niveau</Th><Th>Rôle</Th><Th right>Soumissions</Th><Th right>Score moy.</Th><Th right>Analyses</Th><Th></Th></tr>
                        </thead>
                        <tbody>
                            {filtered.map(u => (
                                <tr key={u.id} style={{ cursor: 'pointer', transition: 'background 0.12s' }}
                                    onMouseEnter={e => e.currentTarget.style.background = T.blueGhost}
                                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                    onClick={() => setSelected(u)}>
                                    <Td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                            <UserAvatar name={u.name} size={32} />
                                            <div>
                                                <div style={{ fontWeight: 600, fontSize: '13px', color: T.s900 }}>{u.name}</div>
                                                <div style={{ fontSize: '11px', color: T.s400 }}>{u.email}</div>
                                            </div>
                                        </div>
                                    </Td>
                                    <Td>
                                        <span style={{ fontSize: '11px', fontWeight: 600, color: LEVEL_COLORS[u.level] || T.s500 }}>{u.level}</span>
                                    </Td>
                                    <Td><RoleBadge role={u.role} /></Td>
                                    <Td right><span style={{ fontWeight: 700, color: T.s700, fontVariantNumeric: 'tabular-nums' }}>{u.stats?.submissions ?? 0}</span></Td>
                                    <Td right><ScoreBadge score={u.stats?.avg_score ?? 0} /></Td>
                                    <Td right><span style={{ color: T.s500, fontSize: '12px' }}>{u.stats?.analyses ?? 0}</span></Td>
                                    <Td><span style={{ color: T.blue, display: 'flex', justifyContent: 'flex-end' }}>{Ic.arrow}</span></Td>
                                </tr>
                            ))}
                            {filtered.length === 0 && <EmptyRow cols={7} message="Aucun résultat pour cette recherche." />}
                        </tbody>
                    </TableWrap>
                </div>
            )}
        </div>
    );
}

// ─── Plagiat tab ──────────────────────────────────────────────────────────────
function PlagiatTab() {
    const [flags,   setFlags]   = useState([]);
    const [loading, setLoading] = useState(true);

    const load = () => { getPlagiarismFlags({ reviewed: 'false', per_page: 50 }).then(r => { if (r.data) setFlags(r.data.flags || []); setLoading(false); }); };
    useEffect(() => { load(); }, []);

    const handleReview = async (id) => { await reviewPlagiarismFlag(id); load(); };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Summary banner */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 18px', background: flags.length === 0 ? T.greenBg : T.redBg, border: `1px solid ${flags.length === 0 ? T.greenBorder : T.redBorder}`, borderRadius: '12px' }}>
                <span style={{ color: flags.length === 0 ? T.green : T.red }}>{flags.length === 0 ? Ic.check : Ic.x}</span>
                <span style={{ fontSize: '13px', fontWeight: 600, color: flags.length === 0 ? T.green : T.red }}>
                    {flags.length === 0 ? 'Aucun signalement en attente — tout est reviewé' : `${flags.length} signalement${flags.length > 1 ? 's' : ''} en attente de révision`}
                </span>
            </div>

            {!loading && flags.length > 0 && (
                <div style={{ background: T.white, border: `1px solid ${T.s200}`, borderRadius: '14px', overflow: 'hidden', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
                    <TableWrap>
                        <thead><tr><Th>Étudiant A</Th><Th>Étudiant B</Th><Th right>Similarité</Th><Th>Méthode</Th><Th></Th></tr></thead>
                        <tbody>
                            {flags.map(f => {
                                const pct = Math.round(f.similarity * 100);
                                const isHigh = f.similarity > 0.9;
                                return (
                                    <tr key={f.id} onMouseEnter={e => e.currentTarget.style.background = T.s50} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                        <Td><span style={{ fontWeight: 600, color: T.s700 }}>{f.student_a || `Sub #${f.submission_id}`}</span></Td>
                                        <Td><span style={{ fontWeight: 600, color: T.s700 }}>{f.student_b || `Sub #${f.similar_to_id}`}</span></Td>
                                        <Td right>
                                            <span style={{ fontWeight: 800, fontSize: '14px', color: isHigh ? T.red : T.amber, fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
                                        </Td>
                                        <Td><span style={{ background: T.s100, color: T.s600, fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '6px' }}>{f.method}</span></Td>
                                        <Td>
                                            <button onClick={() => handleReview(f.id)}
                                                style={{ display: 'flex', alignItems: 'center', gap: '5px', background: T.greenBg, border: `1px solid ${T.greenBorder}`, color: T.green, borderRadius: '7px', padding: '5px 11px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                                                {Ic.check} Reviewé
                                            </button>
                                        </Td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </TableWrap>
                </div>
            )}
        </div>
    );
}

// ─── Logs tab ─────────────────────────────────────────────────────────────────
function LogsTab() {
    const [logs,    setLogs]    = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter,  setFilter]  = useState('');

    useEffect(() => { getAuditLogs({ per_page: 100 }).then(r => { if (r.data) setLogs(r.data.logs || []); setLoading(false); }); }, []);

    const STATUS = {
        success: { color: T.green, bg: T.greenBg, border: T.greenBorder },
        failure: { color: T.red,   bg: T.redBg,   border: T.redBorder },
        blocked: { color: T.amber, bg: T.amberBg,  border: T.amberBorder },
        warning: { color: T.amber, bg: T.amberBg,  border: T.amberBorder },
        alert:   { color: T.red,   bg: T.redBg,    border: T.redBorder },
    };

    const filtered = filter ? logs.filter(l => l.action.includes(filter) || l.status.includes(filter)) : logs;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <SearchInput value={filter} onChange={e => setFilter(e.target.value)} placeholder="Filtrer par action ou statut…" />
            {loading ? <div className="skeleton" style={{ height: 200, borderRadius: 12 }} /> : (
                <div style={{ background: T.white, border: `1px solid ${T.s200}`, borderRadius: '14px', overflow: 'hidden', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
                    <TableWrap>
                        <thead><tr><Th>Heure</Th><Th>Action</Th><Th>Statut</Th><Th>IP</Th><Th right>User</Th></tr></thead>
                        <tbody>
                            {filtered.slice(0, 80).map(l => {
                                const st = STATUS[l.status] || { color: T.s500, bg: T.s100, border: T.s200 };
                                return (
                                    <tr key={l.id} onMouseEnter={e => e.currentTarget.style.background = T.s50} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                        <Td style={{ whiteSpace: 'nowrap', color: T.s400, fontSize: '11px', fontVariantNumeric: 'tabular-nums' }}>
                                            {new Date(l.timestamp).toLocaleString('fr-FR', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit', second:'2-digit' })}
                                        </Td>
                                        <Td><code style={{ fontSize: '12px', background: T.s50, color: T.s700, padding: '2px 7px', borderRadius: '5px', border: `1px solid ${T.s200}`, fontFamily: "'JetBrains Mono', monospace" }}>{l.action}</code></Td>
                                        <Td><span style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}`, fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '99px', letterSpacing: '0.03em' }}>{l.status}</span></Td>
                                        <Td><span style={{ color: T.s400, fontSize: '12px', fontFamily: 'monospace' }}>{l.ip_address || '—'}</span></Td>
                                        <Td right><span style={{ color: T.s400, fontSize: '12px' }}>{l.user_id ?? '—'}</span></Td>
                                    </tr>
                                );
                            })}
                            {filtered.length === 0 && <EmptyRow cols={5} message="Aucun log correspondant." />}
                        </tbody>
                    </TableWrap>
                </div>
            )}
        </div>
    );
}

// ─── Security tab ─────────────────────────────────────────────────────────────
function SecurityTab() {
    const [stats, setStats] = useState(null);
    const [lastUpdate, setLastUpdate] = useState(null);

    const load = () => getSecurityStats().then(r => { if (r.data) { setStats(r.data); setLastUpdate(new Date()); } });
    useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);

    if (!stats) return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[96, 200].map((h, i) => <div key={i} className="skeleton" style={{ height: h, borderRadius: 14 }} />)}
        </div>
    );

    const MECHANISMS = [
        { name: 'JWT HttpOnly + CSRF',  desc: 'Tokens dans cookies inaccessibles à JavaScript', active: true },
        { name: 'Blacklist JWT',        desc: `${stats.jwt_blacklisted_tokens} tokens révoqués en mémoire`, active: true },
        { name: 'Account Lockout',      desc: `Backoff exponentiel — ${stats.locked_accounts} compte(s) bloqué(s)`, active: true },
        { name: 'Rate Limiting',        desc: 'Flask-Limiter sur tous les endpoints sensibles', active: true },
        { name: 'Prompt Injection',     desc: '17 patterns regex analysés à chaque message IA', active: true },
        { name: 'Secrets Scanner',      desc: '12 types de credentials détectés dans le code', active: true },
        { name: 'Honeypot',             desc: `${stats.honeypot_unique_ips} IPs suspectes · ${stats.banned_ips} bannies`, active: true },
        { name: 'Sandbox Docker',       desc: 'Exécution isolée — 128 Mo, 0.5 CPU, réseau désactivé', active: true },
        { name: 'Détection plagiat',    desc: 'AST hash + TF-IDF cosinus sur toutes les soumissions', active: true },
    ];

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* Status bar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', background: T.greenBg, border: `1px solid ${T.greenBorder}`, borderRadius: '10px', fontSize: '12px' }}>
                <span style={{ color: T.green }}>{Ic.check}</span>
                <span style={{ fontWeight: 600, color: T.green }}>Tous les mécanismes actifs</span>
                <span style={{ color: T.s400, marginLeft: 'auto' }}>
                    {Ic.refresh} Mis à jour à {lastUpdate?.toLocaleTimeString('fr-FR')}
                </span>
            </div>

            {/* KPIs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
                <KpiCard label="Tokens révoqués" value={stats.jwt_blacklisted_tokens} color={T.blue} sub="JWT blacklist"
                    icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>} />
                <KpiCard label="Comptes bloqués" value={stats.locked_accounts} color={T.amber} sub="Anti brute-force"
                    icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>} />
                <KpiCard label="IPs bannies"     value={stats.banned_ips} color={T.red} sub="Via honeypot"
                    icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>} />
                <KpiCard label="Scanners détectés" value={stats.honeypot_unique_ips} color={T.violet} sub="IPs honeypot"
                    icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>} />
            </div>

            {/* Mechanisms */}
            <div style={{ background: T.white, border: `1px solid ${T.s200}`, borderRadius: '14px', padding: '0 24px', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
                <div style={{ fontSize: '14px', fontWeight: 700, color: T.s900, padding: '18px 0 14px', borderBottom: `1px solid ${T.s100}` }}>
                    Mécanismes de sécurité actifs
                </div>
                {MECHANISMS.map((m, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '13px 0', borderBottom: i < MECHANISMS.length - 1 ? `1px solid ${T.s100}` : 'none' }}>
                        <div style={{ width: 28, height: 28, borderRadius: '7px', background: m.active ? T.greenBg : T.redBg, color: m.active ? T.green : T.red, border: `1px solid ${m.active ? T.greenBorder : T.redBorder}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            {m.active ? Ic.check : Ic.x}
                        </div>
                        <div style={{ flex: 1 }}>
                            <div style={{ fontSize: '13px', fontWeight: 600, color: T.s900 }}>{m.name}</div>
                            <div style={{ fontSize: '12px', color: T.s400, marginTop: '1px' }}>{m.desc}</div>
                        </div>
                        <span style={{ background: T.greenBg, color: T.green, border: `1px solid ${T.greenBorder}`, fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '99px' }}>Actif</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function AdminPanel() {
    const [activeTab, setActiveTab] = useState('students');

    const TABS = [
        { id: 'students', label: 'Étudiants',   icon: Ic.users },
        { id: 'plagiat',  label: 'Plagiat',      icon: Ic.search },
        { id: 'logs',     label: 'Logs d\'audit',icon: Ic.logs },
        { id: 'security', label: 'Sécurité',     icon: Ic.shield },
    ];

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                    <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: T.s900, letterSpacing: '-0.3px' }}>Panneau d'administration</h2>
                    <p style={{ margin: '3px 0 0', fontSize: '12px', color: T.s400 }}>Suivi étudiants · Sécurité · Plagiat · Logs d'audit</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: T.redBg, color: T.red, border: `1px solid ${T.redBorder}`, borderRadius: '99px', padding: '5px 12px', fontSize: '11px', fontWeight: 700 }}>
                    {Ic.lock} Admin uniquement
                </div>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', borderBottom: `2px solid ${T.s200}` }}>
                {TABS.map(t => (
                    <button key={t.id} onClick={() => setActiveTab(t.id)}
                        style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '10px 20px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: '13px', fontWeight: activeTab === t.id ? 700 : 500, color: activeTab === t.id ? T.blue : T.s500, background: 'transparent', borderBottom: `2px solid ${activeTab === t.id ? T.blue : 'transparent'}`, marginBottom: '-2px', transition: 'all 0.15s' }}>
                        <span style={{ color: activeTab === t.id ? T.blue : T.s400 }}>{t.icon}</span>
                        {t.label}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div className="anim-fade-up">
                {activeTab === 'students' && <StudentsTab />}
                {activeTab === 'plagiat'  && <PlagiatTab />}
                {activeTab === 'logs'     && <LogsTab />}
                {activeTab === 'security' && <SecurityTab />}
            </div>
        </div>
    );
}
