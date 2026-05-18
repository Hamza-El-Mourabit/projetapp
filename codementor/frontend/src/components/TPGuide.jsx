import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    uploadTPFile, getTPGuide, sendTPGuideMessage,
    requestTPHint, nextTPStep, getTPGuideSessions, reviewStepCode,
} from '../services/api';

// ─── Rendu markdown minimal ───────────────────────────────────────────────────
function MiniMd({ text }) {
    const lines = (text || '').split('\n');
    return (
        <div>
            {lines.map((line, i) => {
                const html = line
                    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
                    .replace(/_(.+?)_/g, '<em>$1</em>');
                if (line.startsWith('---')) return <hr key={i} style={{ border: 'none', borderTop: '1px solid rgba(0,0,0,0.1)', margin: '8px 0' }} />;
                if (line.startsWith('• ') || line.startsWith('- ')) return (
                    <div key={i} style={{ display: 'flex', gap: '6px', marginBottom: '3px' }}>
                        <span>•</span>
                        <span dangerouslySetInnerHTML={{ __html: html.replace(/^[•\-]\s*/, '') }} />
                    </div>
                );
                return line.trim()
                    ? <p key={i} style={{ margin: '4px 0' }} dangerouslySetInnerHTML={{ __html: html }} />
                    : <div key={i} style={{ height: '6px' }} />;
            })}
        </div>
    );
}

// ─── Bulle de message ─────────────────────────────────────────────────────────
function Bubble({ msg }) {
    const isUser = msg.role === 'user';
    const isHint = msg.role === 'hint';
    const time = msg.created_at
        ? new Date(msg.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
        : '';

    const styles = {
        user:      { background: '#2563EB', color: '#fff', borderRadius: '16px 16px 4px 16px', maxWidth: '72%', padding: '11px 15px' },
        assistant: { background: '#F8FAFC', color: '#0F172A', borderRadius: '4px 16px 16px 16px', maxWidth: '82%', padding: '12px 15px', border: '1px solid #E2E8F0' },
        hint:      { background: '#FFFBEB', color: '#78350F', borderRadius: '4px 16px 16px 16px', maxWidth: '82%', padding: '12px 15px', border: '1px solid #FDE68A' },
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: isUser ? 'flex-end' : 'flex-start', marginBottom: '12px', gap: '3px' }}>
            {isHint && <span style={{ fontSize: '11px', fontWeight: 700, color: '#D97706', paddingLeft: '4px' }}>💡 Indice</span>}
            {!isUser && !isHint && <span style={{ fontSize: '11px', color: '#94A3B8', paddingLeft: '4px' }}>🎓 Tuteur</span>}
            <div style={{ ...styles[msg.role] || styles.assistant, fontSize: '14px', lineHeight: 1.65 }}>
                {isUser ? <span>{msg.content}</span> : <MiniMd text={msg.content} />}
            </div>
            {time && <span style={{ fontSize: '10px', color: '#94A3B8', paddingLeft: '4px', paddingRight: '4px' }}>{time}</span>}
        </div>
    );
}

// ─── Pastille difficulté ──────────────────────────────────────────────────────
function DiffBadge({ d }) {
    const map = { facile: { bg: '#ECFDF5', c: '#059669' }, moyen: { bg: '#FFFBEB', c: '#D97706' }, difficile: { bg: '#FEF2F2', c: '#DC2626' } };
    const s = map[d] || map.moyen;
    return <span style={{ background: s.bg, color: s.c, fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '9999px' }}>{d}</span>;
}

// ─── Pastille statut étape ────────────────────────────────────────────────────
const STATUS_MAP = {
    todo:        { label: 'À faire',   bg: '#F1F5F9', c: '#64748B' },
    in_progress: { label: 'En cours',  bg: '#EFF6FF', c: '#2563EB' },
    done:        { label: 'Terminé',   bg: '#ECFDF5', c: '#059669' },
};
function StatusBadge({ s }) {
    const st = STATUS_MAP[s] || STATUS_MAP.todo;
    return <span style={{ background: st.bg, color: st.c, fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '9999px' }}>{st.label}</span>;
}

// ─── Zone de dépôt de fichier ─────────────────────────────────────────────────
function FileDropZone({ onFile, loading }) {
    const [dragging, setDragging] = useState(false);
    const [fileName, setFileName] = useState('');
    const inputRef = useRef(null);

    const handleFile = (file) => {
        if (!file) return;
        const allowed = ['pdf', 'docx', 'doc', 'txt', 'md'];
        const ext = file.name.split('.').pop().toLowerCase();
        if (!allowed.includes(ext)) {
            alert('Format non supporté. Utilisez PDF, DOCX, TXT ou MD.');
            return;
        }
        setFileName(file.name);
        onFile(file);
    };

    return (
        <div
            onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]); }}
            onClick={() => inputRef.current?.click()}
            style={{
                border: `2px dashed ${dragging ? '#2563EB' : '#CBD5E1'}`,
                borderRadius: '12px', padding: '32px 20px', textAlign: 'center',
                cursor: 'pointer', background: dragging ? '#EFF6FF' : '#F8FAFC', transition: 'all 0.15s',
            }}
        >
            <input ref={inputRef} type="file" accept=".pdf,.docx,.doc,.txt,.md" style={{ display: 'none' }}
                onChange={e => handleFile(e.target.files[0])} />
            {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: 32, height: 32, border: '3px solid #BFDBFE', borderTopColor: '#2563EB', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                    <span style={{ fontSize: '14px', color: '#2563EB', fontWeight: 600 }}>Analyse du TP en cours…</span>
                    <span style={{ fontSize: '12px', color: '#94A3B8' }}>GPT-4o lit et structure ton sujet</span>
                </div>
            ) : fileName ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '28px' }}>📄</span>
                    <span style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A' }}>{fileName}</span>
                    <span style={{ fontSize: '12px', color: '#94A3B8' }}>Cliquer pour changer de fichier</span>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '36px' }}>📁</span>
                    <div>
                        <div style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A', marginBottom: '4px' }}>Dépose ton fichier TP ici</div>
                        <div style={{ fontSize: '13px', color: '#64748B' }}>ou clique pour parcourir</div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                        {['PDF', 'DOCX', 'TXT', 'MD'].map(fmt => (
                            <span key={fmt} style={{ background: '#E2E8F0', color: '#475569', fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '9999px' }}>{fmt}</span>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── IDE de code embarqué ─────────────────────────────────────────────────────
function CodeIDE({ stepIdx, sessionId, language, req }) {
    const [code,       setCode]       = useState('');
    const [output,     setOutput]     = useState('');
    const [running,    setRunning]    = useState(false);
    const [reviewing,  setReviewing]  = useState(false);
    const [review,     setReview]     = useState(null);
    const [pyodide,    setPyodide]    = useState(null);
    const [pyLoading,  setPyLoading]  = useState(false);
    const iframeRef = useRef(null);

    const lang = (language || 'python').toLowerCase();
    const canRun = ['python', 'javascript', 'js'].includes(lang);

    // Load Pyodide lazily when language is Python
    useEffect(() => {
        if (lang !== 'python') return;
        if (pyodide || pyLoading) return;
        setPyLoading(true);
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js';
        script.onload = async () => {
            try {
                const py = await window.loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/' });
                setPyodide(py);
            } catch (e) {
                setOutput('⚠️ Impossible de charger Pyodide : ' + e.message);
            } finally {
                setPyLoading(false);
            }
        };
        document.head.appendChild(script);
    }, [lang]);

    const runCode = async () => {
        if (!code.trim()) return;
        setRunning(true);
        setOutput('');
        setReview(null);

        try {
            if (lang === 'python') {
                if (!pyodide) { setOutput('⏳ Pyodide se charge encore…'); setRunning(false); return; }
                let captured = '';
                pyodide.setStdout({ batched: (s) => { captured += s + '\n'; } });
                pyodide.setStderr({ batched: (s) => { captured += '⚠️ ' + s + '\n'; } });
                try {
                    await pyodide.runPythonAsync(code);
                    setOutput(captured || '(aucune sortie)');
                } catch (e) {
                    setOutput('❌ Erreur :\n' + e.message);
                }
            } else if (lang === 'javascript' || lang === 'js') {
                // JS sandbox via iframe
                const result = await new Promise((resolve) => {
                    const iframe = document.createElement('iframe');
                    iframe.style.display = 'none';
                    iframe.sandbox = 'allow-scripts';
                    document.body.appendChild(iframe);
                    const logs = [];
                    iframe.contentWindow.console = {
                        log: (...a) => logs.push(a.map(String).join(' ')),
                        error: (...a) => logs.push('❌ ' + a.map(String).join(' ')),
                        warn: (...a) => logs.push('⚠️ ' + a.map(String).join(' ')),
                    };
                    try {
                        iframe.contentWindow.eval(code);
                        resolve(logs.join('\n') || '(aucune sortie)');
                    } catch (e) {
                        resolve('❌ Erreur : ' + e.message);
                    } finally {
                        document.body.removeChild(iframe);
                    }
                });
                setOutput(result);
            }
        } finally {
            setRunning(false);
        }
    };

    const runReview = async () => {
        if (!code.trim()) return;
        setReviewing(true);
        setReview(null);
        const res = await reviewStepCode(sessionId, stepIdx, { code, language: lang, output });
        if (res.data) setReview(res.data);
        else setReview({ verdict: '⚠️ Erreur', explanation: res.error || 'Impossible de contacter le serveur.' });
        setReviewing(false);
    };

    const applyFix = () => {
        if (review?.suggested_fix) {
            setCode(review.suggested_fix);
            setReview(null);
            setOutput('');
        }
    };

    if (!canRun) {
        return (
            <div style={{ margin: '12px 0', padding: '12px 16px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748B', marginBottom: '6px' }}>💻 Éditeur de code</div>
                <textarea
                    value={code} onChange={e => setCode(e.target.value)} spellCheck={false}
                    placeholder={`// Écris ton code ${lang} ici`}
                    style={{ width: '100%', minHeight: '120px', fontFamily: 'monospace', fontSize: '13px', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '10px', boxSizing: 'border-box', resize: 'vertical', background: '#1E293B', color: '#E2E8F0', outline: 'none' }}
                />
                <div style={{ marginTop: '8px', padding: '8px 12px', background: '#FEF3C7', borderRadius: '8px', fontSize: '12px', color: '#92400E' }}>
                    ⚠️ L'exécution de <strong>{lang.toUpperCase()}</strong> n'est pas disponible dans le navigateur. Utilise un IDE local (VS Code, GCC, JDK...) puis colle ta sortie dans le chat.
                </div>
                <button onClick={runReview} disabled={!code.trim() || reviewing}
                    style={{ marginTop: '10px', background: reviewing ? '#CBD5E1' : '#7C3AED', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 18px', fontSize: '12px', fontWeight: 700, cursor: reviewing ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>
                    {reviewing ? '⏳ Analyse…' : '🔍 Revue IA du code'}
                </button>
                {review && <ReviewCard review={review} onApply={applyFix} />}
            </div>
        );
    }

    return (
        <div style={{ margin: '12px 0', border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
            {/* Toolbar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#1E293B', padding: '8px 12px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase' }}>
                    {lang === 'python' ? '🐍 Python' : '🟨 JavaScript'}
                    {pyLoading && <span style={{ marginLeft: '6px', color: '#60A5FA' }}>(chargement Pyodide…)</span>}
                </span>
                <div style={{ flex: 1 }} />
                <button onClick={runCode} disabled={running || !code.trim() || (lang === 'python' && (pyLoading || !pyodide))}
                    style={{ background: '#10B981', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 14px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', opacity: running ? 0.7 : 1 }}>
                    {running ? '⏳ Exécution…' : '▶ Exécuter'}
                </button>
                <button onClick={runReview} disabled={!code.trim() || reviewing}
                    style={{ background: '#7C3AED', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 14px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', opacity: reviewing ? 0.7 : 1 }}>
                    {reviewing ? '⏳ Analyse…' : '🔍 Revue IA'}
                </button>
            </div>

            {/* Editor */}
            <textarea
                value={code} onChange={e => setCode(e.target.value)} spellCheck={false}
                placeholder={`# Écris ton code ${lang} ici\n`}
                style={{ width: '100%', minHeight: '140px', fontFamily: 'monospace', fontSize: '13px', border: 'none', borderBottom: '1px solid #334155', padding: '12px', boxSizing: 'border-box', resize: 'vertical', background: '#0F172A', color: '#E2E8F0', outline: 'none', display: 'block', lineHeight: 1.6 }}
            />

            {/* Output */}
            {output && (
                <div style={{ background: '#0D1117', padding: '10px 14px', borderTop: '1px solid #334155' }}>
                    <div style={{ fontSize: '10px', fontWeight: 700, color: '#6B7280', marginBottom: '4px', textTransform: 'uppercase' }}>Sortie</div>
                    <pre style={{ margin: 0, color: output.startsWith('❌') ? '#F87171' : '#4ADE80', fontSize: '12px', fontFamily: 'monospace', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {output}
                    </pre>
                </div>
            )}

            {/* Review result */}
            {review && <ReviewCard review={review} onApply={applyFix} />}
        </div>
    );
}

// ─── Carte de revue IA ────────────────────────────────────────────────────────
function ReviewCard({ review, onApply }) {
    const isOk = review.is_correct;
    const bgColor = isOk ? '#F0FDF4' : (review.verdict?.includes('⚠️') ? '#FFFBEB' : '#FEF2F2');
    const borderColor = isOk ? '#BBF7D0' : (review.verdict?.includes('⚠️') ? '#FDE68A' : '#FECACA');

    return (
        <div style={{ background: bgColor, border: `1px solid ${borderColor}`, padding: '14px 16px' }}>
            <div style={{ fontWeight: 700, fontSize: '14px', color: '#0F172A', marginBottom: '8px' }}>{review.verdict}</div>
            <p style={{ fontSize: '13px', color: '#374151', margin: '0 0 8px' }}>{review.explanation}</p>
            {review.quality_tips?.length > 0 && (
                <div style={{ marginBottom: '8px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#6B7280', marginBottom: '4px' }}>QUALITÉ</div>
                    {review.quality_tips.map((t, i) => (
                        <div key={i} style={{ fontSize: '12px', color: '#374151', display: 'flex', gap: '5px' }}>
                            <span>💡</span><span>{t}</span>
                        </div>
                    ))}
                </div>
            )}
            {review.errors?.length > 0 && (
                <div style={{ marginBottom: '8px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#DC2626', marginBottom: '4px' }}>ERREURS</div>
                    {review.errors.map((e, i) => (
                        <div key={i} style={{ fontSize: '12px', color: '#B91C1C', display: 'flex', gap: '5px' }}>
                            <span>✗</span><span>{e}</span>
                        </div>
                    ))}
                </div>
            )}
            {review.encouragement && (
                <div style={{ fontSize: '12px', fontStyle: 'italic', color: '#6B7280', marginBottom: review.suggested_fix ? '8px' : 0 }}>
                    {review.encouragement}
                </div>
            )}
            {review.suggested_fix && (
                <button onClick={onApply}
                    style={{ background: '#2563EB', color: '#fff', border: 'none', borderRadius: '8px', padding: '7px 16px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', marginTop: '6px' }}>
                    ✦ Appliquer la correction
                </button>
            )}
        </div>
    );
}

// ─── Barre d'indices progressifs ──────────────────────────────────────────────
function HintBar({ sessionId, stepIdx, stepHints, onHintAdded }) {
    const [revealed,  setRevealed]  = useState(0); // 0 = aucun, 1/2/3 = révélés jusqu'à ce niveau
    const [loading,   setLoading]   = useState(false);

    // Reset quand on change d'étape
    useEffect(() => { setRevealed(0); }, [stepIdx]);

    const LEVELS = [
        { level: 1, label: 'Indice léger',  dot: '#10B981', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { level: 2, label: 'Indice moyen',  dot: '#F59E0B', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
        { level: 3, label: 'Indice avancé', dot: '#EF4444', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
    ];

    const revealNext = async () => {
        const nextLevel = revealed + 1;
        if (nextLevel > 3) return;
        // Check if pre-generated hint exists
        const prebuilt = stepHints?.[String(nextLevel)];
        if (prebuilt) {
            onHintAdded({ id: `hint-pre-${stepIdx}-${nextLevel}`, role: 'hint', content: prebuilt, created_at: new Date().toISOString() });
            setRevealed(nextLevel);
            return;
        }
        setLoading(true);
        const res = await requestTPHint(sessionId, nextLevel);
        setLoading(false);
        if (res.data) {
            onHintAdded({ id: res.data.message_id, role: 'hint', content: res.data.hint, created_at: new Date().toISOString() });
            setRevealed(nextLevel);
        }
    };

    const nextLvl = LEVELS[revealed]; // next level to reveal (revealed = index into array since 0-based)

    return (
        <div style={{ padding: '8px 16px', borderTop: '1px solid #F1F5F9', background: '#FFFBEB', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#92400E' }}>💡 Indices</span>

            {/* Revealed badges */}
            {LEVELS.slice(0, revealed).map(({ level, label, dot, color, bg, border }) => (
                <span key={level} style={{ background: bg, border: `1px solid ${border}`, color, borderRadius: '9999px', padding: '3px 12px', fontSize: '11px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: dot, flexShrink: 0 }} />
                    {label}
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                </span>
            ))}

            {/* Next hint button */}
            {revealed < 3 && (
                <button onClick={revealNext} disabled={loading}
                    style={{ background: nextLvl.bg, border: `1px solid ${nextLvl.border}`, color: nextLvl.color, borderRadius: '9999px', padding: '3px 14px', fontSize: '12px', fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer', fontFamily: 'inherit', opacity: loading ? 0.6 : 1, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: nextLvl.dot, flexShrink: 0 }} />
                    {loading ? 'Chargement…' : `Révéler ${nextLvl.label}`}
                </button>
            )}
            {revealed === 3 && (
                <span style={{ fontSize: '11px', color: '#A16207', marginLeft: 'auto' }}>Tous les indices révélés</span>
            )}
        </div>
    );
}

// ─── Écran d'accueil / upload ─────────────────────────────────────────────────
function StartScreen({ onStart, pastSessions, onResume }) {
    const [file,    setFile]    = useState(null);
    const [title,   setTitle]   = useState('');
    const [loading, setLoading] = useState(false);
    const [error,   setError]   = useState('');

    const handleUpload = async () => {
        if (!file) { setError('Sélectionne un fichier TP.'); return; }
        setLoading(true);
        setError('');
        const fd = new FormData();
        fd.append('file', file);
        if (title) fd.append('tp_title', title);
        const res = await uploadTPFile(fd);
        setLoading(false);
        if (res.error) { setError(res.error); return; }
        onStart(res.data);
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ background: 'linear-gradient(135deg, #060F20, #0D1B35)', borderRadius: '16px', padding: '28px 32px', border: '1px solid rgba(255,255,255,0.07)' }}>
                <div style={{ fontSize: '26px', fontWeight: 800, color: '#fff', letterSpacing: '-0.5px', marginBottom: '8px' }}>
                    <span style={{ color: '#60A5FA' }}>Assistant</span> TP Guidé
                </div>
                <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', margin: 0, maxWidth: '500px', lineHeight: 1.7 }}>
                    Uploade ton fichier TP → je lis les exigences, je te dis ce qu'il faut comprendre pour chaque tâche,
                    et je t'accompagne <strong style={{ color: 'rgba(255,255,255,0.85)' }}>sans jamais te donner la solution.</strong>
                    Indices progressifs + IDE intégré + revue IA.
                </p>
            </div>

            <div className="card" style={{ padding: '28px' }}>
                <div style={{ marginBottom: '16px' }}>
                    <label style={lbl}>Titre (optionnel — sinon détecté automatiquement)</label>
                    <input style={inp} placeholder="Ex : TP3 — Structures de données en C"
                        value={title} onChange={e => setTitle(e.target.value)} />
                </div>
                <FileDropZone onFile={setFile} loading={loading} />
                {error && (
                    <div style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA', borderRadius: '8px', padding: '10px 14px', fontSize: '13px', marginTop: '14px' }}>
                        {error}
                    </div>
                )}
                <button onClick={handleUpload} disabled={loading || !file}
                    style={{ marginTop: '16px', background: loading || !file ? '#CBD5E1' : '#2563EB', color: '#fff', border: 'none', borderRadius: '10px', padding: '12px 28px', fontWeight: 700, fontSize: '14px', cursor: loading || !file ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontFamily: 'inherit' }}>
                    {loading ? (
                        <><span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.7s linear infinite', display: 'inline-block' }} />Analyse en cours…</>
                    ) : (
                        <><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="5 3 19 12 5 21 5 3"/></svg>Démarrer la session guidée</>
                    )}
                </button>
            </div>

            {pastSessions.length > 0 && (
                <div className="card" style={{ padding: '24px' }}>
                    <h3 style={{ margin: '0 0 14px', fontSize: '14px', fontWeight: 700, color: '#475569' }}>Sessions récentes</h3>
                    {pastSessions.slice(0, 5).map(s => (
                        <div key={s.id} onClick={() => onResume(s.id)}
                            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '11px 14px', borderRadius: '10px', cursor: 'pointer', border: '1px solid #E2E8F0', marginBottom: '8px', transition: 'background 0.12s' }}
                            onMouseEnter={e => e.currentTarget.style.background = '#F8FAFC'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                            <div>
                                <div style={{ fontWeight: 600, fontSize: '13px', color: '#0F172A' }}>📄 {s.tp_title || 'TP sans titre'}</div>
                                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>
                                    Tâche {(s.current_step || 0) + 1} / {(s.steps || []).length} · {new Date(s.created_at).toLocaleDateString('fr-FR')}
                                </div>
                            </div>
                            <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '9999px', background: s.status === 'completed' ? '#ECFDF5' : '#EFF6FF', color: s.status === 'completed' ? '#059669' : '#2563EB' }}>
                                {s.status === 'completed' ? '✓ Terminé' : '▶ Continuer'}
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// ─── Écran de guidage ─────────────────────────────────────────────────────────
function GuideScreen({ sessionId, onBack }) {
    const [session,  setSession]  = useState(null);
    const [messages, setMessages] = useState([]);
    const [input,    setInput]    = useState('');
    const [loading,  setLoading]  = useState(false);
    const [done,     setDone]     = useState(false);
    // Step statuses persisted in localStorage
    const [stepStatuses, setStepStatuses] = useState({});
    const bottomRef   = useRef(null);
    const textareaRef = useRef(null);

    const lsKey = `tp_guide_steps_${sessionId}`;

    const load = useCallback(async () => {
        const res = await getTPGuide(sessionId);
        if (res.data) {
            setSession(res.data.session);
            setMessages(res.data.messages || []);
        }
    }, [sessionId]);

    // Load session + restore step statuses from localStorage
    useEffect(() => {
        load();
        try {
            const saved = JSON.parse(localStorage.getItem(lsKey) || '{}');
            setStepStatuses(saved);
        } catch {
            setStepStatuses({});
        }
    }, [load, lsKey]);

    useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);

    const saveStatuses = (newStatuses) => {
        setStepStatuses(newStatuses);
        localStorage.setItem(lsKey, JSON.stringify(newStatuses));
    };

    const markStep = (idx, status) => {
        saveStatuses({ ...stepStatuses, [idx]: status });
    };

    // Auto-mark current step as in_progress when loaded
    useEffect(() => {
        if (!session) return;
        const idx = session.current_step || 0;
        if (!stepStatuses[idx] || stepStatuses[idx] === 'todo') {
            saveStatuses({ ...stepStatuses, [idx]: 'in_progress' });
        }
    }, [session?.current_step]);

    const sendMessage = async () => {
        if (!input.trim() || loading) return;
        const text = input.trim();
        setInput('');
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
        setMessages(p => [...p, { id: Date.now(), role: 'user', content: text, created_at: new Date().toISOString() }]);
        setLoading(true);
        const res = await sendTPGuideMessage(sessionId, text);
        if (res.data) {
            const reply = res.data.response;
            setMessages(p => [...p, { id: res.data.message_id, role: 'assistant', content: reply, created_at: new Date().toISOString() }]);
            // Auto-complete step if AI confirms correctness
            const lower = reply.toLowerCase();
            const idx = session?.current_step || 0;
            if (lower.includes('parfait') || lower.includes('excellent') || lower.includes('bravo') || lower.includes('correct')) {
                if (stepStatuses[idx] !== 'done') {
                    saveStatuses({ ...stepStatuses, [idx]: 'done' });
                }
            }
        }
        setLoading(false);
    };

    const addHintToMessages = (hintMsg) => {
        setMessages(p => [...p, hintMsg]);
    };

    const goNext = async () => {
        const idx = session?.current_step || 0;
        markStep(idx, 'done');
        const res = await nextTPStep(sessionId);
        if (res.data?.completed) { setDone(true); }
        else if (res.data) {
            await load();
            const nextIdx = res.data.current_step;
            if (nextIdx !== undefined) {
                setStepStatuses(prev => {
                    const updated = { ...prev, [nextIdx]: prev[nextIdx] || 'in_progress' };
                    localStorage.setItem(lsKey, JSON.stringify(updated));
                    return updated;
                });
            }
        }
    };

    if (!session) return <div style={{ textAlign: 'center', padding: '60px', color: '#94A3B8' }}>Chargement…</div>;

    const reqs       = session.steps || [];
    const idx        = session.current_step || 0;
    const currentReq = reqs[idx];

    // Progress based on statuses
    const doneCount    = Object.values(stepStatuses).filter(s => s === 'done').length;
    const progressPct  = reqs.length > 0 ? Math.round((doneCount / reqs.length) * 100) : 0;

    if (done) return (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <div style={{ fontSize: '52px', marginBottom: '16px' }}>🎉</div>
            <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0F172A', marginBottom: '8px' }}>TP terminé !</h2>
            <p style={{ color: '#475569', fontSize: '14px', marginBottom: '24px' }}>
                Toutes les tâches de <strong>{session.tp_title}</strong> sont accomplies.
            </p>
            <button onClick={onBack} style={{ background: '#2563EB', color: '#fff', border: 'none', borderRadius: '10px', padding: '12px 28px', fontWeight: 700, fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit' }}>
                Nouveau TP
            </button>
        </div>
    );

    return (
        <div style={{ display: 'flex', height: 'calc(100vh - 80px)', gap: '18px' }}>

            {/* ── Colonne gauche : tâches ─────────────────────────────────── */}
            <div style={{ width: '280px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <button onClick={onBack} style={{ background: 'none', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '6px 12px', cursor: 'pointer', fontSize: '13px', color: '#475569', display: 'flex', alignItems: 'center', gap: '5px', fontFamily: 'inherit', alignSelf: 'flex-start' }}>
                    ← Retour
                </button>

                {/* Info TP */}
                <div className="card" style={{ padding: '14px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#2563EB', marginBottom: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        📄 {session.tp_title}
                    </div>
                    <div style={{ height: '5px', background: '#E2E8F0', borderRadius: '3px', marginTop: '8px' }}>
                        <div style={{ height: '5px', width: `${progressPct}%`, background: '#10B981', borderRadius: '3px', transition: 'width 0.4s' }} />
                    </div>
                    <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '3px' }}>{doneCount} / {reqs.length} terminées · {progressPct}%</div>
                </div>

                {/* Liste des tâches avec statuts */}
                <div className="card" style={{ padding: '10px', flex: 1, overflowY: 'auto' }}>
                    {reqs.map((req, i) => {
                        const status = stepStatuses[i] || 'todo';
                        const isCur  = i === idx;
                        const isDone = status === 'done';
                        const isWip  = status === 'in_progress';
                        return (
                            <div key={i} style={{
                                padding: '9px 11px', borderRadius: '8px', marginBottom: '5px',
                                background: isCur ? '#EFF6FF' : isDone ? '#F0FDF4' : 'transparent',
                                border: `1px solid ${isCur ? '#BFDBFE' : isDone ? '#BBF7D0' : '#F1F5F9'}`,
                            }}>
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                                    <div style={{ width: '20px', height: '20px', borderRadius: '50%', flexShrink: 0, marginTop: '1px', background: isDone ? '#10B981' : isCur ? '#2563EB' : '#E2E8F0', color: isDone || isCur ? '#fff' : '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700 }}>
                                        {isDone ? '✓' : i + 1}
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: '12px', fontWeight: isCur ? 700 : 500, color: isCur ? '#1D4ED8' : isDone ? '#059669' : '#475569', lineHeight: 1.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {req.title || `Tâche ${i + 1}`}
                                        </div>
                                        <div style={{ marginTop: '3px', display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                            {req.difficulty && <DiffBadge d={req.difficulty} />}
                                            <StatusBadge s={status} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Marquage manuel */}
                <div style={{ display: 'flex', gap: '6px' }}>
                    <button onClick={() => markStep(idx, 'in_progress')}
                        style={{ flex: 1, background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE', borderRadius: '8px', padding: '7px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                        En cours
                    </button>
                    <button onClick={() => markStep(idx, 'done')}
                        style={{ flex: 1, background: '#ECFDF5', color: '#059669', border: '1px solid #BBF7D0', borderRadius: '8px', padding: '7px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                        Terminé ✓
                    </button>
                </div>

                <button onClick={goNext} style={{ background: '#10B981', color: '#fff', border: 'none', borderRadius: '10px', padding: '11px', fontWeight: 700, fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit' }}>
                    {idx + 1 >= reqs.length ? '🎉 Terminer le TP' : '✓ Tâche suivante →'}
                </button>
            </div>

            {/* ── Zone de chat + IDE ───────────────────────────────────────── */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#fff', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(15,23,42,0.06)', overflow: 'hidden' }}>

                {/* Header tâche courante */}
                <div style={{ padding: '14px 18px', borderBottom: '1px solid #E2E8F0', background: '#F8FAFC' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4px' }}>
                        <div style={{ fontSize: '11px', fontWeight: 700, color: '#2563EB', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                            Tâche {idx + 1} / {reqs.length}
                        </div>
                        <div style={{ display: 'flex', gap: '5px' }}>
                            {currentReq?.difficulty && <DiffBadge d={currentReq.difficulty} />}
                            {currentReq?.language && currentReq.language !== 'null' && (
                                <span style={{ background: '#F3F4F6', color: '#6B7280', fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '9999px' }}>{currentReq.language}</span>
                            )}
                        </div>
                    </div>
                    <div style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A', marginBottom: '6px' }}>
                        {currentReq?.title || 'Tâche en cours'}
                    </div>
                    {currentReq?.what_to_do && (
                        <div style={{ fontSize: '13px', color: '#374151', marginBottom: '8px', lineHeight: 1.5, fontStyle: 'italic' }}>
                            {currentReq.what_to_do}
                        </div>
                    )}
                    {currentReq?.what_to_understand?.length > 0 && (
                        <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '8px', padding: '8px 12px' }}>
                            <div style={{ fontSize: '11px', fontWeight: 700, color: '#1D4ED8', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                🧠 Notions clés
                            </div>
                            {currentReq.what_to_understand.map((c, i) => (
                                <div key={i} style={{ fontSize: '12px', color: '#1E40AF', display: 'flex', gap: '5px', marginBottom: '2px' }}>
                                    <span>→</span><span>{c}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Messages + IDE scrollable */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '16px 18px', background: '#FAFBFC' }}>
                    {messages.length === 0 && (
                        <div style={{ textAlign: 'center', color: '#94A3B8', padding: '30px 20px', fontSize: '13px' }}>
                            Lis la tâche et explique ce que tu comprends pour commencer.
                        </div>
                    )}
                    {messages.map(m => <Bubble key={m.id} msg={m} />)}
                    {loading && (
                        <div style={{ alignSelf: 'flex-start', display: 'flex', gap: '5px', padding: '10px 14px', background: '#F1F5F9', borderRadius: '4px 16px 16px 16px', border: '1px solid #E2E8F0' }}>
                            {[0,1,2].map(i => (
                                <span key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: '#94A3B8', display: 'inline-block', animation: `pulse 1.1s ease-in-out ${i * 0.18}s infinite` }} />
                            ))}
                        </div>
                    )}

                    {/* Embedded IDE — shown if step requires code */}
                    {currentReq?.requires_code && (
                        <div style={{ marginTop: '12px' }}>
                            <div style={{ fontSize: '11px', fontWeight: 700, color: '#6B7280', marginBottom: '4px', textTransform: 'uppercase' }}>💻 Éditeur intégré</div>
                            <CodeIDE
                                key={`ide-step-${idx}`}
                                stepIdx={idx}
                                sessionId={sessionId}
                                language={currentReq.language || 'python'}
                                req={currentReq}
                            />
                        </div>
                    )}

                    <div ref={bottomRef} />
                </div>

                {/* Hints progressifs */}
                <HintBar
                    sessionId={sessionId}
                    stepIdx={idx}
                    stepHints={currentReq?.hints}
                    onHintAdded={addHintToMessages}
                />

                {/* Saisie */}
                <div style={{ padding: '10px 14px', borderTop: '1px solid #E2E8F0', background: '#fff' }}>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', background: '#F8FAFC', borderRadius: '12px', border: '1.5px solid #E2E8F0', padding: '8px 12px' }}>
                        <textarea ref={textareaRef}
                            style={{ flex: 1, border: 'none', outline: 'none', resize: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: '14px', color: '#0F172A', lineHeight: 1.55, maxHeight: '120px', overflowY: 'auto' }}
                            rows={1}
                            placeholder="Explique ton raisonnement, pose ta question…"
                            value={input}
                            onChange={e => {
                                setInput(e.target.value);
                                const el = textareaRef.current;
                                if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 120) + 'px'; }
                            }}
                            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                        />
                        <button onClick={sendMessage} disabled={!input.trim() || loading}
                            style={{ width: 34, height: 34, borderRadius: '8px', flexShrink: 0, background: !input.trim() || loading ? '#E2E8F0' : '#2563EB', color: !input.trim() || loading ? '#94A3B8' : '#fff', border: 'none', cursor: !input.trim() || loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}>
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                                <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                            </svg>
                        </button>
                    </div>
                    <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '4px', paddingLeft: '4px' }}>Entrée pour envoyer · Shift+Entrée pour un saut de ligne</div>
                </div>
            </div>
        </div>
    );
}

// ─── Composant principal ──────────────────────────────────────────────────────
export default function TPGuide() {
    const [activeSession, setActiveSession] = useState(null);
    const [pastSessions,  setPastSessions]  = useState([]);

    useEffect(() => {
        getTPGuideSessions().then(res => { if (res.data) setPastSessions(res.data); });
    }, []);

    const handleStart  = (session) => { setActiveSession(session.id); setPastSessions(p => [session, ...p.filter(s => s.id !== session.id)]); };
    const handleResume = (id)      => setActiveSession(id);
    const handleBack   = ()        => { setActiveSession(null); getTPGuideSessions().then(res => { if (res.data) setPastSessions(res.data); }); };

    return activeSession
        ? <GuideScreen sessionId={activeSession} onBack={handleBack} />
        : <StartScreen onStart={handleStart} pastSessions={pastSessions} onResume={handleResume} />;
}

const lbl = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' };
const inp = { width: '100%', padding: '10px 14px', boxSizing: 'border-box', border: '1.5px solid #E2E8F0', borderRadius: '10px', fontSize: '14px', fontFamily: 'inherit', color: '#0F172A', outline: 'none', background: '#fff' };
