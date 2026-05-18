"""
Module de sécurité avancée — CodeMentor
========================================
Implémenté avec un regard de security researcher :

  1. JWT Blacklist           — révocation de token après logout
  2. Account Lockout         — brute-force avec backoff exponentiel
  3. TOTP Replay Prevention  — prévenir la réutilisation d'un code dans la même fenêtre
  4. Prompt Injection        — protéger les appels IA contre les manipulations
  5. Secrets Scanner         — détecter les credentials dans le code soumis
  6. Honeypot Tracker        — détecter les scanners automatisés
  7. Behavioral Anomaly      — score de risque comportemental par utilisateur
  8. Cache-Control           — empêcher la mise en cache de réponses sensibles

Tout est en mémoire (pas de dépendance Redis) avec cleanup TTL automatique.
"""

import re
import time
import threading
import hashlib
from datetime import datetime
from collections import defaultdict

# ─────────────────────────────────────────────────────────────────────────────
# 1. JWT BLACKLIST — révocation des tokens révoqués au logout
# ─────────────────────────────────────────────────────────────────────────────

_blacklist: dict[str, float] = {}  # jti -> exp_timestamp
_bl_lock = threading.Lock()


def blacklist_token(jti: str, exp: float):
    """Révoque un JWT par son JTI. Nettoyage automatique des entrées expirées."""
    with _bl_lock:
        _blacklist[jti] = exp
        now = time.time()
        # Cleanup des tokens déjà expirés pour éviter la croissance infinie
        expired = [k for k, v in _blacklist.items() if v < now]
        for k in expired:
            del _blacklist[k]


def is_blacklisted(jti: str) -> bool:
    """Retourne True si ce JTI a été révoqué (logout). Utilisé par Flask-JWT-Extended."""
    with _bl_lock:
        if jti not in _blacklist:
            return False
        if _blacklist[jti] < time.time():
            del _blacklist[jti]
            return False
        return True


# ─────────────────────────────────────────────────────────────────────────────
# 2. ACCOUNT LOCKOUT — protection contre le brute-force
#    Stratégie : backoff exponentiel plafonné à 30 min
# ─────────────────────────────────────────────────────────────────────────────

_failed: dict[str, list[float]] = defaultdict(list)   # email -> [timestamps]
_locked: dict[str, float]       = {}                   # email -> unlock_at
_attempts_lock = threading.Lock()

LOCKOUT_WINDOW    = 600   # fenêtre de comptage (10 min)
LOCKOUT_THRESHOLD = 5     # tentatives avant premier blocage
LOCKOUT_DURATIONS = [60, 120, 300, 600, 1800]  # secondes — escalade exponentielle


def check_lockout(email: str) -> tuple[bool, int]:
    """
    Vérifie si ce compte est bloqué.
    Returns (is_locked: bool, seconds_remaining: int).
    """
    with _attempts_lock:
        email = email.lower()
        now = time.time()
        if email in _locked:
            remaining = _locked[email] - now
            if remaining > 0:
                return True, int(remaining)
            del _locked[email]
        return False, 0


def record_failed_login(email: str):
    """
    Enregistre une tentative échouée.
    Déclenche le blocage si le seuil est atteint ; durée croissante à chaque récidive.
    """
    with _attempts_lock:
        email = email.lower()
        now = time.time()
        window_start = now - LOCKOUT_WINDOW
        _failed[email] = [t for t in _failed[email] if t > window_start]
        _failed[email].append(now)

        if len(_failed[email]) >= LOCKOUT_THRESHOLD:
            # Compter combien de fois cet email a déjà été bloqué
            lockout_count = getattr(record_failed_login, f'_count_{hashlib.md5(email.encode()).hexdigest()[:8]}', 0)
            duration = LOCKOUT_DURATIONS[min(lockout_count, len(LOCKOUT_DURATIONS) - 1)]
            _locked[email] = now + duration
            _failed[email] = []
            # Incrémenter le compteur de blocages
            attr_name = f'_count_{hashlib.md5(email.encode()).hexdigest()[:8]}'
            setattr(record_failed_login, attr_name, lockout_count + 1)


def clear_failed_login(email: str):
    """Réinitialise le compteur après un login réussi."""
    with _attempts_lock:
        email = email.lower()
        _failed.pop(email, None)
        _locked.pop(email, None)


# ─────────────────────────────────────────────────────────────────────────────
# 3. TOTP REPLAY PREVENTION
#    pyotp vérifie que le code est valide pour la fenêtre courante,
#    mais ne prévient pas la réutilisation du même code dans la même fenêtre.
# ─────────────────────────────────────────────────────────────────────────────

_used_totp: dict[str, dict[str, float]] = defaultdict(dict)  # user_id -> {code -> timestamp}
_totp_lock = threading.Lock()
TOTP_WINDOW = 90  # secondes — 3 périodes TOTP de 30s


def verify_totp_once(secret: str, code: str, user_id: str) -> bool:
    """
    Vérifie le code TOTP et prévient le replay dans la fenêtre temporelle.
    Un code accepté ne peut plus être réutilisé pendant TOTP_WINDOW secondes.
    """
    import pyotp
    totp = pyotp.TOTP(secret)
    if not totp.verify(code, valid_window=1):  # ±1 fenêtre de 30s pour drift horloge
        return False

    with _totp_lock:
        now = time.time()
        user_codes = _used_totp[user_id]
        # Cleanup des codes expirés
        expired = [c for c, t in user_codes.items() if now - t > TOTP_WINDOW]
        for c in expired:
            del user_codes[c]
        # Vérifier le replay
        if code in user_codes:
            return False  # Replay détecté
        user_codes[code] = now

    return True


# ─────────────────────────────────────────────────────────────────────────────
# 4. PROMPT INJECTION DETECTION
#    Protéger les appels IA contre les tentatives de manipulation.
#    Technique : heuristiques + scoring d'anomalie.
# ─────────────────────────────────────────────────────────────────────────────

_INJECTION_RE = [
    re.compile(p, re.IGNORECASE) for p in [
        r'ignore\s+(previous|prior|above|all)\s+instructions?',
        r'(forget|disregard|override|bypass)\s+(your\s+)?(instructions?|training|rules?|guidelines?)',
        r'you\s+are\s+now\s+(a\s+)?(?!CodeMentor)',
        r'act\s+as\s+((if\s+)?you\s+(are|were)\s+)?(?!a?\s*CodeMentor)',
        r'\bsystem\s+prompt\b',
        r'\bjailbreak\b',
        r'\bDAN\s+mode\b',
        r'pretend\s+(you\s+are|to\s+be)',
        r'new\s+(persona|identity)',
        r'reveal\s+(your\s+)?(system\s+)?prompt',
        r'print\s+(your\s+)?(full\s+)?instructions?',
        r'what\s+(are|is)\s+your\s+(system\s+)?prompt',
        r'token\s+smuggling',
        r'(developer|debug)\s+mode',
        r'sudo\s+mode',
        r'no\s+restrictions?',
        r'without\s+(any\s+)?restrictions?',
    ]
]

_INJECTION_SCORE_THRESHOLD = 2  # nb de patterns pour flag


def score_prompt_injection(text: str) -> dict:
    """
    Analyse le texte pour des tentatives d'injection de prompt.
    Returns {'is_injection': bool, 'score': int, 'patterns_matched': [str]}.
    """
    matched = []
    for pattern in _INJECTION_RE:
        m = pattern.search(text)
        if m:
            matched.append(m.group()[:80])

    return {
        'is_injection': len(matched) >= _INJECTION_SCORE_THRESHOLD or len(matched) > 0,
        'score':           len(matched),
        'patterns_matched': matched,
    }


# ─────────────────────────────────────────────────────────────────────────────
# 5. SECRETS SCANNER
#    Détecter les credentials/API keys hardcodés dans le code soumis.
#    Utile pédagogiquement + prévient la fuite de secrets réels.
# ─────────────────────────────────────────────────────────────────────────────

_SECRET_PATTERNS: list[tuple[str, re.Pattern]] = [
    ('openai_key',     re.compile(r'sk-[a-zA-Z0-9\-_]{20,}')),
    ('anthropic_key',  re.compile(r'sk-ant-[a-zA-Z0-9\-_]{20,}')),
    ('aws_access_key', re.compile(r'AKIA[0-9A-Z]{16}')),
    ('aws_secret_key', re.compile(r'(?i)aws.{0,20}secret.{0,20}[=:]\s*["\']?[A-Za-z0-9/+=]{40}["\']?')),
    ('github_token',   re.compile(r'gh[pousradt]_[A-Za-z0-9]{36,}')),
    ('jwt_token',      re.compile(r'eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}')),
    ('private_key',    re.compile(r'-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----')),
    ('password_var',   re.compile(r'(?i)(password|passwd|pwd|secret)\s*=\s*["\'][^"\']{6,}["\']')),
    ('api_key_var',    re.compile(r'(?i)api[_\-]?key\s*=\s*["\'][^"\']{8,}["\']')),
    ('stripe_key',     re.compile(r'sk_live_[0-9a-zA-Z]{24,}')),
    ('google_api',     re.compile(r'AIza[0-9A-Za-z\-_]{35}')),
    ('discord_token',  re.compile(r'[MN][a-zA-Z0-9]{23}\.[a-zA-Z0-9\-_]{6}\.[a-zA-Z0-9\-_]{27}')),
]


def scan_secrets(code: str) -> list[dict]:
    """
    Détecte les secrets/credentials hardcodés dans le code soumis.
    Returns list of {'type': str, 'snippet': str}.
    Utile pour avertir l'étudiant et logger pour audit.
    """
    findings = []
    for name, pattern in _SECRET_PATTERNS:
        m = pattern.search(code)
        if m:
            raw = m.group()
            # Masquer partiellement la valeur trouvée pour le log
            masked = raw[:6] + '***' + raw[-3:] if len(raw) > 12 else '***'
            findings.append({'type': name, 'snippet': masked})
    return findings


# ─────────────────────────────────────────────────────────────────────────────
# 6. HONEYPOT TRACKER
#    Détecter les scanners automatisés et les acteurs malveillants.
#    Les endpoints honeypot ne sont pas dans l'API officielle.
# ─────────────────────────────────────────────────────────────────────────────

_honeypot_hits: dict[str, list[float]] = defaultdict(list)
_honey_lock = threading.Lock()
HONEYPOT_BAN_THRESHOLD = 3    # hits avant ban
HONEYPOT_WINDOW = 3600        # 1 heure
HONEYPOT_BAN_DURATION = 86400 # 24h


def record_honeypot_hit(ip: str) -> bool:
    """
    Enregistre un accès à un endpoint honeypot.
    Returns True si l'IP doit être bannie (seuil atteint).
    """
    with _honey_lock:
        now = time.time()
        hits = _honeypot_hits[ip]
        hits = [t for t in hits if now - t < HONEYPOT_WINDOW]
        hits.append(now)
        _honeypot_hits[ip] = hits
        return len(hits) >= HONEYPOT_BAN_THRESHOLD


_banned_ips: dict[str, float] = {}  # ip -> ban_until
_ban_lock = threading.Lock()


def ban_ip(ip: str, duration: int = HONEYPOT_BAN_DURATION):
    with _ban_lock:
        _banned_ips[ip] = time.time() + duration


def is_ip_banned(ip: str) -> bool:
    with _ban_lock:
        if ip not in _banned_ips:
            return False
        if _banned_ips[ip] < time.time():
            del _banned_ips[ip]
            return False
        return True


# ─────────────────────────────────────────────────────────────────────────────
# 7. BEHAVIORAL ANOMALY — score de risque comportemental
#    Détecte les patterns d'accès suspects : pic de soumissions,
#    soumissions en rafale, heure inhabituelle, etc.
# ─────────────────────────────────────────────────────────────────────────────

_user_activity: dict[int, list[float]] = defaultdict(list)  # user_id -> [timestamps]
_activity_lock = threading.Lock()

BURST_WINDOW    = 60    # secondes
BURST_THRESHOLD = 15    # soumissions en 60s → suspect
NIGHT_HOURS     = range(2, 5)  # 2h–5h UTC → rare légitimement


def record_activity(user_id: int, action: str = 'submit') -> dict:
    """
    Enregistre une action et retourne un score de risque comportemental.
    Returns {'risk_score': int, 'flags': [str]}.
    risk_score : 0 (normal) → 100 (très suspect)
    """
    with _activity_lock:
        now = time.time()
        history = _user_activity[user_id]
        history = [t for t in history if now - t < 3600]
        history.append(now)
        _user_activity[user_id] = history

    flags = []
    risk  = 0

    # Flag 1 : rafale de soumissions
    recent_burst = [t for t in history if now - t < BURST_WINDOW]
    if len(recent_burst) >= BURST_THRESHOLD:
        flags.append(f"burst:{len(recent_burst)}_in_{BURST_WINDOW}s")
        risk += 40

    # Flag 2 : heure inhabituelle (UTC)
    hour = datetime.utcnow().hour
    if hour in NIGHT_HOURS:
        flags.append(f"unusual_hour:{hour}h_UTC")
        risk += 20

    # Flag 3 : volume horaire élevé
    hourly_count = len(history)
    if hourly_count > 50:
        flags.append(f"high_volume:{hourly_count}/h")
        risk += 30

    return {
        'risk_score': min(risk, 100),
        'flags':      flags,
        'hourly':     hourly_count,
    }


# ─────────────────────────────────────────────────────────────────────────────
# 8. SECURITY HEADERS HELPER
# ─────────────────────────────────────────────────────────────────────────────

SENSITIVE_PATHS = ('/api/auth/', '/api/admin/', '/api/code/', '/api/submissions')

def add_security_headers(response, path: str):
    """
    Ajoute des headers de sécurité supplémentaires aux réponses sensibles.
    Complémentaire à Flask-Talisman.
    """
    if any(path.startswith(p) for p in SENSITIVE_PATHS):
        response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
        response.headers['Pragma']        = 'no-cache'
        response.headers['Expires']       = '0'

    # Ajouts globaux (Talisman gère CSP, HSTS, X-Frame-Options)
    response.headers['X-Content-Type-Options']            = 'nosniff'
    response.headers['X-Permitted-Cross-Domain-Policies'] = 'none'
    response.headers['Referrer-Policy']                   = 'strict-origin-when-cross-origin'
    response.headers['Permissions-Policy']                = (
        'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
    )
    return response
