import React, { useState, useEffect } from 'react';
import { login, register, getMe, mfaComplete } from '../services/api';
import LevelTest from './LevelTest';

const STYLES = `
@keyframes floatCode {
  0%,100% { transform: translateY(0px); }
  50%      { transform: translateY(-10px); }
}
@keyframes cursorBlink { 0%,100%{opacity:1} 50%{opacity:0} }
@keyframes fadeUp {
  from { opacity:0; transform:translateY(16px); }
  to   { opacity:1; transform:translateY(0); }
}
@keyframes glowBlue {
  0%,100% { box-shadow: 0 0 20px rgba(37,99,235,0.35); }
  50%      { box-shadow: 0 0 40px rgba(37,99,235,0.6); }
}
`;

/* ── Code preview ─────────────────────────────────────────────────────── */
function CodeCard() {
  const lines = [
    { t: 'def fibonacci(n):',           c: '#93C5FD' },
    { t: '  if n <= 1: return n',        c: '#BFDBFE' },
    { t: '  return fib(n-1)+fib(n-2)', c: '#BFDBFE' },
    { t: '',                              c: '' },
    { t: 'mentor.analyze(code)',         c: '#34D399' },
    { t: '>>> Score: 94/100 ✓',          c: '#FCD34D' },
  ];
  const [vis, setVis] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setVis(v => v < lines.length ? v + 1 : v), 220);
    return () => clearInterval(t);
  }, []);
  return (
    <div style={{
      background: 'rgba(0,0,0,0.35)', backdropFilter: 'blur(16px)',
      border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px',
      padding: '20px 22px', fontFamily: "'JetBrains Mono',monospace",
      animation: 'floatCode 5s ease-in-out infinite',
    }}>
      <div style={{ display:'flex', gap:'6px', marginBottom:'16px' }}>
        {['#FF5F57','#FFBD2E','#28CA41'].map((c,i) => (
          <div key={i} style={{ width:9, height:9, borderRadius:'50%', background:c }} />
        ))}
        <span style={{ marginLeft:8, fontSize:'10px', color:'rgba(255,255,255,0.25)' }}>codementor.py</span>
      </div>
      {lines.slice(0, vis).map((l, i) => (
        <div key={i} style={{ display:'flex', alignItems:'center', minHeight:'20px' }}>
          <span style={{ color:'rgba(255,255,255,0.15)', fontSize:'10px', width:14, marginRight:12, textAlign:'right', userSelect:'none' }}>{i+1}</span>
          <span style={{ fontSize:'12.5px', color: l.c || 'transparent' }}>{l.t || ' '}</span>
          {i === vis - 1 && <span style={{ width:2, height:13, background:'#60A5FA', display:'inline-block', marginLeft:2, animation:'cursorBlink 1s step-end infinite' }} />}
        </div>
      ))}
    </div>
  );
}

/* ── Main ─────────────────────────────────────────────────────────────── */
export default function Auth({ onLogin }) {
  const [isLogin,    setIsLogin]    = useState(true);
  const [showQCM,    setShowQCM]    = useState(false);
  const [formData,   setFormData]   = useState({ email:'', password:'', prenom:'', nom:'' });
  const [loading,    setLoading]    = useState(false);
  const [message,    setMessage]    = useState({ text:'', type:'' });
  const [showPass,   setShowPass]   = useState(false);
  const [focused,    setFocused]    = useState(null);
  const [mfaReq,     setMfaReq]     = useState(false);
  const [mfaToken,   setMfaToken]   = useState('');
  const [totpCode,   setTotpCode]   = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);

  const set = k => e => setFormData(p => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault(); setLoading(true); setMessage({ text:'', type:'' });
    try {
      if (!formData.email.toLowerCase().endsWith('@usms.ac.ma'))
        throw new Error('Email institutionnel requis — prenom.nom@usms.ac.ma');
      if (isLogin) {
        const r = await login({ email:formData.email, password:formData.password });
        if (r.error) throw new Error(r.error);
        if (r.data?.mfa_required) { setMfaToken(r.data.mfa_token); setMfaReq(true); return; }
        onLogin(r.data.user);
      } else {
        const r = await register({ ...formData, name: `${formData.prenom} ${formData.nom}`.trim(), level:'Débutant' });
        if (r.error) throw new Error(r.error);
        const lr = await login({ email:formData.email, password:formData.password });
        if (lr.error) throw new Error(lr.error);
        setShowQCM(true);
      }
    } catch(err) { setMessage({ text:err.message, type:'error' }); }
    finally { setLoading(false); }
  };

  const submitMfa = async (e) => {
    e.preventDefault();
    if (totpCode.length < 6) { setMessage({ text:'Code à 6 chiffres requis', type:'error' }); return; }
    setMfaLoading(true);
    try {
      const r = await mfaComplete({ mfa_token:mfaToken, totp_code:totpCode });
      if (r.error) throw new Error(r.error);
      onLogin(r.data.user);
    } catch(err) { setMessage({ text:err.message, type:'error' }); setTotpCode(''); }
    finally { setMfaLoading(false); }
  };

  const qcmDone = async () => { const r = await getMe(); if (r.data) onLogin(r.data.user); };
  if (showQCM) return <LevelTest onComplete={qcmDone} />;

  const inp = f => ({
    width:'100%', padding:'12px 14px', boxSizing:'border-box',
    border: `1.5px solid ${focused===f ? '#2563EB' : '#E2E8F0'}`,
    borderRadius:'10px', fontSize:'14px', color:'#0F172A',
    background:'#fff', outline:'none', transition:'all 0.15s',
    fontFamily:"'Plus Jakarta Sans',sans-serif",
    boxShadow: focused===f ? '0 0 0 3px rgba(37,99,235,0.12)' : 'none',
  });

  return (
    <>
      <style>{STYLES}</style>
      <div style={{ display:'flex', minHeight:'100vh', fontFamily:"'Plus Jakarta Sans',sans-serif" }}>

        {/* ══ LEFT — bleu foncé, minimal ══════════════════════════════ */}
        <div style={{
          width:'46%', background:'#0F172A',
          display:'flex', flexDirection:'column',
          justifyContent:'space-between', padding:'48px 52px',
          position:'relative', overflow:'hidden',
        }}>
          {/* Subtle blue glow */}
          <div style={{ position:'absolute', top:'-80px', right:'-80px', width:400, height:400, borderRadius:'50%', background:'radial-gradient(circle,rgba(37,99,235,0.18) 0%,transparent 65%)', pointerEvents:'none' }} />
          <div style={{ position:'absolute', bottom:'-60px', left:'-40px', width:300, height:300, borderRadius:'50%', background:'radial-gradient(circle,rgba(14,165,233,0.1) 0%,transparent 65%)', pointerEvents:'none' }} />

          {/* Logo */}
          <div style={{ display:'flex', alignItems:'center', gap:'12px', position:'relative', zIndex:1 }}>
            <div style={{ width:42, height:42, borderRadius:'12px', background:'linear-gradient(135deg,#2563EB,#0EA5E9)', display:'flex', alignItems:'center', justifyContent:'center', animation:'glowBlue 3s ease-in-out infinite', flexShrink:0 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
                <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
              </svg>
            </div>
            <div>
              <div style={{ fontSize:'20px', fontWeight:800, color:'#fff', letterSpacing:'-0.3px' }}>
                <span style={{ color:'#60A5FA' }}>Code</span>Mentor
              </div>
              <div style={{ fontSize:'10px', color:'rgba(255,255,255,0.3)', marginTop:'1px', letterSpacing:'0.08em', textTransform:'uppercase' }}>ENSA Béni Mellal</div>
            </div>
          </div>

          {/* Center content — minimal */}
          <div style={{ position:'relative', zIndex:1, animation:'fadeUp 0.6s ease both' }}>
            <p style={{ fontSize:'13px', fontWeight:600, color:'rgba(255,255,255,0.35)', letterSpacing:'0.1em', textTransform:'uppercase', marginBottom:'16px' }}>
              Plateforme pédagogique IA
            </p>
            <h2 style={{ fontSize:'38px', fontWeight:900, color:'#fff', letterSpacing:'-1.5px', lineHeight:1.1, margin:'0 0 36px' }}>
              La programmation,{' '}
              <span style={{ background:'linear-gradient(90deg,#60A5FA,#38BDF8)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', backgroundClip:'text' }}>
                maîtrisée.
              </span>
            </h2>
            <CodeCard />
          </div>

          {/* Bottom */}
          <div style={{ position:'relative', zIndex:1 }}>
            <span style={{ fontSize:'10px', color:'rgba(255,255,255,0.18)', fontWeight:600, letterSpacing:'0.08em', textTransform:'uppercase' }}>
              Université Sultan Moulay Slimane
            </span>
          </div>
        </div>

        {/* ══ RIGHT — blanc, formulaire propre ════════════════════════ */}
        <div style={{ flex:1, background:'#F8FAFC', display:'flex', alignItems:'center', justifyContent:'center', padding:'40px 32px' }}>
          <div style={{ width:'100%', maxWidth:'380px', animation:'fadeUp 0.4s ease 0.1s both' }}>

            {/* ── MFA ──────────────────────────────────────────────── */}
            {mfaReq ? (
              <div style={{ background:'#fff', borderRadius:'20px', padding:'36px', boxShadow:'0 4px 24px rgba(15,23,42,0.08)', border:'1px solid #E2E8F0' }}>
                <div style={{ textAlign:'center', marginBottom:'24px' }}>
                  <div style={{ width:48, height:48, borderRadius:'13px', background:'#EFF6FF', border:'1px solid #BFDBFE', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 12px' }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2" strokeLinecap="round">
                      <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/>
                    </svg>
                  </div>
                  <h2 style={{ fontSize:'18px', fontWeight:800, color:'#0F172A', margin:'0 0 4px' }}>Vérification MFA</h2>
                  <p style={{ fontSize:'13px', color:'#64748B', margin:0 }}>Code TOTP · valable 30 secondes</p>
                </div>
                {message.text && <Alert type={message.type} text={message.text} />}
                <form onSubmit={submitMfa} style={{ display:'flex', flexDirection:'column', gap:'14px' }}>
                  <input style={{ ...inp('totp'), textAlign:'center', fontSize:'30px', fontWeight:800, letterSpacing:'0.45em', fontFamily:"'JetBrains Mono',monospace" }}
                    type="text" inputMode="numeric" maxLength={6} placeholder="000000"
                    value={totpCode} onChange={e=>setTotpCode(e.target.value.replace(/\D/g,'').slice(0,6))}
                    onFocus={()=>setFocused('totp')} onBlur={()=>setFocused(null)} autoFocus />
                  <PrimaryBtn loading={mfaLoading} disabled={totpCode.length<6} label="Vérifier" />
                </form>
                <button style={ghostStyle} onClick={()=>{ setMfaReq(false); setTotpCode(''); setMessage({text:'',type:''}); }}>
                  ← Retour
                </button>
              </div>
            ) : (
              <div style={{ background:'#fff', borderRadius:'20px', padding:'36px', boxShadow:'0 4px 24px rgba(15,23,42,0.08)', border:'1px solid #E2E8F0' }}>

                <h2 style={{ fontSize:'22px', fontWeight:800, color:'#0F172A', letterSpacing:'-0.5px', margin:'0 0 6px' }}>
                  {isLogin ? 'Connexion' : 'Créer un compte'}
                </h2>
                <p style={{ fontSize:'13px', color:'#94A3B8', margin:'0 0 24px' }}>
                  {isLogin ? 'Accédez à votre espace CodeMentor' : 'Rejoignez CodeMentor en quelques secondes'}
                </p>

                {/* Tabs */}
                <div style={{ display:'flex', background:'#F1F5F9', borderRadius:'10px', padding:'3px', marginBottom:'22px', gap:'3px' }}>
                  {['Connexion','Inscription'].map((lb,i) => {
                    const active = isLogin===(i===0);
                    return (
                      <button key={lb} onClick={()=>{ setIsLogin(i===0); setMessage({text:'',type:''}); }}
                        style={{ flex:1, padding:'8px', borderRadius:'8px', border:'none', fontSize:'13px', fontWeight:700, cursor:'pointer', transition:'all 0.15s', fontFamily:"'Plus Jakarta Sans',sans-serif",
                          background: active ? '#fff' : 'transparent',
                          color: active ? '#0F172A' : '#94A3B8',
                          boxShadow: active ? '0 1px 4px rgba(15,23,42,0.1)' : 'none',
                        }}>
                        {lb}
                      </button>
                    );
                  })}
                </div>

                {message.text && <Alert type={message.type} text={message.text} />}

                <form onSubmit={submit} style={{ display:'flex', flexDirection:'column', gap:'14px' }}>
                  {!isLogin && (
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px' }}>
                      <div>
                        <LabelLight>Prénom</LabelLight>
                        <input style={inp('prenom')} placeholder="Mohammed"
                          value={formData.prenom} onChange={set('prenom')}
                          onFocus={()=>setFocused('prenom')} onBlur={()=>setFocused(null)}
                          required autoComplete="given-name" />
                      </div>
                      <div>
                        <LabelLight>Nom</LabelLight>
                        <input style={inp('nom')} placeholder="Amine"
                          value={formData.nom} onChange={set('nom')}
                          onFocus={()=>setFocused('nom')} onBlur={()=>setFocused(null)}
                          required autoComplete="family-name" />
                      </div>
                    </div>
                  )}
                  <div>
                    <LabelLight>Email institutionnel</LabelLight>
                    <input style={inp('email')} type="email" placeholder="prenom.nom@usms.ac.ma"
                      value={formData.email} onChange={set('email')}
                      onFocus={()=>setFocused('email')} onBlur={()=>setFocused(null)}
                      required autoComplete="email" />
                  </div>
                  <div>
                    <LabelLight>Mot de passe</LabelLight>
                    <div style={{ position:'relative' }}>
                      <input style={{ ...inp('password'), paddingRight:'44px' }}
                        type={showPass?'text':'password'}
                        placeholder={isLogin?'••••••••':'Min. 8 caractères'}
                        value={formData.password} onChange={set('password')}
                        onFocus={()=>setFocused('password')} onBlur={()=>setFocused(null)}
                        required autoComplete={isLogin?'current-password':'new-password'} />
                      <button type="button" onClick={()=>setShowPass(!showPass)}
                        style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', color:'#CBD5E1', display:'flex', alignItems:'center', padding:'4px' }}>
                        {showPass
                          ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                          : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                        }
                      </button>
                    </div>
                  </div>
                  <div style={{ marginTop:'4px' }}>
                    <PrimaryBtn loading={loading} label={isLogin ? 'Se connecter' : 'Créer mon compte'} />
                  </div>
                </form>

                <p style={{ textAlign:'center', fontSize:'13px', color:'#94A3B8', marginTop:'20px', marginBottom:0 }}>
                  {isLogin ? "Pas de compte ?" : "Déjà inscrit ?"}
                  {' '}
                  <button style={{ background:'none', border:'none', color:'#2563EB', fontWeight:700, cursor:'pointer', fontSize:'13px', fontFamily:"'Plus Jakarta Sans',sans-serif", padding:0 }}
                    onClick={()=>{ setIsLogin(!isLogin); setMessage({text:'',type:''}); }}>
                    {isLogin ? "S'inscrire" : "Se connecter"}
                  </button>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/* ── Shared ─────────────────────────────────────────────────────────────── */
const LabelLight = ({ children }) => (
  <label style={{ display:'block', fontSize:'12px', fontWeight:600, color:'#475569', marginBottom:'6px', fontFamily:"'Plus Jakarta Sans',sans-serif" }}>
    {children}
  </label>
);

function Alert({ type, text }) {
  const ok = type === 'success';
  return (
    <div style={{ display:'flex', alignItems:'flex-start', gap:'8px', padding:'11px 13px', borderRadius:'10px', marginBottom:'4px', background:ok?'#ECFDF5':'#FEF2F2', border:`1px solid ${ok?'#BBF7D0':'#FECACA'}`, color:ok?'#065F46':'#991B1B', fontSize:'13px', fontFamily:"'Plus Jakarta Sans',sans-serif" }}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ flexShrink:0, marginTop:'1px' }}>
        {ok ? <polyline points="20 6 9 17 4 12"/> : <><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>}
      </svg>
      {text}
    </div>
  );
}

function PrimaryBtn({ loading, disabled, label }) {
  const [hov, setHov] = useState(false);
  return (
    <button type="submit" disabled={loading||disabled}
      onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}
      style={{ width:'100%', padding:'13px', borderRadius:'11px', border:'none', fontSize:'14px', fontWeight:700, color:'#fff', fontFamily:"'Plus Jakarta Sans',sans-serif", display:'flex', alignItems:'center', justifyContent:'center', gap:'8px', transition:'all 0.18s', cursor:loading||disabled?'not-allowed':'pointer',
        background: loading||disabled ? '#BFDBFE' : hov ? '#1D4ED8' : '#2563EB',
        boxShadow: loading||disabled ? 'none' : hov ? '0 6px 20px rgba(37,99,235,0.4)' : '0 4px 14px rgba(37,99,235,0.3)',
        transform: hov && !loading && !disabled ? 'translateY(-1px)' : 'none',
      }}>
      {loading
        ? <><span style={{ width:14,height:14,border:'2px solid rgba(255,255,255,0.3)',borderTopColor:'#fff',borderRadius:'50%',animation:'spin 0.7s linear infinite',display:'inline-block' }} />Chargement…</>
        : label
      }
    </button>
  );
}

const ghostStyle = {
  width:'100%', padding:'11px', marginTop:'10px', borderRadius:'10px',
  background:'transparent', border:'1px solid #E2E8F0',
  color:'#64748B', fontSize:'13px', fontWeight:600,
  cursor:'pointer', fontFamily:"'Plus Jakarta Sans',sans-serif",
  display:'flex', alignItems:'center', justifyContent:'center',
};
