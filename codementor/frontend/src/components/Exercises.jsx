import React, { useState, useEffect } from 'react';
import { generateExercise, getExercises } from '../services/api';

const LANGUAGES = ['Python', 'Java', 'C++', 'JavaScript', 'C'];
const LEVELS    = ['Débutant', 'Intermédiaire', 'Avancé'];
const TOPICS    = ['Boucles', 'Fonctions', 'Tableaux', 'POO', 'Récursivité', 'Tri', 'Structures de données', 'Chaînes de caractères', 'Fichiers'];

const LANG_META = {
    Python:     { color: '#3B82F6', bg: 'rgba(59,130,246,0.1)' },
    Java:       { color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
    'C++':      { color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
    JavaScript: { color: '#EAB308', bg: 'rgba(234,179,8,0.1)' },
    C:          { color: '#6366F1', bg: 'rgba(99,102,241,0.1)' },
};

const LEVEL_META = {
    'Débutant':      { color: '#10B981', bg: 'rgba(16,185,129,0.1)',  label: 'Débutant' },
    'Intermédiaire': { color: '#F59E0B', bg: 'rgba(245,158,11,0.1)',  label: 'Intermédiaire' },
    'Avancé':        { color: '#8B5CF6', bg: 'rgba(139,92,246,0.1)',  label: 'Avancé' },
};

function Tag({ children, color, bg }) {
    return (
        <span style={{
            display: 'inline-flex', alignItems: 'center',
            padding: '3px 10px', borderRadius: '9999px',
            fontSize: '11px', fontWeight: 600,
            color, background: bg, border: `1px solid ${color}30`,
        }}>
            {children}
        </span>
    );
}

function DifficultyBar({ score }) {
    const pct   = Math.round((score / 10) * 100);
    const color = score <= 3 ? '#10B981' : score <= 6 ? '#F59E0B' : '#EF4444';
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ flex: 1, height: '5px', background: 'var(--surface-alt)', borderRadius: '9999px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: pct + '%', background: color, borderRadius: '9999px', transition: 'width 0.6s var(--ease-out)' }}/>
            </div>
            <span style={{ fontSize: '12px', fontWeight: 700, color, minWidth: '32px', fontVariantNumeric: 'tabular-nums' }}>
                {score}/10
            </span>
        </div>
    );
}

function Section({ title, children }) {
    return (
        <div style={{ marginBottom: '20px' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '8px' }}>
                {title}
            </div>
            {children}
        </div>
    );
}

export default function Exercises({ onSelectExercise }) {
    const [language, setLanguage] = useState('Python');
    const [level,    setLevel]    = useState('Débutant');
    const [topic,    setTopic]    = useState('Boucles');
    const [loading,  setLoading]  = useState(false);
    const [exercise, setExercise] = useState(null);
    const [history,  setHistory]  = useState([]);
    const [showHint, setShowHint] = useState(false);
    const [error,    setError]    = useState('');

    useEffect(() => { loadHistory(); }, []);

    const loadHistory = async () => {
        const res = await getExercises();
        if (res.data) setHistory(res.data.slice(0, 6));
    };

    const handleGenerate = async () => {
        setLoading(true);
        setExercise(null);
        setShowHint(false);
        setError('');
        const res = await generateExercise({ language, level, topic });
        if (res.data) {
            setExercise({ ...res.data.content, id: res.data.id, language });
            loadHistory();
        } else {
            setError(res.error || 'Erreur lors de la génération.');
        }
        setLoading(false);
    };

    const lm = LANG_META[language] || { color: 'var(--blue)', bg: 'rgba(37,99,235,0.1)' };
    const lv = LEVEL_META[level]   || LEVEL_META['Débutant'];

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

            {/* ── Generator card ───────────────────────────────────────────── */}
            <div className="card anim-fade-up" style={{ padding: '28px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
                    <div>
                        <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text)', margin: '0 0 4px', letterSpacing: '-0.3px' }}>
                            Générateur d'exercices IA
                        </h2>
                        <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
                            L'IA génère un exercice personnalisé selon vos paramètres.
                        </p>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <Tag color={lm.color} bg={lm.bg}>{language}</Tag>
                        <Tag color={lv.color} bg={lv.bg}>{lv.label}</Tag>
                    </div>
                </div>

                {/* Selects grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '20px' }}>
                    <div>
                        <label className="label">Langage</label>
                        <select className="select" value={language} onChange={e => setLanguage(e.target.value)}>
                            {LANGUAGES.map(l => <option key={l}>{l}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="label">Niveau</label>
                        <select className="select" value={level} onChange={e => setLevel(e.target.value)}>
                            {LEVELS.map(l => <option key={l}>{l}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="label">Thème</label>
                        <select className="select" value={topic} onChange={e => setTopic(e.target.value)}>
                            {TOPICS.map(t => <option key={t}>{t}</option>)}
                        </select>
                    </div>
                </div>

                <button
                    className="btn btn-primary"
                    onClick={handleGenerate}
                    disabled={loading}
                    style={{ padding: '11px 24px', fontSize: '14px' }}
                >
                    {loading ? (
                        <>
                            <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }}/>
                            Génération en cours…
                        </>
                    ) : (
                        <>
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                            </svg>
                            Générer un exercice
                        </>
                    )}
                </button>

                {error && (
                    <div className="alert alert-error" style={{ marginTop: '16px' }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0 }}>
                            <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
                        </svg>
                        {error}
                    </div>
                )}
            </div>

            {/* ── Exercise card ────────────────────────────────────────────── */}
            {exercise && (
                <div className="card anim-scale-in" style={{ padding: '28px' }}>
                    {/* Exercise header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px', gap: '16px' }}>
                        <div>
                            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
                                <Tag color={lm.color} bg={lm.bg}>{exercise.language}</Tag>
                                <Tag color={lv.color} bg={lv.bg}>{lv.label}</Tag>
                            </div>
                            <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text)', margin: 0, letterSpacing: '-0.4px' }}>
                                {exercise.title}
                            </h2>
                        </div>
                        <div style={{ minWidth: '180px' }}>
                            <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                                Difficulté
                            </div>
                            <DifficultyBar score={exercise.difficulty_score ?? 5}/>
                        </div>
                    </div>

                    <hr className="divider" style={{ marginBottom: '20px' }}/>

                    <Section title="Objectif">
                        <p style={{ fontSize: '14px', color: 'var(--text-2)', lineHeight: 1.7, margin: 0 }}>
                            {exercise.objective}
                        </p>
                    </Section>

                    <Section title="Énoncé">
                        <p style={{ fontSize: '14px', color: 'var(--text)', lineHeight: 1.75, margin: 0, padding: '14px 16px', background: 'var(--bg)', borderRadius: '10px', border: '1px solid var(--border)' }}>
                            {exercise.statement}
                        </p>
                    </Section>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '20px' }}>
                        <div>
                            <Section title="Exemple d'entrée">
                                <pre style={codeBox}>{exercise.example_input}</pre>
                            </Section>
                        </div>
                        <div>
                            <Section title="Exemple de sortie">
                                <pre style={codeBox}>{exercise.example_output}</pre>
                            </Section>
                        </div>
                    </div>

                    {exercise.constraints?.length > 0 && (
                        <Section title="Contraintes">
                            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                {exercise.constraints.map((c, i) => (
                                    <li key={i} style={{ fontSize: '13px', color: 'var(--text-2)', lineHeight: 1.6 }}>{c}</li>
                                ))}
                            </ul>
                        </Section>
                    )}

                    {/* Hint */}
                    <div style={{ marginBottom: '24px' }}>
                        <button
                            style={hintToggle}
                            onClick={() => setShowHint(!showHint)}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(245,158,11,0.12)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'rgba(245,158,11,0.07)'}
                        >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                            </svg>
                            {showHint ? 'Masquer l\'indice' : 'Afficher un indice'}
                        </button>
                        {showHint && (
                            <div className="alert alert-warning anim-fade-up" style={{ marginTop: '10px' }}>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0, marginTop: '1px' }}>
                                    <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                                </svg>
                                {exercise.hint}
                            </div>
                        )}
                    </div>

                    <button
                        className="btn btn-primary"
                        onClick={() => onSelectExercise(exercise)}
                        style={{ padding: '11px 24px' }}
                    >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
                        </svg>
                        Coder cet exercice
                    </button>
                </div>
            )}

            {/* ── Loading placeholder ──────────────────────────────────────── */}
            {loading && !exercise && (
                <div className="card" style={{ padding: '28px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div className="skeleton" style={{ height: '24px', width: '60%' }}/>
                        <div className="skeleton" style={{ height: '80px' }}/>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                            <div className="skeleton" style={{ height: '80px' }}/>
                            <div className="skeleton" style={{ height: '80px' }}/>
                        </div>
                    </div>
                </div>
            )}

            {/* ── History ──────────────────────────────────────────────────── */}
            {history.length > 0 && (
                <div className="card anim-fade-up" style={{ padding: '24px' }}>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text)', margin: '0 0 16px', letterSpacing: '-0.2px' }}>
                        Exercices récents
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
                        {history.map((ex, idx) => {
                            const lmeta = LANG_META[ex.language] || { color: 'var(--blue)', bg: 'rgba(37,99,235,0.1)' };
                            return (
                                <div
                                    key={ex.id}
                                    style={historyRow(idx < history.length - 1)}
                                    onClick={() => setExercise({ ...ex.content, id: ex.id, language: ex.language })}
                                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface-alt)'; e.currentTarget.style.cursor = 'pointer'; }}
                                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                                >
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text)', marginBottom: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {ex.content?.title || ex.topic}
                                        </div>
                                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                            <Tag color={lmeta.color} bg={lmeta.bg}>{ex.language}</Tag>
                                            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{ex.level}</span>
                                        </div>
                                    </div>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2">
                                        <polyline points="9 18 15 12 9 6"/>
                                    </svg>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const codeBox = {
    fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
    fontSize: '12.5px', lineHeight: 1.6,
    background: '#0F1117', color: '#E2E8F0',
    padding: '12px 14px', borderRadius: '10px',
    border: '1px solid #2A2D3A',
    margin: 0, overflowX: 'auto',
    whiteSpace: 'pre',
};

const hintToggle = {
    display: 'inline-flex', alignItems: 'center', gap: '7px',
    padding: '7px 14px', borderRadius: '8px',
    background: 'rgba(245,158,11,0.07)',
    border: '1px solid rgba(245,158,11,0.2)',
    color: '#F59E0B', fontSize: '13px', fontWeight: 600,
    cursor: 'pointer', transition: 'background 0.15s',
    fontFamily: "'Inter', sans-serif",
};

const historyRow = (hasBorder) => ({
    display: 'flex', alignItems: 'center', gap: '14px',
    padding: '12px 10px', borderRadius: '8px',
    borderBottom: hasBorder ? '1px solid var(--border)' : 'none',
    transition: 'background 0.12s',
    cursor: 'pointer',
});
