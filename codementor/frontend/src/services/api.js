// ─── API service ──────────────────────────────────────────────────────────────
// • JWT dans un cookie HttpOnly (envoyé automatiquement par le navigateur)
// • CSRF token retourné dans le body du login → stocké en mémoire → header X-CSRF-TOKEN
// • Refresh CSRF token séparé pour le endpoint /auth/refresh

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// CSRF persisté en sessionStorage → survit au rechargement de page
let _csrfToken        = sessionStorage.getItem('_csrf') || null;
let _refreshCsrfToken = sessionStorage.getItem('_rcsrf') || null;

export function setCsrfToken(token) {
    _csrfToken = token;
    token ? sessionStorage.setItem('_csrf', token) : sessionStorage.removeItem('_csrf');
}
export function getCsrfToken()             { return _csrfToken; }
export function setRefreshCsrfToken(token) {
    _refreshCsrfToken = token;
    token ? sessionStorage.setItem('_rcsrf', token) : sessionStorage.removeItem('_rcsrf');
}

// ─── Requête de base ──────────────────────────────────────────────────────────
const fetchApi = async (url, options = {}) => {
    try {
        const isModifying = options.method && options.method !== 'GET';
        const isRefresh   = url === '/auth/refresh';
        const csrfToSend  = isModifying
            ? (isRefresh ? _refreshCsrfToken : _csrfToken)
            : null;

        // Si le body est un FormData, ne pas forcer Content-Type (le browser le gère)
        const isFormData = options.body instanceof FormData;
        const res = await fetch(`${BASE}${url}`, {
            ...options,
            credentials: 'include',
            headers: {
                ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
                ...(csrfToSend ? { 'X-CSRF-TOKEN': csrfToSend } : {}),
                ...options.headers,
            },
        });

        let data = null;
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
            data = await res.json();
        }

        if (!res.ok) {
            if (res.status === 401 && !url.includes('/auth/login') && !url.includes('/auth/mfa')) {
                _csrfToken        = null;
                _refreshCsrfToken = null;
                window.dispatchEvent(new Event('unauthorized'));
            }
            return { data: null, error: data?.error || `Erreur ${res.status}` };
        }
        return { data, error: null };
    } catch (err) {
        return { data: null, error: 'Impossible de contacter le serveur.' };
    }
};

// ─── Helpers pour stocker les CSRF tokens ────────────────────────────────────
function _storeCsrf(data) {
    if (data?.csrf_token)         setCsrfToken(data.csrf_token);
    if (data?.refresh_csrf_token) setRefreshCsrfToken(data.refresh_csrf_token);
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const login = async (params) => {
    const result = await fetchApi('/auth/login', { method: 'POST', body: JSON.stringify(params) });
    _storeCsrf(result.data);
    return result;
};

export const register = (params) =>
    fetchApi('/auth/register', { method: 'POST', body: JSON.stringify(params) });

export const logout = async () => {
    const result = await fetchApi('/auth/logout', { method: 'POST' });
    _csrfToken        = null;
    _refreshCsrfToken = null;
    sessionStorage.removeItem('_csrf');
    sessionStorage.removeItem('_rcsrf');
    return result;
};

export const getMe = () => fetchApi('/auth/me');

// [E] Renouvelle l'access token via le refresh token cookie
export const refreshToken = async () => {
    const result = await fetchApi('/auth/refresh', { method: 'POST' });
    _storeCsrf(result.data);
    return result;
};

// ─── [E] MFA ──────────────────────────────────────────────────────────────────
export const mfaSetup = () =>
    fetchApi('/auth/mfa/setup', { method: 'POST' });

export const mfaEnable = (params) =>
    fetchApi('/auth/mfa/enable', { method: 'POST', body: JSON.stringify(params) });

export const mfaDisable = (params) =>
    fetchApi('/auth/mfa/disable', { method: 'POST', body: JSON.stringify(params) });

export const mfaComplete = async (params) => {
    const result = await fetchApi('/auth/mfa/complete', { method: 'POST', body: JSON.stringify(params) });
    _storeCsrf(result.data);
    return result;
};

// ─── Exercises ────────────────────────────────────────────────────────────────
export const generateExercise = (params) =>
    fetchApi('/exercises/generate', { method: 'POST', body: JSON.stringify(params) });

export const getExercises = (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchApi(`/exercises${qs ? '?' + qs : ''}`);
};

export const getExercise = (id) => fetchApi(`/exercises/${id}`);

// ─── Submissions ──────────────────────────────────────────────────────────────
export const submitCode = (params) =>
    fetchApi('/submissions', { method: 'POST', body: JSON.stringify(params) });

export const getSubmissions = () => fetchApi('/submissions');

// ─── [D] Sandbox ─────────────────────────────────────────────────────────────
export const executeCode = (params) =>
    fetchApi('/code/execute', { method: 'POST', body: JSON.stringify(params) });

export const analyzeCodeSecurity = (params) =>
    fetchApi('/code/analyze-security', { method: 'POST', body: JSON.stringify(params) });

// ─── Chat ─────────────────────────────────────────────────────────────────────
export const sendChatMessage = (params) =>
    fetchApi('/chat', { method: 'POST', body: JSON.stringify(params) });

export const getChatHistory  = () => fetchApi('/chat/history');

export const clearChatHistory = () =>
    fetchApi('/chat/history', { method: 'DELETE' });

// ─── Prompt Lab ───────────────────────────────────────────────────────────────
export const evaluatePrompt = (params) =>
    fetchApi('/prompts/evaluate', { method: 'POST', body: JSON.stringify(params) });

export const getPrompts   = () => fetchApi('/prompts');

export const deletePrompt = (id) =>
    fetchApi(`/prompts/${id}`, { method: 'DELETE' });

// ─── TP Tracker ───────────────────────────────────────────────────────────────
export const startTPSession    = (params) =>
    fetchApi('/tp/session/start', { method: 'POST', body: JSON.stringify(params) });

export const stopTPSession     = (sessionId) =>
    fetchApi(`/tp/session/${sessionId}/stop`, { method: 'POST' });

export const getLiveTPEvents   = (sessionId) =>
    fetchApi(`/tp/session/${sessionId}/live`);

export const addManualTPEvent  = (sessionId, params) =>
    fetchApi(`/tp/session/${sessionId}/event`, { method: 'POST', body: JSON.stringify(params) });

export const importTPJson      = (params) =>
    fetchApi('/tp/import', { method: 'POST', body: JSON.stringify(params) });

export const getTPTimeline     = (sessionId) =>
    fetchApi(`/tp/session/${sessionId}/timeline`);

export const getTPSessions     = () => fetchApi('/tp/sessions');

// ─── Analytics ────────────────────────────────────────────────────────────────
export const getAnalytics = () => fetchApi('/analytics');

// ─── [F] Admin — Audit logs ───────────────────────────────────────────────────
export const getAuditLogs = (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchApi(`/admin/logs${qs ? '?' + qs : ''}`);
};

// ─── [G] Admin — Plagiarism ───────────────────────────────────────────────────
export const getPlagiarismFlags = (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchApi(`/admin/plagiarism${qs ? '?' + qs : ''}`);
};

export const reviewPlagiarismFlag = (id) =>
    fetchApi(`/admin/plagiarism/${id}/review`, { method: 'POST' });

// ─── Admin — Users ────────────────────────────────────────────────────────────
export const getAdminUsers  = () => fetchApi('/admin/users');

export const setUserRole = (userId, role) =>
    fetchApi(`/admin/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) });

export const getStudentOverview = (studentId) =>
    fetchApi(`/admin/student/${studentId}/overview`);

export const getSecurityStats = () => fetchApi('/admin/security/stats');

// ─── Assistant TP pédagogique ─────────────────────────────────────────────────
// Upload fichier (PDF/DOCX/TXT) via FormData
export const uploadTPFile = (formData) =>
    fetchApi('/tp-guide/upload', {
        method: 'POST',
        body: formData,
        headers: {},   // Laisser le browser poser le Content-Type multipart
    });

// Texte collé directement
export const startTPGuide      = (params) =>
    fetchApi('/tp-guide/upload', { method: 'POST', body: JSON.stringify(params) });

export const getTPGuide        = (sessionId) =>
    fetchApi(`/tp-guide/${sessionId}`);

export const sendTPGuideMessage = (sessionId, message) =>
    fetchApi(`/tp-guide/${sessionId}/message`, { method: 'POST', body: JSON.stringify({ message }) });

export const requestTPHint     = (sessionId, hintLevel) =>
    fetchApi(`/tp-guide/${sessionId}/hint`, { method: 'POST', body: JSON.stringify({ hint_level: hintLevel }) });

export const nextTPStep        = (sessionId) =>
    fetchApi(`/tp-guide/${sessionId}/next-step`, { method: 'POST' });

export const getTPGuideSessions = () =>
    fetchApi('/tp-guide/sessions');

export const reviewStepCode = (sessionId, stepIdx, params) =>
    fetchApi(`/tp-guide/${sessionId}/step/${stepIdx}/review`, { method: 'POST', body: JSON.stringify(params) });

// ─── Feature 1 — Analyses conversationnelles passives ─────────────────────────
export const getConversationAnalyses = (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchApi(`/conversations/analyses${qs ? '?' + qs : ''}`);
};

// ─── Feature 2 — Progression mensuelle des prompts ────────────────────────────
export const getPromptProgress = () => fetchApi('/analytics/prompt-progress');

// ─── Feature 3 — Snapshots de code (éditeur) ─────────────────────────────────
export const saveCodeSnapshot = (params) =>
    fetchApi('/code/snapshot', { method: 'POST', body: JSON.stringify(params) });

// ─── Feature 3 — Admin Timeline ───────────────────────────────────────────────
export const getTimelineStudents = () => fetchApi('/admin/timeline/students');

export const getStudentTimeline = (studentId, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchApi(`/admin/timeline/${studentId}${qs ? '?' + qs : ''}`);
};
