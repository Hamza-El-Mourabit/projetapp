import React, { useState, useEffect, useRef } from 'react';
import { getTimelineStudents, getStudentTimeline } from '../services/api';
import { COLORS, FONTS, SHADOWS, RADII } from '../styles/tokens';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceDot } from 'recharts';

// ─── Carte métrique ────────────────────────────────────────────────────────────
function MetricCard({ label, value, sub, color = COLORS.bluePrimary }) {
    return (
        <div style={{ backgroundColor: COLORS.white, border: `1px solid ${COLORS.bluePale}`, borderRadius: RADII.card, padding: '18px 20px', boxShadow: SHADOWS.card }}>
            <div style={{ fontSize: '12px', color: COLORS.textGray, fontWeight: 700, marginBottom: '6px' }}>{label}</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color }}>{value}</div>
            {sub && <div style={{ fontSize: '11px', color: COLORS.textMuted, marginTop: '2px' }}>{sub}</div>}
        </div>
    );
}

// ─── Formatage du temps en mm:ss ──────────────────────────────────────────────
function fmtTime(secs) {
    if (!secs) return '0m00s';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m${String(s).padStart(2, '0')}s`;
}

// ─── Dot personnalisé pour les événements paste ───────────────────────────────
function PasteDot(props) {
    const { cx, cy, payload } = props;
    if (!payload?.is_paste) return null;
    return (
        <circle cx={cx} cy={cy} r={7} fill="#EF4444" stroke="#fff" strokeWidth={2} style={{ filter: 'drop-shadow(0 0 4px rgba(239,68,68,0.6))' }} />
    );
}

// ─── Tableau complet des snapshots ────────────────────────────────────────────
function SnapshotTable({ snapshots }) {
    const [expanded, setExpanded] = useState(null); // index du snap ouvert
    const [filterExec, setFilterExec] = useState(false); // filtre : exécutions seulement

    const list = filterExec ? snapshots.filter(s => s.execution_output != null) : snapshots;

    return (
        <div style={{ backgroundColor: COLORS.white, border: `1px solid ${COLORS.bluePale}`, borderRadius: RADII.card, padding: '20px', boxShadow: SHADOWS.card }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                <h3 style={{ margin: 0, fontSize: '15px', color: COLORS.blueDeep }}>
                    Tous les snapshots ({list.length})
                </h3>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: COLORS.textGray, cursor: 'pointer' }}>
                    <input type="checkbox" checked={filterExec} onChange={e => setFilterExec(e.target.checked)} />
                    Afficher uniquement les exécutions
                </label>
            </div>

            <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                        <tr style={{ background: '#F8FAFC' }}>
                            {['#', 'Horodatage', 'Lignes', 'Δ Chars', 'Collage', 'Exécution', 'Sortie', ''].map((h, i) => (
                                <th key={i} style={{ textAlign: 'left', padding: '9px 12px', borderBottom: `2px solid ${COLORS.bluePale}`, fontWeight: 700, color: COLORS.textGray, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>
                                    {h}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {list.map((s, i) => {
                            const hasExec = s.execution_output != null;
                            const isOpen  = expanded === i;
                            const lines   = s.code_snapshot ? s.code_snapshot.split('\n').length : 0;
                            return (
                                <React.Fragment key={s.id}>
                                    <tr style={{ borderBottom: `1px solid ${COLORS.bluePale}`, background: isOpen ? '#F0F9FF' : s.is_paste ? '#FFF5F5' : 'transparent', cursor: 'pointer' }}
                                        onClick={() => setExpanded(isOpen ? null : i)}>
                                        <td style={{ padding: '9px 12px', color: COLORS.textMuted }}>{i + 1}</td>
                                        <td style={{ padding: '9px 12px', whiteSpace: 'nowrap', color: COLORS.textGray }}>
                                            {new Date(s.timestamp).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                        </td>
                                        <td style={{ padding: '9px 12px', color: COLORS.textGray }}>{lines}</td>
                                        <td style={{ padding: '9px 12px', color: s.char_delta > 0 ? '#059669' : s.char_delta < 0 ? '#DC2626' : COLORS.textMuted, fontWeight: 600 }}>
                                            {s.char_delta > 0 ? '+' : ''}{s.char_delta}
                                        </td>
                                        <td style={{ padding: '9px 12px' }}>
                                            {s.is_paste
                                                ? <span style={{ background: '#FEF2F2', color: '#DC2626', padding: '2px 8px', borderRadius: '9999px', fontSize: '11px', fontWeight: 700 }}>⚠️ Collé</span>
                                                : <span style={{ color: COLORS.textMuted, fontSize: '11px' }}>—</span>
                                            }
                                        </td>
                                        <td style={{ padding: '9px 12px' }}>
                                            {hasExec
                                                ? <span style={{ background: s.execution_success ? '#ECFDF5' : '#FEF2F2', color: s.execution_success ? '#059669' : '#DC2626', padding: '2px 8px', borderRadius: '9999px', fontSize: '11px', fontWeight: 700 }}>
                                                    {s.execution_success ? '✓ Succès' : '✗ Erreur'}
                                                  </span>
                                                : <span style={{ color: COLORS.textMuted, fontSize: '11px' }}>—</span>
                                            }
                                        </td>
                                        <td style={{ padding: '9px 12px', maxWidth: '200px' }}>
                                            {hasExec
                                                ? <span style={{ fontSize: '12px', color: COLORS.textGray, fontFamily: FONTS.code, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
                                                    {s.execution_output?.split('\n')[0]?.slice(0, 60)}
                                                  </span>
                                                : <span style={{ color: COLORS.textMuted, fontSize: '11px' }}>—</span>
                                            }
                                        </td>
                                        <td style={{ padding: '9px 12px', color: COLORS.bluePrimary, fontSize: '12px', fontWeight: 700 }}>
                                            {isOpen ? '▲ Fermer' : '▼ Voir'}
                                        </td>
                                    </tr>

                                    {/* Ligne dépliée : code + sortie */}
                                    {isOpen && (
                                        <tr style={{ background: '#F0F9FF' }}>
                                            <td colSpan={8} style={{ padding: '0 12px 14px' }}>
                                                <div style={{ display: 'grid', gridTemplateColumns: hasExec ? '1fr 1fr' : '1fr', gap: '12px', marginTop: '10px' }}>
                                                    <div>
                                                        <div style={{ fontSize: '11px', fontWeight: 700, color: COLORS.textGray, marginBottom: '6px', textTransform: 'uppercase' }}>
                                                            Code ({s.total_chars} chars)
                                                        </div>
                                                        <pre style={{ ...codePreStyle, maxHeight: '220px' }}>{s.code_snapshot}</pre>
                                                    </div>
                                                    {hasExec && (
                                                        <div>
                                                            <div style={{ fontSize: '11px', fontWeight: 700, color: s.execution_success ? '#059669' : '#DC2626', marginBottom: '6px', textTransform: 'uppercase' }}>
                                                                Sortie d'exécution {s.execution_success ? '✓' : '✗'}
                                                            </div>
                                                            <pre style={{ ...codePreStyle, maxHeight: '220px', borderLeft: `3px solid ${s.execution_success ? '#10B981' : '#EF4444'}`, color: s.execution_success ? '#4ADE80' : '#F87171' }}>
                                                                {s.execution_output}
                                                            </pre>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default function AdminTimeline() {
    const [students,      setStudents]      = useState([]);
    // selectedStudentId : string (valeur du <select>) — toujours string pour éviter bug React
    const [selectedStudentId, setSelectedStudentId] = useState('');
    const [exerciseId,    setExerciseId]    = useState('');
    const [snapshots,     setSnapshots]     = useState(null);
    const [metrics,       setMetrics]       = useState(null);
    const [loading,       setLoading]       = useState(false);
    const [isReplaying,   setIsReplaying]   = useState(false);
    const [replayIndex,   setReplayIndex]   = useState(0);
    const replayRef = useRef(null);

    // Entrée complète de l'étudiant sélectionné (objet avec student + exercises)
    const selectedEntry = students.find(s => String(s.student.id) === selectedStudentId) || null;

    useEffect(() => {
        getTimelineStudents().then(res => {
            if (res.data) setStudents(res.data);
        });
        return () => clearInterval(replayRef.current);
    }, []);

    const loadTimeline = async (studentId, eid) => {
        setLoading(true);
        setSnapshots(null);
        setMetrics(null);
        setIsReplaying(false);
        setReplayIndex(0);
        // eid null ou '' → tous les exercices → pas de paramètre exercise_id
        const params = eid ? { exercise_id: parseInt(eid) } : {};
        const res = await getStudentTimeline(studentId, params);
        if (res.data) {
            setSnapshots(res.data.snapshots);
            setMetrics(res.data.metrics);
        }
        setLoading(false);
    };

    const handleStudentChange = (e) => {
        const sid = e.target.value;           // toujours une string depuis le DOM
        setSelectedStudentId(sid);
        setExerciseId('');
        setSnapshots(null);
        setMetrics(null);
        if (sid) {
            // Charger immédiatement tous les exercices de cet étudiant
            loadTimeline(parseInt(sid), null);
        }
    };

    const handleExerciseChange = (e) => {
        const val = e.target.value;
        setExerciseId(val);
        if (selectedStudentId) {
            loadTimeline(parseInt(selectedStudentId), val || null);
        }
    };

    // Données pour le graphe : axe X = minutes depuis le début, axe Y = total_chars
    const chartData = snapshots?.length ? (() => {
        const startMs = new Date(snapshots[0].timestamp).getTime();
        return snapshots.map((s, i) => ({
            minutes:  parseFloat(((new Date(s.timestamp).getTime() - startMs) / 60000).toFixed(2)),
            chars:    s.total_chars,
            lines:    s.code_snapshot.split('\n').length,
            is_paste: s.is_paste,
            index:    i,
        }));
    })() : [];

    // Replay : avance d'un snapshot toutes les 300ms
    const toggleReplay = () => {
        if (isReplaying) {
            clearInterval(replayRef.current);
            setIsReplaying(false);
            return;
        }
        setReplayIndex(0);
        let i = 0;
        replayRef.current = setInterval(() => {
            i++;
            if (!snapshots || i >= snapshots.length) {
                clearInterval(replayRef.current);
                setIsReplaying(false);
                return;
            }
            setReplayIndex(i);
        }, 300);
        setIsReplaying(true);
    };

    const currentSnap = snapshots && replayIndex < snapshots.length ? snapshots[replayIndex] : null;

    const pasteRatioColor = metrics
        ? (metrics.paste_ratio > 60 ? COLORS.error : metrics.paste_ratio > 30 ? COLORS.warning : COLORS.success)
        : COLORS.textGray;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', fontFamily: FONTS.main }}>
            {/* En-tête */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h2 style={{ color: COLORS.blueDeep, margin: '0 0 4px 0' }}>Timeline de Rédaction de Code</h2>
                    <p style={{ margin: 0, fontSize: '13px', color: COLORS.textGray }}>Vue admin — analyse des habitudes de rédaction et détection du copier-coller</p>
                </div>
                <span style={{ fontSize: '11px', padding: '4px 10px', borderRadius: RADII.full, background: '#fee2e2', color: '#b91c1c', fontWeight: 700 }}>
                    🔒 Admin uniquement
                </span>
            </div>

            {/* Sélecteurs étudiant / exercice */}
            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: COLORS.textGray, marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Étudiant
                    </label>
                    {/* value est toujours une string — évite le bug React de comparaison number/string */}
                    <select style={selectStyle} value={selectedStudentId} onChange={handleStudentChange}>
                        <option value="">— Sélectionner un étudiant —</option>
                        {students.map(s => (
                            <option key={s.student.id} value={String(s.student.id)}>
                                {s.student.name} — {s.total_snaps} snaps · {s.paste_ratio}% collé
                            </option>
                        ))}
                    </select>
                </div>

                {selectedEntry && (
                    <div>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: COLORS.textGray, marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            Filtrer par exercice
                        </label>
                        <select style={selectStyle} value={exerciseId} onChange={handleExerciseChange}>
                            <option value="">Tous les exercices</option>
                            {(selectedEntry.exercises || []).map(ex => (
                                <option key={ex.id} value={String(ex.id)}>
                                    {ex.topic} — {ex.language} ({ex.level})
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {loading && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: COLORS.textMuted, marginTop: '18px' }}>
                        <span style={{ width: 14, height: 14, border: '2px solid #BFDBFE', borderTopColor: COLORS.bluePrimary, borderRadius: '50%', animation: 'spin 0.8s linear infinite', display: 'inline-block' }} />
                        Chargement de la timeline…
                    </div>
                )}
            </div>

            {/* Résumé étudiant sélectionné */}
            {selectedEntry && !loading && snapshots !== null && (
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                    <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '10px', padding: '10px 16px', fontSize: '13px' }}>
                        <span style={{ fontWeight: 700, color: '#1D4ED8' }}>👤 {selectedEntry.student.name}</span>
                        <span style={{ color: '#64748B', marginLeft: '10px' }}>{selectedEntry.student.email}</span>
                    </div>
                    <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '10px', padding: '10px 16px', fontSize: '13px' }}>
                        <span style={{ fontWeight: 700, color: '#059669' }}>{selectedEntry.total_snaps} snapshots</span>
                        <span style={{ color: '#64748B', marginLeft: '8px' }}>·</span>
                        <span style={{ fontWeight: 700, color: selectedEntry.paste_ratio > 50 ? '#DC2626' : '#D97706', marginLeft: '8px' }}>
                            {selectedEntry.paste_ratio}% collé
                        </span>
                    </div>
                </div>
            )}

            {/* Métriques */}
            {metrics && snapshots?.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
                    <MetricCard label="Temps total"   value={fmtTime(metrics.total_seconds)} />
                    <MetricCard label="Code manuel"   value={`${metrics.manual_ratio}%`}  color={COLORS.success} sub={`${metrics.paste_events} collages détectés`} />
                    <MetricCard label="Code collé"    value={`${metrics.paste_ratio}%`}   color={pasteRatioColor} />
                    <MetricCard label="Vitesse frappe" value={`${metrics.typing_speed}`}  sub="caractères / minute" />
                </div>
            )}

            {/* Graphe principal */}
            {snapshots && snapshots.length > 0 && (
                <div style={{ backgroundColor: COLORS.white, border: `1px solid ${COLORS.bluePale}`, borderRadius: RADII.card, padding: '24px', boxShadow: SHADOWS.card }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                        <h3 style={{ margin: 0, fontSize: '15px', color: COLORS.blueDeep }}>Évolution du code dans le temps</h3>
                        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: COLORS.textGray }}>
                                <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#EF4444', display: 'inline-block' }} />
                                Copier-coller détecté
                            </span>
                            <button
                                style={{ ...btnStyle, background: isReplaying ? COLORS.warning : COLORS.bluePrimary }}
                                onClick={toggleReplay}
                                disabled={!snapshots?.length}
                            >
                                {isReplaying ? '⏸ Pause replay' : '▶ Replay'}
                            </button>
                        </div>
                    </div>

                    <div style={{ height: '280px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 20 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke={COLORS.bluePale} />
                                <XAxis
                                    dataKey="minutes"
                                    label={{ value: 'Temps (min)', position: 'insideBottomRight', offset: -10, fontSize: 11 }}
                                    stroke={COLORS.textGray} fontSize={11}
                                />
                                <YAxis
                                    dataKey="chars"
                                    label={{ value: 'Caractères', angle: -90, position: 'insideLeft', fontSize: 11 }}
                                    stroke={COLORS.textGray} fontSize={11}
                                />
                                <Tooltip
                                    formatter={(val, name) => [val, name === 'chars' ? 'Caractères' : name]}
                                    labelFormatter={l => `T+${l} min`}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="chars"
                                    stroke={COLORS.bluePrimary}
                                    strokeWidth={2}
                                    dot={<PasteDot />}
                                    activeDot={{ r: 5, fill: COLORS.bluePrimary }}
                                />
                                {/* Curseur de replay */}
                                {(isReplaying || replayIndex > 0) && chartData[replayIndex] && (
                                    <ReferenceDot
                                        x={chartData[replayIndex].minutes}
                                        y={chartData[replayIndex].chars}
                                        r={9}
                                        fill="#0EA5E9"
                                        stroke="#fff"
                                        strokeWidth={2}
                                    />
                                )}
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {/* Aperçu du code pendant le replay */}
            {currentSnap && (isReplaying || replayIndex > 0) && (
                <div style={{ backgroundColor: COLORS.white, border: `1px solid ${COLORS.bluePale}`, borderRadius: RADII.card, padding: '20px', boxShadow: SHADOWS.card }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                        <h4 style={{ margin: 0, fontSize: '14px', color: COLORS.blueDeep, display: 'flex', alignItems: 'center', gap: '10px' }}>
                            Snapshot {replayIndex + 1} / {snapshots.length}
                            {currentSnap.is_paste && (
                                <span style={{ color: '#EF4444', fontSize: '12px', background: '#FEF2F2', padding: '2px 10px', borderRadius: RADII.full, border: '1px solid #FECACA' }}>
                                    ⚠️ Copier-coller détecté
                                </span>
                            )}
                        </h4>
                        <span style={{ fontSize: '12px', color: COLORS.textMuted }}>
                            {new Date(currentSnap.timestamp).toLocaleString('fr-FR')}
                            {' · '}
                            {currentSnap.total_chars} car. · {currentSnap.code_snapshot.split('\n').length} lignes
                        </span>
                    </div>
                    <pre style={codePreStyle}>{currentSnap.code_snapshot}</pre>
                </div>
            )}

            {/* ── Tableau complet des snapshots ──────────────────────────── */}
            {snapshots && snapshots.length > 0 && (
                <SnapshotTable snapshots={snapshots} />
            )}

            {/* Périodes d'inactivité */}
            {metrics?.inactivity_gaps?.length > 0 && (
                <div style={{ backgroundColor: COLORS.white, border: `1px solid ${COLORS.bluePale}`, borderRadius: RADII.card, padding: '20px', boxShadow: SHADOWS.card }}>
                    <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: COLORS.blueDeep }}>
                        Périodes d'inactivité (&gt; 2 min)
                    </h4>
                    {metrics.inactivity_gaps.map((g, i) => (
                        <div key={i} style={{ display: 'flex', gap: '12px', alignItems: 'center', padding: '8px 12px', borderRadius: RADII.sm, background: '#FFFBEB', border: '1px solid #FDE68A', marginBottom: '6px', fontSize: '13px' }}>
                            <span style={{ fontSize: '16px' }}>⏸</span>
                            <span>
                                <strong>{fmtTime(g.duration_secs)}</strong> sans modification — à partir de{' '}
                                {new Date(g.start).toLocaleTimeString('fr-FR')}
                            </span>
                        </div>
                    ))}
                </div>
            )}

            {/* État vide */}
            {!loading && snapshots && snapshots.length === 0 && (
                <div style={{ textAlign: 'center', padding: '50px', color: COLORS.textMuted }}>
                    <div style={{ fontSize: '32px', marginBottom: '10px' }}>📋</div>
                    <p>Aucun snapshot disponible pour cette sélection.</p>
                </div>
            )}

            {!selectedEntry && !loading && students.length === 0 && (
                <div style={{ textAlign: 'center', padding: '50px 20px', background: '#F8FAFC', borderRadius: '14px', border: '1px dashed #CBD5E1' }}>
                    <div style={{ fontSize: '36px', marginBottom: '12px' }}>📋</div>
                    <p style={{ fontSize: '14px', fontWeight: 600, color: '#475569', margin: '0 0 6px' }}>
                        Aucun snapshot disponible pour l'instant
                    </p>
                    <p style={{ fontSize: '13px', color: '#94A3B8', margin: 0 }}>
                        Les snapshots se collectent automatiquement toutes les 10 secondes quand un étudiant tape du code dans l'éditeur.
                    </p>
                </div>
            )}

            {!selectedEntry && !loading && students.length > 0 && (
                <div style={{ textAlign: 'center', padding: '40px 20px', color: COLORS.textMuted }}>
                    <div style={{ fontSize: '36px', marginBottom: '10px' }}>👆</div>
                    <p style={{ fontSize: '14px' }}>Sélectionne un étudiant ci-dessus pour voir sa timeline.</p>
                </div>
            )}
        </div>
    );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const selectStyle = {
    padding: '10px 14px',
    borderRadius: RADII.input,
    border: `1.5px solid ${COLORS.bluePale}`,
    outline: 'none',
    fontFamily: FONTS.main,
    fontSize: '13px',
    color: COLORS.textDark,
    background: COLORS.white,
    cursor: 'pointer',
    minWidth: '220px',
};

const btnStyle = {
    padding: '8px 18px',
    borderRadius: RADII.button,
    border: 'none',
    color: COLORS.white,
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: '13px',
    fontFamily: FONTS.main,
    transition: 'opacity 0.15s',
};

const codePreStyle = {
    background: '#0A1628',
    color: '#CBD5E1',
    fontFamily: FONTS.code,
    fontSize: '12.5px',
    lineHeight: 1.65,
    padding: '16px 18px',
    borderRadius: RADII.md,
    maxHeight: '320px',
    overflowY: 'auto',
    margin: 0,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
};
