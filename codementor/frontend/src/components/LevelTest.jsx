import React, { useState, useEffect, useRef } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/* ── Language metadata ─────────────────────────────────────────────────── */
const LANG_META = {
    Python:     { color: '#3B82F6', glow: 'rgba(59,130,246,0.3)',  gradient: 'linear-gradient(135deg,#1D4ED8,#3B82F6)', desc: 'Syntaxe claire, IA & data science' },
    Java:       { color: '#F59E0B', glow: 'rgba(245,158,11,0.3)',  gradient: 'linear-gradient(135deg,#B45309,#F59E0B)', desc: 'Backend robuste & applications mobiles' },
    'C++':      { color: '#8B5CF6', glow: 'rgba(139,92,246,0.3)',  gradient: 'linear-gradient(135deg,#5B21B6,#8B5CF6)', desc: 'Performance système & embarqué' },
    C:          { color: '#6366F1', glow: 'rgba(99,102,241,0.3)',  gradient: 'linear-gradient(135deg,#3730A3,#6366F1)', desc: 'Bas niveau, noyaux & drivers' },
    JavaScript: { color: '#EAB308', glow: 'rgba(234,179,8,0.3)',   gradient: 'linear-gradient(135deg,#92400E,#EAB308)', desc: 'Web interactif & applications modernes' },
};

const LEVEL_META = {
    'Débutant':      { color: '#34D399', glow: 'rgba(52,211,153,0.4)',  bg: 'rgba(52,211,153,0.08)',  border: 'rgba(52,211,153,0.3)',  gradient: 'linear-gradient(135deg,#059669,#34D399)' },
    'Intermédiaire': { color: '#FBBF24', glow: 'rgba(251,191,36,0.4)',  bg: 'rgba(251,191,36,0.08)',  border: 'rgba(251,191,36,0.3)',  gradient: 'linear-gradient(135deg,#B45309,#FBBF24)' },
    'Avancé':        { color: '#A78BFA', glow: 'rgba(167,139,250,0.4)', bg: 'rgba(167,139,250,0.08)', border: 'rgba(167,139,250,0.3)', gradient: 'linear-gradient(135deg,#5B21B6,#A78BFA)' },
};

/* ── Journey stepper ──────────────────────────────────────────────────── */
function Stepper({ step }) {
    const steps = [
        { id: 'lang',   label: 'Langage',  icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg> },
        { id: 'quiz',   label: 'Quiz',     icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> },
        { id: 'result', label: 'Résultat', icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg> },
    ];
    const ci = steps.findIndex(s => s.id === step);

    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0, marginBottom: '32px' }}>
            {steps.map((s, i) => (
                <React.Fragment key={s.id}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px' }}>
                        <div style={{
                            width: '32px', height: '32px', borderRadius: '50%',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            background: i < ci
                                ? 'rgba(52,211,153,0.15)'
                                : i === ci
                                    ? 'linear-gradient(135deg,#2563EB,#7C3AED)'
                                    : 'rgba(255,255,255,0.04)',
                            color: i < ci ? '#34D399' : i === ci ? '#fff' : '#334155',
                            boxShadow: i === ci ? '0 4px 16px rgba(37,99,235,0.5)' : 'none',
                            border: i === ci ? 'none' : `1px solid ${i < ci ? 'rgba(52,211,153,0.3)' : 'rgba(255,255,255,0.07)'}`,
                            transition: 'all 0.3s',
                            fontSize: i < ci ? '12px' : '12px',
                        }}>
                            {i < ci
                                ? <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                                : s.icon
                            }
                        </div>
                        <span style={{
                            fontSize: '10px', fontWeight: 700,
                            color: i === ci ? '#60A5FA' : i < ci ? '#34D399' : '#334155',
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            letterSpacing: '0.04em', textTransform: 'uppercase',
                        }}>
                            {s.label}
                        </span>
                    </div>
                    {i < steps.length - 1 && (
                        <div style={{
                            width: '52px', height: '1px', margin: '0 6px', marginBottom: '18px',
                            background: i < ci
                                ? 'linear-gradient(90deg,rgba(52,211,153,0.6),rgba(52,211,153,0.2))'
                                : 'rgba(255,255,255,0.07)',
                            transition: 'background 0.4s',
                        }} />
                    )}
                </React.Fragment>
            ))}
        </div>
    );
}

/* ── Language picker ──────────────────────────────────────────────────── */
function LanguagePicker({ languages, onSelect }) {
    const [hovered, setHovered] = useState(null);

    const langIcons = {
        Python:     <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M12 2C6.5 2 3 4.5 3 7v2c0 1.1.9 2 2 2h4V9a2 2 0 012-2h2a2 2 0 012 2v2h4c1.1 0 2-.9 2-2V7c0-2.5-3.5-5-9-5zM12 22c5.5 0 9-2.5 9-5v-2a2 2 0 00-2-2h-4v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2H5a2 2 0 00-2 2v2c0 2.5 3.5 5 9 5z"/></svg>,
        Java:       <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 17s1.5 1.5 4 0"/><path d="M9.5 7.5c0 2 .5 3.5 2.5 5"/><path d="M14.5 7.5c0 2-.5 3.5-2.5 5"/></svg>,
        'C++':      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><circle cx="10" cy="12" r="7"/><line x1="19" y1="9" x2="23" y2="9"/><line x1="21" y1="7" x2="21" y2="11"/><line x1="19" y1="15" x2="23" y2="15"/><line x1="21" y1="13" x2="21" y2="17"/></svg>,
        C:          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M15 9.5a5 5 0 100 5"/></svg>,
        JavaScript: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="2" y="2" width="20" height="20" rx="3"/><path d="M12 17c0 1.5-2 2-3 1"/><path d="M17 9v5a3 3 0 01-6 0"/></svg>,
    };

    return (
        <div style={wrap}>
            <Orbs />
            <div style={card} className="anim-scale-in">
                <Stepper step="lang" />

                <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                    <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#F1F5F9', margin: '0 0 8px', letterSpacing: '-0.03em', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        Choisissez votre terrain
                    </h1>
                    <p style={{ fontSize: '14px', color: '#475569', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.6 }}>
                        Le QCM sera adapté et aléatoire à chaque test
                    </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '28px' }}>
                    {languages.map(lang => {
                        const meta = LANG_META[lang] || { color: '#64748B', glow: 'rgba(100,116,139,0.3)', gradient: 'linear-gradient(135deg,#334155,#64748B)', desc: '' };
                        const isHov = hovered === lang;
                        return (
                            <button
                                key={lang}
                                onMouseEnter={() => setHovered(lang)}
                                onMouseLeave={() => setHovered(null)}
                                onClick={() => onSelect(lang)}
                                style={{
                                    display: 'flex', alignItems: 'center', gap: '16px',
                                    padding: '16px 18px', borderRadius: '16px', cursor: 'pointer',
                                    border: `1.5px solid ${isHov ? meta.color : 'rgba(255,255,255,0.07)'}`,
                                    background: isHov ? `rgba(${hexRgb(meta.color)},0.07)` : 'rgba(255,255,255,0.03)',
                                    textAlign: 'left', transition: 'all 0.22s cubic-bezier(0.34,1.56,0.64,1)',
                                    transform: isHov ? 'translateX(4px)' : 'none',
                                    boxShadow: isHov ? `0 0 24px rgba(${hexRgb(meta.color)},0.15), inset 0 0 0 1px rgba(${hexRgb(meta.color)},0.08)` : 'none',
                                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                                }}
                            >
                                {/* Color accent bar */}
                                <div style={{
                                    width: '3px', height: '40px', borderRadius: '9999px',
                                    background: meta.gradient, flexShrink: 0,
                                    boxShadow: isHov ? `0 0 10px ${meta.color}` : 'none',
                                    transition: 'box-shadow 0.2s',
                                }} />

                                {/* Icon */}
                                <div style={{
                                    width: '44px', height: '44px', borderRadius: '12px', flexShrink: 0,
                                    background: isHov ? `rgba(${hexRgb(meta.color)},0.15)` : 'rgba(255,255,255,0.05)',
                                    border: `1px solid rgba(${hexRgb(meta.color)},${isHov ? '0.35' : '0.15'})`,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    color: meta.color, transition: 'all 0.2s',
                                }}>
                                    {langIcons[lang] || <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>}
                                </div>

                                <div style={{ flex: 1 }}>
                                    <div style={{ fontSize: '15px', fontWeight: 800, color: isHov ? '#F1F5F9' : '#CBD5E1', marginBottom: '2px' }}>{lang}</div>
                                    <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.4 }}>{meta.desc}</div>
                                </div>

                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isHov ? meta.color : '#334155'} strokeWidth="2.5" strokeLinecap="round" style={{ flexShrink: 0, transition: 'all 0.2s', transform: isHov ? 'translateX(2px)' : 'none' }}>
                                    <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                                </svg>
                            </button>
                        );
                    })}
                </div>

                {/* Stats row */}
                <div style={{ display: 'flex', justifyContent: 'center', gap: '20px' }}>
                    {[
                        { icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>, label: '~3 min' },
                        { icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>, label: '8 questions' },
                        { icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>, label: 'Résultat immédiat' },
                    ].map((s, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#334155', fontSize: '12px', fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 500 }}>
                            {s.icon}{s.label}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

/* ── Question dot progress ────────────────────────────────────────────── */
function DotProgress({ current, total, language }) {
    const meta = LANG_META[language] || LANG_META.Python;
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center', marginBottom: '24px' }}>
            {Array.from({ length: total }, (_, i) => (
                <div key={i} style={{
                    width: i === current ? '20px' : '7px',
                    height: '7px',
                    borderRadius: '9999px',
                    background: i < current
                        ? meta.color
                        : i === current
                            ? `linear-gradient(90deg,${meta.color},#7C3AED)`
                            : 'rgba(255,255,255,0.08)',
                    transition: 'all 0.3s cubic-bezier(0.34,1.56,0.64,1)',
                    boxShadow: i === current ? `0 0 8px ${meta.glow}` : 'none',
                }} />
            ))}
        </div>
    );
}

/* ── Question card ────────────────────────────────────────────────────── */
function QuestionCard({ question, index, total, onNext, isLast, language }) {
    const [selected,  setSelected]  = useState(null);
    const [confirmed, setConfirmed] = useState(false);
    const meta = LANG_META[language] || LANG_META.Python;
    const lm   = LEVEL_META[question.level] || LEVEL_META['Débutant'];
    const correct = confirmed && selected === question.correct;

    const optionKeys = Object.keys(question.options);

    return (
        <div style={wrap}>
            <Orbs />
            <div style={{ ...card, maxWidth: '560px' }} className="anim-fade-up">
                <Stepper step="quiz" />
                <DotProgress current={index} total={total} language={language} />

                {/* Q number + badge */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                            Question
                        </span>
                        <span style={{ fontSize: '28px', fontWeight: 900, color: meta.color, lineHeight: 1, fontFamily: "'Plus Jakarta Sans', sans-serif", textShadow: `0 0 20px ${meta.glow}` }}>
                            {index + 1}
                        </span>
                        <span style={{ fontSize: '14px', color: '#334155', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>/{total}</span>
                    </div>
                    <span style={{
                        fontSize: '10px', fontWeight: 800, padding: '3px 10px',
                        borderRadius: '9999px', textTransform: 'uppercase', letterSpacing: '0.07em',
                        background: lm.bg, color: lm.color, border: `1px solid ${lm.border}`,
                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                    }}>
                        {question.level}
                    </span>
                </div>

                {/* Question text */}
                <p style={{ fontSize: '15.5px', fontWeight: 700, color: '#E2E8F0', lineHeight: 1.6, marginBottom: '22px', fontFamily: "'Plus Jakarta Sans', sans-serif' " }}>
                    {question.question}
                </p>

                {/* Options */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                    {optionKeys.map((key, ki) => {
                        const isSelected   = selected === key;
                        const isCorrectOpt = confirmed && key === question.correct;
                        const isWrongOpt   = confirmed && isSelected && key !== question.correct;

                        const colors = isCorrectOpt
                            ? { bg: 'rgba(52,211,153,0.08)',  border: 'rgba(52,211,153,0.4)',  text: '#34D399', keyBg: 'rgba(52,211,153,0.2)',  keyCl: '#34D399', shadow: '0 0 16px rgba(52,211,153,0.1)' }
                            : isWrongOpt
                                ? { bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.4)', text: '#F87171', keyBg: 'rgba(239,68,68,0.2)',  keyCl: '#F87171', shadow: 'none' }
                                : isSelected
                                    ? { bg: 'rgba(37,99,235,0.1)',  border: meta.color,            text: '#93C5FD', keyBg: `rgba(${hexRgb(meta.color)},0.25)`, keyCl: meta.color, shadow: `0 0 20px rgba(${hexRgb(meta.color)},0.12)` }
                                    : { bg: 'rgba(255,255,255,0.02)', border: 'rgba(255,255,255,0.07)', text: '#94A3B8', keyBg: 'rgba(255,255,255,0.06)', keyCl: '#475569', shadow: 'none' };

                        return (
                            <button key={key} disabled={confirmed}
                                onClick={() => !confirmed && setSelected(key)}
                                style={{
                                    display: 'flex', alignItems: 'center', gap: '12px',
                                    padding: '13px 16px', borderRadius: '14px',
                                    border: `1.5px solid ${colors.border}`,
                                    background: colors.bg, color: colors.text,
                                    cursor: confirmed ? 'default' : 'pointer',
                                    textAlign: 'left', fontSize: '14px',
                                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                                    transition: 'all 0.18s cubic-bezier(0.34,1.56,0.64,1)',
                                    boxShadow: colors.shadow,
                                    fontWeight: isSelected || isCorrectOpt ? 600 : 400,
                                    transform: isSelected && !confirmed ? 'scale(1.01)' : 'scale(1)',
                                    animation: isSelected && !confirmed ? 'none' : 'none',
                                }}>
                                <span style={{
                                    width: '30px', height: '30px', borderRadius: '9px', flexShrink: 0,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: '12px', fontWeight: 800,
                                    background: colors.keyBg, color: colors.keyCl,
                                    transition: 'all 0.18s', fontFamily: "'Plus Jakarta Sans', sans-serif",
                                }}>
                                    {isCorrectOpt
                                        ? <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                                        : isWrongOpt
                                            ? <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                            : key
                                    }
                                </span>
                                <span style={{ lineHeight: 1.5, flex: 1 }}>{question.options[key]}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Feedback */}
                {confirmed && (
                    <div style={{
                        padding: '12px 16px', borderRadius: '12px', marginBottom: '16px',
                        background: correct ? 'rgba(52,211,153,0.07)' : 'rgba(239,68,68,0.07)',
                        border: `1px solid ${correct ? 'rgba(52,211,153,0.25)' : 'rgba(239,68,68,0.25)'}`,
                        fontSize: '13px', fontWeight: 600,
                        color: correct ? '#34D399' : '#F87171',
                        display: 'flex', alignItems: 'flex-start', gap: '8px',
                        animation: 'fadeUp 0.22s ease both',
                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                    }}>
                        {correct
                            ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" style={{ flexShrink: 0, marginTop: '1px' }}><polyline points="20 6 9 17 4 12"/></svg>
                            : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ flexShrink: 0, marginTop: '1px' }}><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                        }
                        <span>
                            {correct ? 'Bonne réponse !' : <>Mauvaise réponse. La bonne réponse était : <strong>({question.correct}) {question.options[question.correct]}</strong></>}
                        </span>
                    </div>
                )}

                {!confirmed ? (
                    <button
                        onClick={() => selected && setConfirmed(true)}
                        disabled={!selected}
                        style={{
                            ...actionBtn,
                            background: selected ? `linear-gradient(135deg,${meta.color},#7C3AED)` : 'rgba(255,255,255,0.05)',
                            boxShadow: selected ? `0 4px 20px rgba(${hexRgb(meta.color)},0.35)` : 'none',
                            color: selected ? '#fff' : '#334155',
                            cursor: selected ? 'pointer' : 'not-allowed',
                            border: selected ? 'none' : '1px solid rgba(255,255,255,0.07)',
                        }}>
                        Valider ma réponse
                    </button>
                ) : (
                    <button style={actionBtn} onClick={() => onNext(selected)}>
                        {isLast ? 'Voir mon niveau' : 'Question suivante'}
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                            <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                        </svg>
                    </button>
                )}
            </div>
        </div>
    );
}

/* ── Result screen ────────────────────────────────────────────────────── */
function ResultScreen({ result, language, onContinue }) {
    const [displayed, setDisplayed] = useState(0);
    const lm   = LEVEL_META[result.level] || LEVEL_META['Débutant'];
    const meta = LANG_META[language] || LANG_META.Python;

    // Animate score counter
    useEffect(() => {
        const target = result.score_pct;
        let current = 0;
        const inc = Math.ceil(target / 30);
        const timer = setInterval(() => {
            current = Math.min(current + inc, target);
            setDisplayed(current);
            if (current >= target) clearInterval(timer);
        }, 40);
        return () => clearInterval(timer);
    }, [result.score_pct]);

    const circumference = 2 * Math.PI * 44;
    const offset = circumference - (displayed / 100) * circumference;

    return (
        <div style={wrap}>
            {/* Animated glow behind card */}
            <div style={{
                position: 'fixed', top: '50%', left: '50%',
                transform: 'translate(-50%,-50%)',
                width: '500px', height: '500px', borderRadius: '50%',
                background: `radial-gradient(circle, rgba(${hexRgb(lm.color)},0.1) 0%, transparent 65%)`,
                pointerEvents: 'none', animation: 'glowPulse 3s ease infinite',
            }} />

            <div style={{ ...card, textAlign: 'center', maxWidth: '480px' }} className="anim-scale-in">
                <Stepper step="result" />

                {/* Score ring */}
                <div style={{ position: 'relative', width: '120px', height: '120px', margin: '0 auto 20px' }}>
                    <svg width="120" height="120" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
                        <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="7"/>
                        <circle cx="50" cy="50" r="44" fill="none"
                            stroke="url(#scoreGrad)" strokeWidth="7"
                            strokeDasharray={circumference}
                            strokeDashoffset={offset}
                            strokeLinecap="round"
                            style={{ transition: 'stroke-dashoffset 0.05s linear', filter: `drop-shadow(0 0 8px ${lm.glow})` }}
                        />
                        <defs>
                            <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor={lm.color} />
                                <stop offset="100%" stopColor={meta.color} />
                            </linearGradient>
                        </defs>
                    </svg>
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: '32px', fontWeight: 900, color: '#F1F5F9', lineHeight: 1, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                            {displayed}
                        </span>
                        <span style={{ fontSize: '11px', color: '#475569', fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600 }}>/ 100</span>
                    </div>
                </div>

                <p style={{ fontSize: '13px', color: '#475569', marginBottom: '4px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    {result.correct} bonne{result.correct > 1 ? 's' : ''} réponse{result.correct > 1 ? 's' : ''} sur {result.total} · {language}
                </p>

                {/* Level badge */}
                <div style={{
                    display: 'inline-flex', alignItems: 'center', gap: '10px',
                    padding: '11px 32px', borderRadius: '9999px', margin: '16px 0 18px',
                    background: lm.bg, border: `1.5px solid ${lm.border}`,
                    fontSize: '18px', fontWeight: 900, color: lm.color,
                    boxShadow: `0 0 28px ${lm.glow}`,
                    fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.02em',
                }}>
                    <div style={{ width: '9px', height: '9px', borderRadius: '50%', background: lm.color, boxShadow: `0 0 8px ${lm.color}`, animation: 'pulse 2s ease infinite' }} />
                    {result.level}
                </div>

                <p style={{ fontSize: '14px', color: '#64748B', maxWidth: '340px', margin: '0 auto 28px', lineHeight: 1.75, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    {result.level === 'Débutant' && `Bienvenue ! CodeMentor va vous guider avec des exercices adaptés aux débutants en ${language}.`}
                    {result.level === 'Intermédiaire' && `Bon niveau ! Vous maîtrisez les bases de ${language}. Place aux défis intermédiaires.`}
                    {result.level === 'Avancé' && `Excellent niveau en ${language} ! Des exercices stimulants vous attendent.`}
                </p>

                {/* Breakdown */}
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '28px' }}>
                    {Object.entries(result.level_points).map(([lvl, pts]) => {
                        const lmini = LEVEL_META[lvl] || LEVEL_META['Débutant'];
                        return (
                            <div key={lvl} style={{
                                padding: '12px 16px', borderRadius: '14px',
                                background: lmini.bg, border: `1px solid ${lmini.border}`,
                                textAlign: 'center', minWidth: '88px',
                            }}>
                                <div style={{ fontSize: '22px', fontWeight: 900, color: lmini.color, fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1 }}>{pts}</div>
                                <div style={{ fontSize: '10px', color: lmini.color, fontWeight: 700, opacity: 0.8, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '4px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{lvl}</div>
                            </div>
                        );
                    })}
                </div>

                <button
                    style={{ ...actionBtn, width: 'auto', padding: '14px 44px', background: lm.gradient, boxShadow: `0 6px 24px ${lm.glow}` }}
                    onClick={() => onContinue(result.level)}
                    onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                    onMouseLeave={e => e.currentTarget.style.transform = 'none'}>
                    Commencer CodeMentor
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                    </svg>
                </button>
            </div>
        </div>
    );
}

/* ── Main ─────────────────────────────────────────────────────────────── */
export default function LevelTest({ onComplete }) {
    const [step,       setStep]       = useState('lang');
    const [language,   setLanguage]   = useState(null);
    const [languages,  setLanguages]  = useState([]);
    const [questions,  setQuestions]  = useState([]);
    const [currentIdx, setCurrentIdx] = useState(0);
    const [answers,    setAnswers]    = useState({});
    const [result,     setResult]     = useState(null);
    const [loading,    setLoading]    = useState(false);
    const [error,      setError]      = useState('');

    useEffect(() => {
        fetch(`${API}/qcm/languages`, { credentials: 'include' })
            .then(r => r.json())
            .then(d => setLanguages(d.languages || []))
            .catch(() => setError('Impossible de contacter le serveur.'));
    }, []);

    const handleLanguageSelect = async (lang) => {
        setLanguage(lang);
        setLoading(true);
        setError('');
        try {
            const seed = Math.floor(Math.random() * 1_000_000);
            const r = await fetch(`${API}/qcm/questions?language=${encodeURIComponent(lang)}&seed=${seed}`, { credentials: 'include' });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || 'Erreur');
            setQuestions(d.questions || []);
            setCurrentIdx(0); setAnswers({});
            setStep('quiz');
        } catch (e) { setError(e.message); }
        setLoading(false);
    };

    const handleAnswer = async (chosen) => {
        const q = questions[currentIdx];
        const newAnswers = { ...answers, [q.id]: chosen };
        setAnswers(newAnswers);
        if (currentIdx < questions.length - 1) {
            setCurrentIdx(i => i + 1);
        } else {
            setLoading(true);
            try {
                const r = await fetch(`${API}/qcm/evaluate`, {
                    method: 'POST', credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ language, answers: newAnswers }),
                });
                const d = await r.json();
                setResult(d); setStep('result');
            } catch { setError('Erreur lors du calcul du niveau.'); }
            setLoading(false);
        }
    };

    if (error) return (
        <div style={wrap}>
            <div style={card}>
                <div style={{ display: 'flex', gap: '10px', padding: '14px 16px', background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: '12px', marginBottom: '16px' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0 }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    <span style={{ fontSize: '13px', color: '#FCA5A5', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{error}</span>
                </div>
                <button style={actionBtn} onClick={() => { setError(''); setStep('lang'); }}>Réessayer</button>
            </div>
        </div>
    );

    if (loading) return (
        <div style={wrap}>
            <div style={{ ...card, textAlign: 'center', padding: '64px 40px' }}>
                <div style={{ position: 'relative', width: '48px', height: '48px', margin: '0 auto 20px' }}>
                    <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '3px solid rgba(255,255,255,0.05)', borderTopColor: '#3B82F6', animation: 'spin 0.9s linear infinite' }} />
                    <div style={{ position: 'absolute', inset: '8px', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.03)', borderBottomColor: '#8B5CF6', animation: 'spin 1.4s linear infinite reverse' }} />
                </div>
                <p style={{ color: '#475569', fontSize: '14px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    {step === 'lang' ? 'Chargement…' : 'Calcul de votre niveau…'}
                </p>
            </div>
        </div>
    );

    if (step === 'lang') return <LanguagePicker languages={languages} onSelect={handleLanguageSelect} />;
    if (step === 'quiz' && questions.length > 0)
        return <QuestionCard key={currentIdx} question={questions[currentIdx]} index={currentIdx} total={questions.length} language={language} isLast={currentIdx === questions.length - 1} onNext={handleAnswer} />;
    if (step === 'result' && result)
        return <ResultScreen result={result} language={language} onContinue={onComplete} />;
    return null;
}

/* ── Background orbs ──────────────────────────────────────────────────── */
function Orbs() {
    return (
        <>
            <div style={{ position: 'fixed', top: '10%', left: '8%', width: '320px', height: '320px', borderRadius: '50%', background: 'radial-gradient(circle,rgba(37,99,235,0.1) 0%,transparent 70%)', pointerEvents: 'none', animation: 'float 7s ease-in-out infinite' }} />
            <div style={{ position: 'fixed', bottom: '15%', right: '8%', width: '260px', height: '260px', borderRadius: '50%', background: 'radial-gradient(circle,rgba(124,58,237,0.08) 0%,transparent 70%)', pointerEvents: 'none', animation: 'float 9s ease-in-out infinite reverse' }} />
        </>
    );
}

/* ── Shared styles ────────────────────────────────────────────────────── */
const wrap = {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    minHeight: '100vh', background: '#020617',
    padding: '24px', fontFamily: "'Plus Jakarta Sans', sans-serif",
    position: 'relative', overflow: 'hidden',
};

const card = {
    width: '100%', maxWidth: '520px',
    background: 'linear-gradient(160deg,rgba(13,24,54,0.96) 0%,rgba(8,14,36,0.96) 100%)',
    backdropFilter: 'blur(24px)',
    borderRadius: '24px', padding: '36px',
    border: '1px solid rgba(255,255,255,0.08)',
    boxShadow: '0 32px 80px rgba(2,6,23,0.7), inset 0 1px 0 rgba(255,255,255,0.04)',
    position: 'relative',
};

const actionBtn = {
    width: '100%', padding: '14px',
    background: 'linear-gradient(135deg,#2563EB,#7C3AED)',
    color: '#fff', border: 'none', borderRadius: '14px',
    fontSize: '14px', fontWeight: 800,
    cursor: 'pointer', fontFamily: "'Plus Jakarta Sans', sans-serif",
    boxShadow: '0 4px 20px rgba(37,99,235,0.4)',
    transition: 'all 0.22s cubic-bezier(0.34,1.56,0.64,1)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
};

/* Helper: hex color to "r,g,b" */
function hexRgb(hex) {
    const r = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return r ? `${parseInt(r[1],16)},${parseInt(r[2],16)},${parseInt(r[3],16)}` : '255,255,255';
}
