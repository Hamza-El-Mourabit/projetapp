// ─── Design tokens ────────────────────────────────────────────────────────────
// Single source of truth for all design decisions.

export const COLORS = {
    // ── Legacy aliases (used by Exercises, Analytics, PromptLab, TPTracker) ──
    blueDeep:    '#060F20',
    bluePrimary: '#2563EB',
    blueMid:     '#3B82F6',
    blueLight:   '#60A5FA',
    blueGhost:   '#EEF2FF',
    bluePale:    '#DBEAFE',
    blueTint:    '#F7F9FC',
    textDark:    '#0F172A',
    textGray:    '#475569',
    // ─────────────────────────────────────────────────────────────────────────

    // Sidebar / primary surface
    navy:        '#060F20',
    navyMid:     '#0D1B35',
    navyLight:   '#152345',

    // Brand accent
    blue:        '#2563EB',
    blueBright:  '#3B82F6',
    blueGlow:    'rgba(37,99,235,0.18)',

    // Secondary accent
    cyan:        '#0EA5E9',

    // Neutrals
    surface:     '#F7F9FC',
    surfaceAlt:  '#EEF2FA',
    white:       '#FFFFFF',
    border:      '#E2E8F0',
    borderDark:  '#CBD5E1',

    // Text
    textPrimary: '#0F172A',
    textSecond:  '#475569',
    textMuted:   '#94A3B8',
    textInverse: '#FFFFFF',

    // Semantic
    success:     '#10B981',
    successBg:   '#ECFDF5',
    warning:     '#F59E0B',
    warningBg:   '#FFFBEB',
    error:       '#EF4444',
    errorBg:     '#FEF2F2',
    info:        '#6366F1',
    infoBg:      '#EEF2FF',
};

export const FONTS = {
    main:   "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    code:   "'JetBrains Mono', 'Fira Code', monospace",
    weights: { regular: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800 },
};

export const SHADOWS = {
    xs:     '0 1px 2px rgba(15,23,42,0.06)',
    sm:     '0 2px 8px rgba(15,23,42,0.08)',
    md:     '0 4px 20px rgba(15,23,42,0.10)',
    lg:     '0 8px 40px rgba(15,23,42,0.12)',
    blue:   '0 4px 20px rgba(37,99,235,0.25)',
    glow:   '0 0 0 3px rgba(37,99,235,0.20)',
    // Legacy aliases
    card:   '0 2px 8px rgba(15,23,42,0.08)',
    button: '0 4px 16px rgba(37,99,235,0.28)',
};

export const RADII = {
    xs:     '4px',
    sm:     '8px',
    md:     '12px',
    lg:     '16px',
    xl:     '20px',
    full:   '9999px',
    // Legacy aliases
    button: '9px',
    input:  '9px',
    card:   '14px',
    tag:    '20px',
};

export const TRANSITIONS = {
    fast:   'all 0.15s ease',
    base:   'all 0.2s ease',
    slow:   'all 0.35s ease',
};
