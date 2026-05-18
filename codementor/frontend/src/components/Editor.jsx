import React, { useState, useEffect, useRef } from 'react';
import { submitCode, executeCode, saveCodeSnapshot } from '../services/api';

const LANGUAGES = ['Python', 'Java', 'C++', 'JavaScript', 'C'];
const EXECUTABLE_LANGS = new Set(['Python', 'JavaScript']);

// ─── Language config ──────────────────────────────────────────────────────────
const LANG_CONFIG = {
    Python:     { color: '#3B82F6', dot: '#60A5FA', placeholder: '# Écrivez votre code Python ici\n\ndef hello():\n    print("Hello, World!")\n\nhello()' },
    Java:       { color: '#F59E0B', dot: '#FCD34D', placeholder: '// Code Java\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello!");\n    }\n}' },
    'C++':      { color: '#EF4444', dot: '#F87171', placeholder: '// Code C++\n#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello!" << endl;\n    return 0;\n}' },
    JavaScript: { color: '#EAB308', dot: '#FDE047', placeholder: '// Code JavaScript\nfunction hello() {\n    console.log("Hello, World!");\n}\n\nhello();' },
    C:          { color: '#8B5CF6', dot: '#A78BFA', placeholder: '// Code C\n#include <stdio.h>\n\nint main() {\n    printf("Hello, World!\\n");\n    return 0;\n}' },
};

// ─── Score ring ───────────────────────────────────────────────────────────────
function ScoreRing({ score, size = 64 }) {
    const color = score >= 80 ? '#10B981' : score >= 50 ? '#F59E0B' : '#EF4444';
    const r     = (size / 2) - 5;
    const circ  = 2 * Math.PI * r;
    return (
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', flexShrink: 0 }}>
            <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#F1F5F9" strokeWidth="5"/>
            <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="5"
                strokeDasharray={`${circ * score / 100} ${circ}`} strokeLinecap="round"
                style={{ transition: 'stroke-dasharray 0.7s ease' }}/>
            <text x="50%" y="52%" dominantBaseline="middle" textAnchor="middle"
                style={{ fontSize: size * 0.26, fontWeight: 800, fill: color, fontFamily: 'inherit',
                    transform: 'rotate(90deg)', transformOrigin: '50% 50%' }}>
                {score}
            </text>
        </svg>
    );
}

// ─── Feedback section ─────────────────────────────────────────────────────────
function FeedbackSection({ color, bgColor, label, icon, items }) {
    if (!items?.length) return null;
    return (
        <div style={{ background: bgColor, border: `1px solid ${color}28`, borderRadius: '12px', padding: '14px 16px', marginBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 700, fontSize: '12px', color, marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {icon} {label}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                {items.map((item, i) => (
                    <div key={i} style={{ display: 'flex', gap: '8px', fontSize: '13px', color: '#334155', lineHeight: 1.5 }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" style={{ flexShrink: 0, marginTop: '2px' }}>
                            <polyline points="9 18 15 12 9 6"/>
                        </svg>
                        <span>{typeof item === 'object' ? `Ligne ${item.line}: ${item.description}` : item}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

// ─── Execution result panel ───────────────────────────────────────────────────
function ExecutionResult({ result, onClose }) {
    if (!result) return null;
    const isBlocked = result.blocked;
    const hasOutput = result.output?.trim();
    const hasError  = result.error?.trim();
    const noDocker  = result.docker_available === false;
    const status    = isBlocked ? 'blocked' : result.success ? 'success' : hasError ? 'error' : 'info';

    const STATUS_STYLE = {
        blocked: { bg: '#FEF2F2', border: '#FECACA', title: '#DC2626', icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg> },
        success: { bg: '#ECFDF5', border: '#A7F3D0', title: '#059669', icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg> },
        error:   { bg: '#FEF2F2', border: '#FECACA', title: '#DC2626', icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> },
        info:    { bg: '#EFF6FF', border: '#BFDBFE', title: '#2563EB', icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> },
    };
    const s = STATUS_STYLE[status];
    const title = isBlocked ? 'Code bloqué — violation de sécurité' : result.success ? 'Exécution réussie' : hasError ? 'Erreur d\'exécution' : 'Analyse de sécurité';

    return (
        <div style={{ background: s.bg, border: `1px solid ${s.border}`, borderRadius: '14px', overflow: 'hidden' }} className="anim-fade-up">
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: `1px solid ${s.border}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: s.title, fontWeight: 700, fontSize: '13px' }}>
                    {s.icon} {title}
                </div>
                <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', display: 'flex', alignItems: 'center', padding: '2px' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
            </div>

            <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {/* Security violations */}
                {isBlocked && result.violations?.map((v, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '8px 12px', borderRadius: '8px', background: '#FEF2F2', border: '1px solid #FECACA', fontSize: '12px', color: '#DC2626' }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0, marginTop: '1px' }}><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>
                        {v}
                    </div>
                ))}

                {/* Output */}
                {hasOutput && (
                    <div>
                        <div style={{ fontSize: '10px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '6px' }}>Sortie</div>
                        <pre style={terminalBox('#0F172A', '#A3E635')}>{result.output}</pre>
                    </div>
                )}

                {/* Error */}
                {hasError && !isBlocked && (
                    <div>
                        <div style={{ fontSize: '10px', fontWeight: 700, color: '#EF4444', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '6px' }}>Erreur</div>
                        <pre style={terminalBox('#1C0A0A', '#F87171')}>{result.error}</pre>
                    </div>
                )}

                {/* No docker note */}
                {noDocker && (
                    <div style={{ display: 'flex', gap: '8px', padding: '10px 12px', background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '8px', fontSize: '12px', color: '#2563EB' }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0 }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                        {result.note || 'Analyse statique réussie. Docker non disponible — fallback local utilisé.'}
                    </div>
                )}

                {/* Security OK */}
                {result.security_passed && !hasOutput && !hasError && !noDocker && !isBlocked && (
                    <div style={{ display: 'flex', gap: '8px', padding: '10px 12px', background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '8px', fontSize: '12px', color: '#059669' }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ flexShrink: 0 }}><polyline points="20 6 9 17 4 12"/></svg>
                        Analyse de sécurité réussie — aucune violation détectée.
                    </div>
                )}
            </div>
        </div>
    );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function Editor({ exercise }) {
    const [language,    setLanguage]    = useState(exercise?.language || 'Python');
    const [code,        setCode]        = useState('');
    const [loading,     setLoading]     = useState(false);
    const [execLoading, setExecLoading] = useState(false);
    const [feedback,    setFeedback]    = useState(null);
    const [execResult,  setExecResult]  = useState(null);

    // ── Snapshot tracking ────────────────────────────────────────────────────
    const codeRef       = useRef(code);
    const exerciseRef   = useRef(exercise);
    const prevCodeRef   = useRef('');
    const pasteDetected = useRef(false);

    useEffect(() => { codeRef.current = code; },         [code]);
    useEffect(() => { exerciseRef.current = exercise; }, [exercise]);

    useEffect(() => {
        const takeSnapshot = () => {
            const curr = codeRef.current;
            const prev = prevCodeRef.current;
            if (curr === prev) return;
            const prevLines = prev ? prev.split('\n').length : 0;
            const currLines = curr ? curr.split('\n').length : 0;
            const charDelta = curr.length - prev.length;
            const isPaste   = pasteDetected.current && charDelta > 50;
            pasteDetected.current = false;
            saveCodeSnapshot({ code_snapshot: curr, exercise_id: exerciseRef.current?.id ?? null, lines_added: Math.max(0, currLines - prevLines), lines_removed: Math.max(0, prevLines - currLines), char_delta: charDelta, is_paste: isPaste });
            prevCodeRef.current = curr;
        };
        const interval = setInterval(takeSnapshot, 10000);
        return () => clearInterval(interval);
    }, []);

    const handleKeyDown = (e) => {
        if (e.key === 'Tab') {
            e.preventDefault();
            const s = e.target.selectionStart, end = e.target.selectionEnd;
            setCode(code.substring(0, s) + '  ' + code.substring(end));
            setTimeout(() => { e.target.selectionStart = e.target.selectionEnd = s + 2; }, 0);
        }
    };

    const handleAnalyze = async () => {
        if (!code.trim()) return;
        setLoading(true);
        setFeedback(null);
        const res = await submitCode({ code, language, exercise_id: exercise?.id ?? null });
        if (res.data) setFeedback(res.data);
        setLoading(false);
    };

    const handleExecute = async () => {
        if (!code.trim()) return;
        setExecLoading(true);
        setExecResult(null);
        const res = await executeCode({ code, language });
        const result = res.data || { blocked: false, success: false, output: '', error: res.error, security_passed: false };
        setExecResult(result);
        setExecLoading(false);
        const outputText = result.blocked ? `[BLOQUÉ] ${result.violations?.join('; ') || result.error}` : (result.output || result.error || '(aucune sortie)');
        saveCodeSnapshot({ code_snapshot: code, exercise_id: exerciseRef.current?.id ?? null, lines_added: 0, lines_removed: 0, char_delta: 0, is_paste: false, execution_output: outputText, execution_success: result.success === true });
    };

    const lang   = LANG_CONFIG[language] || LANG_CONFIG.Python;
    const lines  = code.split('\n').length;
    const chars  = code.length;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>

            {/* Exercise context banner */}
            {exercise && (
                <div style={{ background: lang.color + '0D', border: `1px solid ${lang.color}28`, borderRadius: '12px', padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }} className="anim-fade-up">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: lang.color, boxShadow: `0 0 6px ${lang.color}80` }} />
                        <div>
                            <div style={{ fontSize: '10px', fontWeight: 700, color: lang.color, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '2px' }}>Exercice actuel</div>
                            <div style={{ fontWeight: 700, fontSize: '14px', color: '#0F172A' }}>{exercise.title || exercise.topic}</div>
                        </div>
                    </div>
                    <span style={{ background: lang.color + '14', color: lang.color, border: `1px solid ${lang.color}30`, fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '99px' }}>{exercise.language}</span>
                </div>
            )}

            {/* Editor panel */}
            <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 2px 12px rgba(15,23,42,0.06)' }} className="anim-fade-up">

                {/* Toolbar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                    {/* Left: window dots + lang selector */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ display: 'flex', gap: '5px' }}>
                            {['#FF5F57','#FFBD2E','#28CA41'].map((c,i) => <div key={i} style={{ width: 10, height: 10, borderRadius: '50%', background: c }} />)}
                        </div>
                        <div style={{ width: '1px', height: '16px', background: '#E2E8F0' }} />
                        <select
                            value={language}
                            onChange={e => { setLanguage(e.target.value); setExecResult(null); setFeedback(null); }}
                            style={{ background: 'transparent', border: 'none', outline: 'none', fontFamily: 'inherit', fontSize: '13px', fontWeight: 600, color: lang.color, cursor: 'pointer', appearance: 'none', paddingRight: '4px' }}
                        >
                            {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                        </select>
                        <div style={{ width: 7, height: 7, borderRadius: '50%', background: lang.dot, boxShadow: `0 0 4px ${lang.dot}` }} />
                    </div>

                    {/* Right: action buttons */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {/* Sandbox badge */}
                        <span style={{ fontSize: '10px', fontWeight: 700, color: '#10B981', background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '99px', padding: '3px 9px', display: 'flex', alignItems: 'center', gap: '4px', letterSpacing: '0.03em' }}>
                            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                            Sandbox
                        </span>

                        {/* Execute */}
                        <button onClick={handleExecute} disabled={execLoading || !code.trim()}
                            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 14px', borderRadius: '8px', border: '1.5px solid #10B981', background: execLoading || !code.trim() ? 'transparent' : '#ECFDF5', color: !code.trim() ? '#94A3B8' : '#059669', fontSize: '12px', fontWeight: 700, cursor: !code.trim() ? 'not-allowed' : 'pointer', fontFamily: 'inherit', transition: 'all 0.15s', opacity: !code.trim() ? 0.5 : 1 }}>
                            {execLoading
                                ? <><span style={{ width: 12, height: 12, border: '2px solid rgba(5,150,105,0.25)', borderTopColor: '#059669', borderRadius: '50%', animation: 'spin 0.7s linear infinite', display: 'inline-block' }}/>Exécution…</>
                                : <><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>Exécuter</>
                            }
                        </button>

                        {/* Analyze */}
                        <button onClick={handleAnalyze} disabled={loading || !code.trim()}
                            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 14px', borderRadius: '8px', border: 'none', background: loading || !code.trim() ? '#E2E8F0' : 'linear-gradient(135deg, #2563EB, #1D4ED8)', color: loading || !code.trim() ? '#94A3B8' : '#fff', fontSize: '12px', fontWeight: 700, cursor: !code.trim() ? 'not-allowed' : 'pointer', fontFamily: 'inherit', transition: 'all 0.15s', boxShadow: !code.trim() ? 'none' : '0 4px 12px rgba(37,99,235,0.3)' }}>
                            {loading
                                ? <><span style={{ width: 12, height: 12, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.7s linear infinite', display: 'inline-block' }}/>Analyse…</>
                                : <><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>Analyser IA</>
                            }
                        </button>
                    </div>
                </div>

                {/* Code area */}
                <textarea
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onPaste={() => { pasteDetected.current = true; }}
                    placeholder={lang.placeholder}
                    spellCheck={false} autoCapitalize="none" autoCorrect="off"
                    style={{ width: '100%', minHeight: '340px', fontFamily: "'JetBrains Mono', 'Fira Code', monospace", fontSize: '13.5px', lineHeight: '1.75', background: '#0A1628', color: '#CBD5E1', border: 'none', borderBottom: '1px solid #1E293B', padding: '20px 22px', resize: 'vertical', outline: 'none', boxSizing: 'border-box', caretColor: '#60A5FA', tabSize: 2, display: 'block' }}
                />

                {/* Status bar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 16px', background: '#0A1628', borderTop: '1px solid #1E293B' }}>
                    <div style={{ display: 'flex', gap: '16px' }}>
                        <span style={{ fontSize: '11px', color: '#475569', fontFamily: "'JetBrains Mono', monospace" }}>
                            Ln {lines} · Col 1
                        </span>
                        <span style={{ fontSize: '11px', color: '#475569', fontFamily: "'JetBrains Mono', monospace" }}>
                            {chars} chars
                        </span>
                        {!EXECUTABLE_LANGS.has(language) && (
                            <span style={{ fontSize: '11px', color: '#F59E0B', fontFamily: "'JetBrains Mono', monospace" }}>
                                Analyse statique uniquement
                            </span>
                        )}
                    </div>
                    <button onClick={() => { setCode(''); setFeedback(null); setExecResult(null); }}
                        style={{ background: 'none', border: 'none', color: '#475569', fontSize: '11px', cursor: 'pointer', fontFamily: 'inherit', padding: '2px 6px', borderRadius: '4px', transition: 'color 0.12s' }}
                        onMouseEnter={e => e.currentTarget.style.color = '#94A3B8'}
                        onMouseLeave={e => e.currentTarget.style.color = '#475569'}>
                        Effacer
                    </button>
                </div>
            </div>

            {/* Execution result */}
            <ExecutionResult result={execResult} onClose={() => setExecResult(null)} />

            {/* AI Feedback */}
            {feedback && (
                <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '24px', boxShadow: '0 2px 12px rgba(15,23,42,0.06)' }} className="anim-fade-up">

                    {/* Header with score */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid #F1F5F9' }}>
                        <div>
                            <div style={{ fontSize: '16px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.2px', marginBottom: '4px' }}>Feedback pédagogique</div>
                            <div style={{ fontSize: '12px', color: '#94A3B8' }}>Analyse IA de votre code — {language}</div>
                        </div>
                        <ScoreRing score={feedback.score ?? 0} size={60} />
                    </div>

                    {/* Plagiarism alert */}
                    {feedback.plagiarism_flags > 0 && (
                        <div style={{ display: 'flex', gap: '10px', padding: '11px 14px', borderRadius: '10px', marginBottom: '16px', background: '#FFFBEB', border: '1px solid #FDE68A', fontSize: '13px', color: '#D97706' }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0, marginTop: '1px' }}><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                            <span><strong>Attention :</strong> similarité détectée avec {feedback.plagiarism_flags} autre(s) soumission(s). Transmis à l'instructeur pour vérification.</span>
                        </div>
                    )}

                    {/* Summary */}
                    {feedback.summary && (
                        <div style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7, marginBottom: '18px', padding: '14px 16px', background: '#F8FAFC', borderRadius: '10px', borderLeft: '3px solid #2563EB' }}>
                            {feedback.summary}
                        </div>
                    )}

                    {/* Sections */}
                    <FeedbackSection color="#10B981" bgColor="#ECFDF5" label="Points positifs"
                        icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>}
                        items={feedback.positives}/>
                    <FeedbackSection color="#EF4444" bgColor="#FEF2F2" label="Erreurs détectées"
                        icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/></svg>}
                        items={feedback.errors}/>
                    <FeedbackSection color="#2563EB" bgColor="#EFF6FF" label="Corrections suggérées"
                        icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>}
                        items={feedback.corrections}/>
                    <FeedbackSection color="#F59E0B" bgColor="#FFFBEB" label="Pistes d'amélioration"
                        icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>}
                        items={feedback.improvements}/>

                    {/* Copy */}
                    <button onClick={() => navigator.clipboard.writeText(JSON.stringify(feedback, null, 2))}
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px', background: 'none', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '7px 14px', fontSize: '12px', fontWeight: 600, color: '#64748B', cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s' }}
                        onMouseEnter={e => { e.currentTarget.style.background = '#F8FAFC'; e.currentTarget.style.color = '#334155'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = '#64748B'; }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                        Copier le feedback JSON
                    </button>
                </div>
            )}
        </div>
    );
}

// ─── Terminal box ─────────────────────────────────────────────────────────────
const terminalBox = (bg, color) => ({
    background: bg, color,
    fontFamily: "'JetBrains Mono', monospace", fontSize: '12.5px',
    lineHeight: 1.65, padding: '14px 16px', borderRadius: '10px',
    border: '1px solid rgba(255,255,255,0.07)',
    margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
    maxHeight: '260px', overflowY: 'auto',
});
