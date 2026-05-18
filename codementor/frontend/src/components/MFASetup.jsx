import React, { useState, useRef } from 'react';
import { mfaSetup, mfaEnable, mfaDisable } from '../services/api';

/* ── 6-box OTP Input ─────────────────────────────────────────────────────── */
function OTPBox({ value, onChange, disabled }) {
    const refs = useRef([]);
    const digits = Array(6).fill('').map((_, i) => value[i] || '');
    const complete = value.length === 6;

    const focus = (i) => refs.current[i]?.focus();

    const handleChange = (i, e) => {
        const char = e.target.value.replace(/\D/g, '').slice(-1);
        const arr = [...digits];
        arr[i] = char;
        onChange(arr.join(''));
        if (char && i < 5) focus(i + 1);
    };

    const handleKeyDown = (i, e) => {
        if (e.key === 'Backspace') {
            const arr = [...digits];
            if (arr[i]) { arr[i] = ''; onChange(arr.join('')); }
            else if (i > 0) { arr[i - 1] = ''; onChange(arr.join('')); focus(i - 1); }
        }
        if (e.key === 'ArrowLeft'  && i > 0) focus(i - 1);
        if (e.key === 'ArrowRight' && i < 5) focus(i + 1);
    };

    const handlePaste = (e) => {
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        onChange(pasted.padEnd(6, '').slice(0, 6).trimEnd ? pasted : pasted);
        if (pasted.length > 0) focus(Math.min(pasted.length, 5));
        e.preventDefault();
    };

    return (
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', margin: '10px 0' }}>
            {digits.map((d, i) => {
                const filled = !!d;
                return (
                    <input
                        key={i}
                        ref={el => refs.current[i] = el}
                        type="text" inputMode="numeric" maxLength={1}
                        value={d}
                        disabled={disabled}
                        autoFocus={i === 0}
                        onChange={e => handleChange(i, e)}
                        onKeyDown={e => handleKeyDown(i, e)}
                        onPaste={handlePaste}
                        style={{
                            width: '52px', height: '62px',
                            textAlign: 'center', fontSize: '26px', fontWeight: 800,
                            fontFamily: "'JetBrains Mono', monospace",
                            borderRadius: '14px', outline: 'none', border: 'none',
                            color: complete ? '#34D399' : filled ? '#F1F5F9' : '#334155',
                            background: complete
                                ? 'rgba(52,211,153,0.1)'
                                : filled
                                    ? 'rgba(59,130,246,0.12)'
                                    : 'rgba(255,255,255,0.04)',
                            boxShadow: complete
                                ? `0 0 0 1.5px rgba(52,211,153,0.5), 0 0 16px rgba(52,211,153,0.2)`
                                : filled
                                    ? `0 0 0 1.5px rgba(59,130,246,0.55), 0 0 12px rgba(59,130,246,0.12)`
                                    : `0 0 0 1px rgba(255,255,255,0.09)`,
                            transition: 'all 0.18s cubic-bezier(0.34,1.56,0.64,1)',
                            transform: filled ? 'scale(1.04)' : 'scale(1)',
                            cursor: 'text',
                            animation: complete ? `pulse 1.5s ease infinite ${i * 80}ms` : 'none',
                        }}
                    />
                );
            })}
        </div>
    );
}

/* ── Shield icon with orbit ring ─────────────────────────────────────────── */
function ShieldIcon({ enabled }) {
    return (
        <div style={{ position: 'relative', width: '80px', height: '80px', margin: '0 auto 24px', flexShrink: 0 }}>
            {/* Orbit ring */}
            <div style={{
                position: 'absolute', inset: '-8px', borderRadius: '50%',
                border: '2px solid transparent',
                background: 'linear-gradient(#0A1628,#0A1628) padding-box, linear-gradient(135deg,#3B82F6,#8B5CF6,#06B6D4,#3B82F6) border-box',
                animation: 'spin 4s linear infinite',
            }} />
            {/* Outer glow */}
            <div style={{
                position: 'absolute', inset: '-2px', borderRadius: '50%',
                background: enabled
                    ? 'radial-gradient(circle, rgba(52,211,153,0.25) 0%, transparent 70%)'
                    : 'radial-gradient(circle, rgba(37,99,235,0.25) 0%, transparent 70%)',
            }} />
            {/* Icon box */}
            <div style={{
                width: '80px', height: '80px', borderRadius: '22px',
                background: enabled
                    ? 'linear-gradient(135deg, #059669, #10B981)'
                    : 'linear-gradient(135deg, #2563EB, #8B5CF6)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: enabled
                    ? '0 8px 24px rgba(16,185,129,0.4)'
                    : '0 8px 24px rgba(37,99,235,0.4)',
                position: 'relative',
            }}>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                    {enabled
                        ? <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></>
                        : <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></>
                    }
                </svg>
            </div>
        </div>
    );
}

/* ── Step dots ──────────────────────────────────────────────────────────── */
function StepDots({ current }) {
    const steps = ['intro', 'scan', 'done'];
    const labels = ['Configurer', 'Scanner', 'Activer'];
    const ci = steps.indexOf(current === 'disable' ? 'done' : current);
    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0', marginBottom: '28px' }}>
            {steps.map((s, i) => (
                <React.Fragment key={s}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                        <div style={{
                            width: '28px', height: '28px', borderRadius: '50%',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '11px', fontWeight: 800,
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            background: i < ci
                                ? 'rgba(52,211,153,0.15)'
                                : i === ci
                                    ? 'linear-gradient(135deg,#2563EB,#8B5CF6)'
                                    : 'rgba(255,255,255,0.05)',
                            color: i < ci ? '#34D399' : i === ci ? '#fff' : '#334155',
                            boxShadow: i === ci ? '0 4px 12px rgba(37,99,235,0.4)' : 'none',
                            transition: 'all 0.3s',
                        }}>
                            {i < ci
                                ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                                : i + 1
                            }
                        </div>
                        <span style={{ fontSize: '10px', fontWeight: 600, color: i === ci ? '#60A5FA' : '#334155', fontFamily: "'Plus Jakarta Sans', sans-serif", whiteSpace: 'nowrap' }}>
                            {labels[i]}
                        </span>
                    </div>
                    {i < steps.length - 1 && (
                        <div style={{
                            width: '48px', height: '1px', margin: '0 4px', marginBottom: '18px',
                            background: i < ci
                                ? 'linear-gradient(90deg,rgba(52,211,153,0.6),rgba(52,211,153,0.3))'
                                : 'rgba(255,255,255,0.08)',
                        }} />
                    )}
                </React.Fragment>
            ))}
        </div>
    );
}

/* ── Main component ───────────────────────────────────────────────────────── */
export default function MFASetup({ user, onUpdate, onClose }) {
    const [step,     setStep]     = useState(user?.mfa_enabled ? 'disable' : 'intro');
    const [qrCode,   setQrCode]   = useState('');
    const [secret,   setSecret]   = useState('');
    const [totpCode, setTotpCode] = useState('');
    const [loading,  setLoading]  = useState(false);
    const [message,  setMessage]  = useState({ text: '', type: '' });

    const msg = (text, type = 'error') => setMessage({ text, type });

    const handleSetup = async () => {
        setLoading(true);
        setMessage({ text: '', type: '' });
        const res = await mfaSetup();
        if (res.error) { msg(res.error); setLoading(false); return; }
        setQrCode(res.data.qr_code);
        setSecret(res.data.secret);
        setStep('scan');
        setLoading(false);
    };

    const handleEnable = async (e) => {
        e.preventDefault();
        if (totpCode.length < 6) { msg('Entrez le code à 6 chiffres.'); return; }
        setLoading(true);
        setMessage({ text: '', type: '' });
        const res = await mfaEnable({ totp_code: totpCode });
        if (res.error) { msg(res.error); setLoading(false); return; }
        msg('MFA activé avec succès !', 'success');
        setLoading(false);
        onUpdate && onUpdate(res.data.user);
        setTimeout(() => onClose && onClose(), 1800);
    };

    const handleDisable = async (e) => {
        e.preventDefault();
        if (totpCode.length < 6) { msg('Entrez le code TOTP pour confirmer.'); return; }
        setLoading(true);
        setMessage({ text: '', type: '' });
        const res = await mfaDisable({ totp_code: totpCode });
        if (res.error) { msg(res.error); setLoading(false); return; }
        msg('MFA désactivé.', 'success');
        setLoading(false);
        onUpdate && onUpdate(res.data.user);
        setTimeout(() => onClose && onClose(), 1800);
    };

    return (
        <div style={overlay} onClick={e => e.target === e.currentTarget && onClose?.()}>
            <div style={modal} className="anim-scale-in">

                {/* Top ambient glow */}
                <div style={{
                    position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)',
                    width: '280px', height: '180px',
                    background: 'radial-gradient(ellipse, rgba(37,99,235,0.12) 0%, transparent 70%)',
                    pointerEvents: 'none', borderRadius: '0 0 50% 50%',
                }} />

                {/* Close */}
                <button style={closeBtn} onClick={onClose} aria-label="Fermer"
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                </button>

                {/* Shield */}
                <ShieldIcon enabled={user?.mfa_enabled} />

                {/* Titles */}
                <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                    <h2 style={{ margin: '0 0 6px', fontSize: '20px', fontWeight: 800, color: '#F1F5F9', fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.02em' }}>
                        {step === 'disable' ? 'Désactiver le MFA' : 'Authentification à deux facteurs'}
                    </h2>
                    <p style={{ margin: 0, fontSize: '13px', color: '#475569', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        {step === 'disable' ? 'Confirmez avec votre code TOTP actuel'
                            : step === 'scan' ? 'Scannez le QR code avec votre application TOTP'
                            : 'Sécurisez votre compte en 2 étapes'}
                    </p>
                </div>

                {/* Step dots (only for enable flow) */}
                {step !== 'disable' && <StepDots current={step} />}

                {/* Alert */}
                {message.text && (
                    <div style={{
                        padding: '12px 16px', borderRadius: '12px', marginBottom: '20px',
                        fontSize: '13px', fontWeight: 600,
                        background: message.type === 'success' ? 'rgba(52,211,153,0.08)' : 'rgba(239,68,68,0.08)',
                        border: `1px solid ${message.type === 'success' ? 'rgba(52,211,153,0.3)' : 'rgba(239,68,68,0.3)'}`,
                        color: message.type === 'success' ? '#34D399' : '#F87171',
                        display: 'flex', alignItems: 'center', gap: '8px',
                        animation: 'fadeUp 0.2s ease both',
                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                    }}>
                        {message.type === 'success'
                            ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                            : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                        }
                        {message.text}
                    </div>
                )}

                {/* ── INTRO ────────────────────────────────────────── */}
                {step === 'intro' && (
                    <div style={{ animation: 'fadeUp 0.3s ease both' }}>
                        {/* Security gauge */}
                        <div style={{ padding: '16px', background: 'rgba(255,255,255,0.03)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.07)', marginBottom: '20px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Niveau de sécurité</span>
                                <span style={{ fontSize: '11px', fontWeight: 800, color: '#EAB308', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Moyen</span>
                            </div>
                            <div style={{ height: '6px', background: 'rgba(255,255,255,0.06)', borderRadius: '9999px', overflow: 'hidden', marginBottom: '12px' }}>
                                <div style={{
                                    height: '100%', width: '45%',
                                    background: 'linear-gradient(90deg, #EAB308, #F59E0B)',
                                    borderRadius: '9999px',
                                    boxShadow: '0 0 8px rgba(234,179,8,0.5)',
                                }} />
                            </div>
                            <p style={{ margin: 0, fontSize: '12px', color: '#64748B', lineHeight: 1.6, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                Activez le MFA pour passer à <strong style={{ color: '#34D399' }}>Élevé</strong> — un code TOTP requis à chaque connexion.
                            </p>
                        </div>

                        {/* App list */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '24px' }}>
                            {[
                                { name: 'Google Authenticator', color: '#3B82F6' },
                                { name: 'Authy',                color: '#8B5CF6' },
                                { name: 'Microsoft Auth.',      color: '#06B6D4' },
                                { name: '1Password / Bitwarden',color: '#10B981' },
                            ].map((app, i) => (
                                <div key={i} style={{
                                    padding: '10px 12px', borderRadius: '11px',
                                    background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)',
                                    display: 'flex', alignItems: 'center', gap: '8px',
                                }}>
                                    <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: app.color, boxShadow: `0 0 6px ${app.color}`, flexShrink: 0 }} />
                                    <span style={{ fontSize: '12px', color: '#94A3B8', fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 500 }}>{app.name}</span>
                                </div>
                            ))}
                        </div>

                        <button style={primaryBtn} onClick={handleSetup} disabled={loading}
                            onMouseEnter={e => !loading && (e.currentTarget.style.transform = 'translateY(-1px)')}
                            onMouseLeave={e => e.currentTarget.style.transform = 'none'}>
                            {loading ? <><span style={spinSt} />Génération…</> : <>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                                    <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/>
                                </svg>
                                Activer le MFA
                            </>}
                        </button>
                    </div>
                )}

                {/* ── SCAN ─────────────────────────────────────────── */}
                {step === 'scan' && (
                    <div style={{ animation: 'fadeUp 0.3s ease both' }}>
                        {/* QR code with corner brackets */}
                        {qrCode && (
                            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
                                <div style={{ position: 'relative', padding: '14px', background: '#fff', borderRadius: '16px', boxShadow: '0 0 0 1px rgba(37,99,235,0.25), 0 12px 40px rgba(37,99,235,0.2)' }}>
                                    <img src={qrCode} alt="QR Code MFA" style={{ width: '172px', height: '172px', display: 'block' }} />
                                    {/* Corner brackets */}
                                    {[
                                        { top: 0, left: 0, bt: '2px', bl: '2px', br: 0, bb: 0 },
                                        { top: 0, right: 0, bt: '2px', br: '2px', bl: 0, bb: 0 },
                                        { bottom: 0, left: 0, bb: '2px', bl: '2px', bt: 0, br: 0 },
                                        { bottom: 0, right: 0, bb: '2px', br: '2px', bt: 0, bl: 0 },
                                    ].map((pos, i) => (
                                        <div key={i} style={{
                                            position: 'absolute', width: '16px', height: '16px',
                                            borderTop: pos.bt || 'none', borderLeft: pos.bl || 'none',
                                            borderRight: pos.br || 'none', borderBottom: pos.bb || 'none',
                                            borderColor: '#3B82F6', borderRadius: '2px',
                                            top: pos.top !== undefined ? -2 : undefined,
                                            bottom: pos.bottom !== undefined ? -2 : undefined,
                                            left: pos.left !== undefined ? -2 : undefined,
                                            right: pos.right !== undefined ? -2 : undefined,
                                        }} />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Secret key */}
                        {secret && (
                            <div style={{ marginBottom: '20px', padding: '12px 14px', background: 'rgba(0,0,0,0.3)', borderRadius: '11px', border: '1px solid rgba(255,255,255,0.07)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                                    <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10B981', animation: 'pulse 2s ease infinite' }} />
                                    <span style={{ fontSize: '10px', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.09em', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Clé manuelle</span>
                                </div>
                                <code style={{ fontSize: '13px', fontFamily: "'JetBrains Mono', monospace", color: '#60A5FA', letterSpacing: '0.15em', wordBreak: 'break-all' }}>
                                    {secret}
                                </code>
                            </div>
                        )}

                        <form onSubmit={handleEnable}>
                            <label style={labelSt}>Code de vérification</label>
                            <OTPBox value={totpCode} onChange={setTotpCode} disabled={loading} />

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '16px' }}>
                                <button style={{ ...primaryBtn, opacity: totpCode.length < 6 ? 0.45 : 1 }}
                                    type="submit" disabled={loading || totpCode.length < 6}>
                                    {loading ? <><span style={spinSt} />Activation…</> : <>
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                                            <polyline points="20 6 9 17 4 12"/>
                                        </svg>
                                        Confirmer et activer
                                    </>}
                                </button>
                                <button type="button" style={ghostBtn} onClick={() => { setStep('intro'); setTotpCode(''); }}>
                                    ← Retour
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* ── DISABLE ──────────────────────────────────────── */}
                {step === 'disable' && (
                    <div style={{ animation: 'fadeUp 0.3s ease both' }}>
                        <div style={{ padding: '14px 16px', borderRadius: '12px', background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)', marginBottom: '24px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0, marginTop: '2px' }}>
                                <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
                                <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                            </svg>
                            <span style={{ fontSize: '13px', color: '#FCA5A5', lineHeight: 1.6, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                Désactiver le MFA réduit la sécurité de votre compte. Entrez un code TOTP valide pour confirmer.
                            </span>
                        </div>

                        <form onSubmit={handleDisable}>
                            <label style={labelSt}>Code TOTP actuel</label>
                            <OTPBox value={totpCode} onChange={setTotpCode} disabled={loading} />

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '16px' }}>
                                <button type="submit" disabled={loading || totpCode.length < 6} style={{
                                    ...primaryBtn,
                                    background: 'linear-gradient(135deg,#DC2626,#EF4444)',
                                    boxShadow: totpCode.length < 6 ? 'none' : '0 4px 16px rgba(239,68,68,0.35)',
                                    opacity: totpCode.length < 6 ? 0.45 : 1,
                                }}>
                                    {loading ? <><span style={spinSt} />Désactivation…</> : 'Désactiver le MFA'}
                                </button>
                                <button type="button" style={ghostBtn} onClick={onClose}>Annuler</button>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        </div>
    );
}

/* ── Styles ─────────────────────────────────────────────────────────────── */

const overlay = {
    position: 'fixed', inset: 0, zIndex: 1000,
    background: 'rgba(2,6,23,0.8)', backdropFilter: 'blur(10px)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '24px',
};

const modal = {
    width: '100%', maxWidth: '440px',
    background: 'linear-gradient(160deg,rgba(13,23,56,0.98) 0%,rgba(8,14,36,0.98) 100%)',
    border: '1px solid rgba(59,130,246,0.15)',
    borderRadius: '24px', padding: '36px 32px',
    boxShadow: '0 32px 80px rgba(2,6,23,0.7), 0 0 0 1px rgba(59,130,246,0.08), inset 0 1px 0 rgba(255,255,255,0.04)',
    maxHeight: '90vh', overflowY: 'auto',
    position: 'relative',
};

const closeBtn = {
    position: 'absolute', top: '16px', right: '16px',
    background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
    cursor: 'pointer', color: '#475569',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    width: '32px', height: '32px', borderRadius: '9px',
    transition: 'all 0.15s',
};

const labelSt = {
    display: 'block', fontSize: '11px', fontWeight: 800,
    color: '#475569', marginBottom: '8px', textTransform: 'uppercase',
    letterSpacing: '0.09em', fontFamily: "'Plus Jakarta Sans', sans-serif",
};

const primaryBtn = {
    width: '100%', padding: '14px',
    background: 'linear-gradient(135deg,#2563EB,#7C3AED)',
    color: '#fff', border: 'none', borderRadius: '14px',
    fontSize: '14px', fontWeight: 700,
    cursor: 'pointer', fontFamily: "'Plus Jakarta Sans', sans-serif",
    boxShadow: '0 4px 20px rgba(37,99,235,0.4)',
    transition: 'all 0.2s',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
};

const ghostBtn = {
    width: '100%', padding: '12px',
    background: 'transparent',
    color: '#475569', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '14px',
    fontSize: '13px', fontWeight: 600,
    cursor: 'pointer', fontFamily: "'Plus Jakarta Sans', sans-serif",
    transition: 'all 0.15s',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
};

const spinSt = {
    display: 'inline-block', width: '14px', height: '14px',
    border: '2px solid rgba(255,255,255,0.2)', borderTopColor: '#fff',
    borderRadius: '50%', animation: 'spin 0.8s linear infinite',
};
