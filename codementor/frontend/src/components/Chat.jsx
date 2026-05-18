import React, { useState, useEffect, useRef, useCallback } from 'react';
import { getChatHistory, sendChatMessage, clearChatHistory } from '../services/api';

const SUGGESTIONS = [
    "Comment fonctionne la récursivité en Python ?",
    "Explique-moi les pointeurs en C",
    "Différence entre classe et interface en Java ?",
    "Comment optimiser la complexité algorithmique ?",
    "Qu'est-ce que la programmation orientée objet ?",
    "Explique la différence entre stack et heap",
];

// ─── Split text on ```code blocks, return [{type:'text'|'code', ...}] ────────
function parseContent(text) {
    const parts = [];
    const codeRe = /```(\w*)\n?([\s\S]*?)```/g;
    let last = 0, match;
    while ((match = codeRe.exec(text)) !== null) {
        if (match.index > last) {
            parts.push({ type: 'text', content: text.slice(last, match.index) });
        }
        parts.push({ type: 'code', lang: match[1] || 'code', content: match[2].trimEnd() });
        last = match.index + match[0].length;
    }
    if (last < text.length) {
        parts.push({ type: 'text', content: text.slice(last) });
    }
    return parts;
}

// ─── Render a plain-text segment with light markdown support ─────────────────
// Handles: **bold**, *italic*, `inline code`, # headings, - bullet lists
function RichText({ content }) {
    const lines = content.split('\n');

    return (
        <>
            {lines.map((line, li) => {
                const trimmed = line.trimStart();

                // Heading: # text
                const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
                if (headingMatch) {
                    return (
                        <div key={li} style={{ fontWeight: 700, fontSize: '14.5px', color: '#E2E8F0', marginTop: li > 0 ? '10px' : 0, marginBottom: '4px' }}>
                            {renderInline(headingMatch[1])}
                        </div>
                    );
                }

                // Bullet: - item or * item (but not **bold**)
                const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
                if (bulletMatch && !trimmed.startsWith('**')) {
                    return (
                        <div key={li} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginTop: '3px', fontSize: '14px', lineHeight: 1.65 }}>
                            <span style={{ color: '#3B82F6', marginTop: '6px', width: '5px', height: '5px', borderRadius: '50%', background: '#3B82F6', flexShrink: 0, display: 'inline-block' }} />
                            <span>{renderInline(bulletMatch[1])}</span>
                        </div>
                    );
                }

                // Numbered list: 1. item
                const numMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
                if (numMatch) {
                    return (
                        <div key={li} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginTop: '3px', fontSize: '14px', lineHeight: 1.65 }}>
                            <span style={{ color: '#3B82F6', fontWeight: 700, minWidth: '18px', fontFamily: "'JetBrains Mono', monospace", fontSize: '12px', marginTop: '2px' }}>{numMatch[1]}.</span>
                            <span>{renderInline(numMatch[2])}</span>
                        </div>
                    );
                }

                // Empty line → spacing
                if (!trimmed) {
                    return <div key={li} style={{ height: '6px' }} />;
                }

                // Normal line
                return (
                    <div key={li} style={{ fontSize: '14px', lineHeight: 1.65 }}>
                        {renderInline(line)}
                    </div>
                );
            })}
        </>
    );
}

// Converts **bold**, *italic*, `code` within a single line to React elements
function renderInline(text) {
    // Split on **bold**, *italic*, `code`
    const parts = [];
    const re = /(\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`)/g;
    let last = 0, m;
    while ((m = re.exec(text)) !== null) {
        if (m.index > last) parts.push(<span key={last}>{text.slice(last, m.index)}</span>);
        if (m[0].startsWith('**')) {
            parts.push(<strong key={m.index} style={{ fontWeight: 700, color: '#E2E8F0' }}>{m[2]}</strong>);
        } else if (m[0].startsWith('*')) {
            parts.push(<em key={m.index} style={{ fontStyle: 'italic', color: '#CBD5E1' }}>{m[3]}</em>);
        } else {
            parts.push(<code key={m.index} style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '12.5px', background: 'rgba(59,130,246,0.12)', color: '#93C5FD', padding: '1px 6px', borderRadius: '5px' }}>{m[4]}</code>);
        }
        last = m.index + m[0].length;
    }
    if (last < text.length) parts.push(<span key={last}>{text.slice(last)}</span>);
    return parts.length > 0 ? parts : text;
}

// ─── Code block with copy button ─────────────────────────────────────────────
function CodeBlock({ lang, content }) {
    const [copied, setCopied] = useState(false);

    const copy = () => {
        navigator.clipboard.writeText(content).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        });
    };

    return (
        <div style={codeWrapper}>
            <div style={codeHeader}>
                <span style={codeLang}>{lang || 'code'}</span>
                <button style={copyBtn(copied)} onClick={copy}>
                    {copied ? (
                        <>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                            Copié
                        </>
                    ) : (
                        <>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                            Copier
                        </>
                    )}
                </button>
            </div>
            <pre style={codePre}><code>{content}</code></pre>
        </div>
    );
}

// ─── Typing dots ─────────────────────────────────────────────────────────────
function TypingDots() {
    return (
        <div style={{ display: 'flex', justifyContent: 'flex-start', gap: '8px', alignItems: 'flex-end' }}>
            <div style={botAvatarSm}>
                <BotIcon size={13}/>
            </div>
            <div style={typingBubble}>
                {[0,1,2].map(i => (
                    <span key={i} style={{
                        width: 6, height: 6, borderRadius: '50%',
                        background: 'var(--text-muted)',
                        display: 'inline-block',
                        animation: `pulse 1.1s ease-in-out ${i * 0.18}s infinite`,
                    }}/>
                ))}
            </div>
        </div>
    );
}

// ─── Bot icon ─────────────────────────────────────────────────────────────────
const BotIcon = ({ size = 16 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2"/>
        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        <line x1="9" y1="16" x2="9.01" y2="16"/>
        <line x1="15" y1="16" x2="15.01" y2="16"/>
    </svg>
);

// ─── Message ──────────────────────────────────────────────────────────────────
function Message({ msg }) {
    const isUser  = msg.role === 'user';
    const parts   = parseContent(msg.content || '');
    const timeStr = msg.created_at
        ? new Date(msg.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
        : '';

    return (
        <div style={msgRow(isUser)} className={isUser ? 'anim-slide-r' : 'anim-slide-l'}>
            {!isUser && (
                <div style={botAvatarSm}><BotIcon size={13}/></div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: isUser ? 'flex-end' : 'flex-start', maxWidth: '74%', gap: '4px' }}>
                <div style={bubble(isUser)}>
                    {parts.map((p, i) =>
                        p.type === 'code'
                            ? <CodeBlock key={i} lang={p.lang} content={p.content}/>
                            : <RichText key={i} content={p.content} />
                    )}
                </div>
                {timeStr && (
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', paddingLeft: isUser ? 0 : '4px', paddingRight: isUser ? '4px' : 0 }}>
                        {timeStr}
                    </span>
                )}
            </div>
            {isUser && (
                <div style={userAvatarSm}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
                    </svg>
                </div>
            )}
        </div>
    );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function Chat() {
    const [messages, setMessages] = useState([]);
    const [input, setInput]       = useState('');
    const [loading, setLoading]   = useState(false);
    const [charCount, setCharCount] = useState(0);
    const bottomRef = useRef(null);
    const textareaRef = useRef(null);

    useEffect(() => { loadHistory(); }, []);
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, loading]);

    const loadHistory = async () => {
        const res = await getChatHistory();
        if (res.data) setMessages(res.data);
    };

    const handleInput = (e) => {
        setInput(e.target.value);
        setCharCount(e.target.value.length);
        // Auto-resize
        const el = textareaRef.current;
        if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 160) + 'px'; }
    };

    const handleSend = useCallback(async (text = input) => {
        if (!text.trim() || loading) return;
        const newMsg = { id: Date.now(), role: 'user', content: text, created_at: new Date().toISOString() };
        setMessages(prev => [...prev, newMsg]);
        setInput('');
        setCharCount(0);
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
        setLoading(true);

        const historyForApi = messages.map(m => ({ role: m.role, content: m.content }));
        const res = await sendChatMessage({ message: text, history: historyForApi });
        if (res.data) {
            setMessages(prev => [...prev, {
                id: res.data.message_id,
                role: 'assistant',
                content: res.data.response,
                created_at: new Date().toISOString(),
            }]);
        }
        setLoading(false);
    }, [input, loading, messages]);

    const handleClear = async () => {
        await clearChatHistory();
        setMessages([]);
    };

    const isEmpty = messages.length === 0;

    return (
        <div style={layout}>

            {/* ── Header ──────────────────────────────────────────────────── */}
            <div style={header}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={botAvatar}><BotIcon size={17}/></div>
                    <div>
                        <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text)' }}>Tuteur IA</h2>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '1px' }}>
                            <span className="status-dot status-online" />
                            GPT-4o · OpenAI API
                        </div>
                    </div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={handleClear}
                    style={{ fontSize: '12px', color: 'var(--text-3)' }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/>
                    </svg>
                    Nouveau chat
                </button>
            </div>

            {/* ── Messages ────────────────────────────────────────────────── */}
            <div style={chatArea} className="dark-scroll">
                {isEmpty && (
                    <div style={emptyState}>
                        <div style={emptyIcon}><BotIcon size={28}/></div>
                        <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text)', margin: 0 }}>
                            Comment puis-je vous aider ?
                        </h3>
                        <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, textAlign: 'center', maxWidth: '280px' }}>
                            Posez n'importe quelle question de programmation — je génère aussi du code.
                        </p>
                    </div>
                )}
                {messages.map(msg => <Message key={msg.id} msg={msg}/>)}
                {loading && <TypingDots/>}
                <div ref={bottomRef}/>
            </div>

            {/* ── Suggestions ─────────────────────────────────────────────── */}
            {isEmpty && (
                <div style={suggestions}>
                    {SUGGESTIONS.map((s, i) => (
                        <button key={i} style={chip}
                            onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface-hover)'; e.currentTarget.style.borderColor = 'var(--blue)'; e.currentTarget.style.color = 'var(--blue)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'var(--surface)'; e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-3)'; }}
                            onClick={() => handleSend(s)}>
                            {s}
                        </button>
                    ))}
                </div>
            )}

            {/* ── Input area ──────────────────────────────────────────────── */}
            <div style={inputArea}>
                <div style={inputBox}>
                    <textarea
                        ref={textareaRef}
                        style={inputStyle}
                        placeholder="Posez votre question… (Entrée pour envoyer)"
                        value={input}
                        onChange={handleInput}
                        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                        rows={1}
                    />
                    <div style={inputFooter}>
                        <span style={{ fontSize: '10px', color: charCount > 800 ? 'var(--error)' : 'var(--text-muted)' }}>
                            {charCount > 0 ? `${charCount} car.` : 'Shift+Entrée pour nouvelle ligne'}
                        </span>
                        <button
                            style={sendBtn(!input.trim() || loading)}
                            onClick={() => handleSend()}
                            disabled={!input.trim() || loading}
                        >
                            {loading ? (
                                <span className="spinner" style={{ width: 15, height: 15, borderWidth: 2 }}/>
                            ) : (
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                                    <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                                </svg>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const layout = {
    display: 'flex', flexDirection: 'column',
    height: 'calc(100vh - 72px)',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '16px',
    overflow: 'hidden',
    boxShadow: 'var(--shadow-sm)',
};

const header = {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '14px 20px',
    borderBottom: '1px solid var(--border)',
    background: 'var(--surface)',
    flexShrink: 0,
};

const botAvatar = {
    width: '36px', height: '36px', borderRadius: '10px',
    background: 'linear-gradient(135deg, #2563EB, #0EA5E9)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: '#fff', boxShadow: '0 4px 12px rgba(37,99,235,0.28)',
    flexShrink: 0,
};

const chatArea = {
    flex: 1, overflowY: 'auto',
    display: 'flex', flexDirection: 'column', gap: '12px',
    padding: '20px',
    background: 'var(--bg)',
};

const emptyState = {
    margin: 'auto',
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    gap: '12px', padding: '40px 20px',
};

const emptyIcon = {
    width: '68px', height: '68px', borderRadius: '18px',
    background: 'linear-gradient(135deg, rgba(37,99,235,0.1), rgba(14,165,233,0.1))',
    border: '1px solid rgba(37,99,235,0.15)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: 'var(--blue)',
};

const msgRow = (isUser) => ({
    display: 'flex',
    justifyContent: isUser ? 'flex-end' : 'flex-start',
    alignItems: 'flex-start',
    gap: '8px',
});

const bubble = (isUser) => ({
    padding: '11px 15px',
    borderRadius: isUser ? '16px 16px 4px 16px' : '4px 16px 16px 16px',
    background: isUser ? 'var(--blue)' : 'var(--surface)',
    color: isUser ? '#fff' : 'var(--text)',
    border: isUser ? 'none' : '1px solid var(--border)',
    boxShadow: isUser ? 'var(--shadow-blue)' : 'var(--shadow-xs)',
    wordBreak: 'break-word',
    overflow: 'hidden',
});

const botAvatarSm = {
    width: '26px', height: '26px', borderRadius: '7px',
    background: 'linear-gradient(135deg, #2563EB, #0EA5E9)',
    color: '#fff',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    flexShrink: 0, marginTop: '2px',
};

const userAvatarSm = {
    width: '26px', height: '26px', borderRadius: '7px',
    background: 'var(--surface-alt)',
    border: '1px solid var(--border)',
    color: 'var(--text-3)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    flexShrink: 0, marginTop: '2px',
};

const typingBubble = {
    display: 'flex', gap: '5px', alignItems: 'center',
    padding: '12px 16px',
    borderRadius: '4px 16px 16px 16px',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
};

const suggestions = {
    display: 'flex', flexWrap: 'wrap', gap: '8px',
    padding: '12px 20px',
    borderTop: '1px solid var(--border)',
    background: 'var(--surface)',
    flexShrink: 0,
};

const chip = {
    padding: '6px 13px',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '9999px',
    fontSize: '12px', fontWeight: 500,
    color: 'var(--text-3)',
    cursor: 'pointer',
    transition: 'all 0.15s',
    fontFamily: "'Plus Jakarta Sans', sans-serif",
};

const inputArea = {
    padding: '12px 16px',
    background: 'var(--surface)',
    borderTop: '1px solid var(--border)',
    flexShrink: 0,
};

const inputBox = {
    background: 'var(--bg)',
    border: '1.5px solid var(--border)',
    borderRadius: '12px',
    overflow: 'hidden',
    transition: 'border-color 0.15s, box-shadow 0.15s',
};

const inputStyle = {
    width: '100%', display: 'block',
    border: 'none', outline: 'none',
    resize: 'none',
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    fontSize: '14px', color: 'var(--text)',
    lineHeight: 1.55,
    background: 'transparent',
    padding: '12px 14px 4px',
    maxHeight: '160px',
    overflowY: 'auto',
};

const inputFooter = {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '4px 10px 8px',
};

const sendBtn = (disabled) => ({
    width: '32px', height: '32px', borderRadius: '8px',
    background: disabled ? 'var(--surface-alt)' : 'var(--blue)',
    color: disabled ? 'var(--text-muted)' : '#fff',
    border: 'none', cursor: disabled ? 'not-allowed' : 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    transition: 'all 0.15s', flexShrink: 0,
    boxShadow: disabled ? 'none' : 'var(--shadow-blue)',
    opacity: disabled ? 0.6 : 1,
});

// Code block styles
const codeWrapper = {
    borderRadius: '10px', overflow: 'hidden',
    border: '1px solid #2A2D3A',
    margin: '6px 0',
    background: '#0F1117',
};

const codeHeader = {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '7px 14px',
    background: '#191C28',
    borderBottom: '1px solid #2A2D3A',
};

const codeLang = {
    fontSize: '11px', fontWeight: 600,
    color: '#6B7280', fontFamily: 'var(--font-mono)',
    textTransform: 'lowercase',
};

const copyBtn = (copied) => ({
    display: 'flex', alignItems: 'center', gap: '5px',
    padding: '3px 9px', borderRadius: '5px',
    background: copied ? 'rgba(16,185,129,0.12)' : 'rgba(255,255,255,0.06)',
    border: `1px solid ${copied ? 'rgba(16,185,129,0.3)' : 'rgba(255,255,255,0.1)'}`,
    color: copied ? '#10B981' : '#94A3B8',
    fontSize: '11px', fontWeight: 500,
    cursor: 'pointer', transition: 'all 0.15s',
    fontFamily: "'Plus Jakarta Sans', sans-serif",
});

const codePre = {
    margin: 0, padding: '14px 16px',
    fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
    fontSize: '12.5px', lineHeight: 1.65,
    color: '#E2E8F0', overflowX: 'auto',
    background: 'transparent',
    whiteSpace: 'pre',
};
