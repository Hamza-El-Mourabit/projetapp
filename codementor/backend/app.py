import os
import io
import base64
import secrets
import re
import threading
from functools import wraps
from flask import Flask, request, jsonify
from flask_cors import CORS
from models import db, Student, Exercise, Submission, ChatMessage, Prompt, TPSession, TPEvent, AuditLog, PlagiarismFlag, ConversationAnalysis, CodeSnapshot, TPGuideSession, TPGuideMessage
from ai_service import generate_exercise, analyze_code, chat_response, evaluate_prompt, evaluate_qcm, analyze_conversation_quality, parse_tp_requirements, guide_tp_requirement, get_tp_hint, review_step_code
from tp_parser import extract_text_from_file
from qcm_data import ALL_BY_LANGUAGE, GENERAL, SUPPORTED_LANGUAGES, N_GENERAL, N_SPECIFIC
import random
from tracker import TPTracker
from datetime import datetime, timedelta, timezone
import bcrypt
import pyotp
import qrcode
from flask_jwt_extended import (
    JWTManager, create_access_token, create_refresh_token,
    jwt_required, get_jwt_identity, get_jwt, set_access_cookies, set_refresh_cookies,
    unset_jwt_cookies, get_csrf_token, decode_token,
)
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_talisman import Talisman
from sqlalchemy import text, inspect as sa_inspect
from dotenv import load_dotenv

# [D] Sandbox + [G] Plagiat
from sandbox import execute_code, analyze_code_security
from plagiarism import check_plagiarism
# [Security] All-in-one security module
from security import (
    is_blacklisted, blacklist_token,
    check_lockout, record_failed_login, clear_failed_login,
    verify_totp_once,
    score_prompt_injection,
    scan_secrets,
    record_honeypot_hit, ban_ip, is_ip_banned,
    record_activity,
    add_security_headers,
)

load_dotenv()

app = Flask(__name__)

# ── CORS ─────────────────────────────────────────────────────────────────────
_raw_origins = os.environ.get("ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:5173")
ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]
CORS(
    app,
    resources={r"/api/*": {"origins": ALLOWED_ORIGINS}},
    supports_credentials=True,
)

# ── JWT ──────────────────────────────────────────────────────────────────────
_jwt_secret = os.environ.get("JWT_SECRET_KEY")
if not _jwt_secret or len(_jwt_secret) < 32:
    raise RuntimeError(
        "JWT_SECRET_KEY env var is missing or too short (min 32 chars). "
        "Copy .env.example → .env and set a strong secret."
    )

app.config["JWT_SECRET_KEY"]              = _jwt_secret
app.config["JWT_TOKEN_LOCATION"]          = ["cookies"]
app.config["JWT_COOKIE_SECURE"]           = os.environ.get("FLASK_ENV") == "production"
app.config["JWT_ACCESS_COOKIE_PATH"]      = "/api/"
app.config["JWT_REFRESH_COOKIE_PATH"]     = "/api/auth/refresh"
app.config["JWT_COOKIE_CSRF_PROTECT"]     = True
# [E] Access token 15 min + refresh token 7 jours
app.config["JWT_ACCESS_TOKEN_EXPIRES"]    = timedelta(minutes=15)
app.config["JWT_REFRESH_TOKEN_EXPIRES"]   = timedelta(days=7)

jwt = JWTManager(app)


@jwt.token_in_blocklist_loader
def _check_token_revoked(jwt_header, jwt_payload):
    return is_blacklisted(jwt_payload.get("jti", ""))


# ── Rate limiting ────────────────────────────────────────────────────────────
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=["300 per day", "60 per hour"],
    storage_uri="memory://",
)

# ── Security headers (Talisman) ──────────────────────────────────────────────
_is_prod = os.environ.get("FLASK_ENV") == "production"
Talisman(
    app,
    force_https=_is_prod,
    strict_transport_security=_is_prod,
    content_security_policy={
        "default-src": "'self'",
        "script-src":  "'self'",
        "style-src":   "'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src":    "'self' https://fonts.gstatic.com",
        "img-src":     "'self' data:",
        "connect-src": "'self' " + " ".join(ALLOWED_ORIGINS),
    },
    content_security_policy_nonce_in=["script-src"],
)

# ── Database ─────────────────────────────────────────────────────────────────
app.config["SQLALCHEMY_DATABASE_URI"]        = os.environ.get("DATABASE_URL", "sqlite:///codementor.db")
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
db.init_app(app)

active_trackers = {}


# ─── Analyse de qualité en arrière-plan (Feature 1) ──────────────────────────

def _analyze_conversation_bg(student_id: int, message_text: str, context: str):
    """
    Lance l'analyse IA de la qualité du message en arrière-plan.
    Non-bloquant : le thread est daemon, les erreurs sont silencieuses.
    Ignore les messages trop courts pour être significatifs.
    """
    if len(message_text.strip()) < 15:
        return

    def run():
        with app.app_context():
            try:
                result = analyze_conversation_quality(message_text, context)
                analysis = ConversationAnalysis(
                    student_id=student_id,
                    message_text=message_text[:2000],
                    context=context,
                    quality_score=result.get('quality_score'),
                    clarity=result.get('clarity'),
                    specificity=result.get('specificity'),
                    contextualization=result.get('contextualization'),
                    structure=result.get('structure'),
                    strengths=result.get('strengths', []),
                    weaknesses=result.get('weaknesses', []),
                    suggestions=result.get('suggestions', []),
                )
                db.session.add(analysis)
                db.session.commit()
            except Exception:
                app.logger.exception("_analyze_conversation_bg failed (non-critical)")

    threading.Thread(target=run, daemon=True).start()

# ── Input validation helpers ─────────────────────────────────────────────────
EMAIL_RE       = re.compile(r"^[a-zA-Z0-9._%+\-]+@usms\.ac\.ma$", re.IGNORECASE)
ALLOWED_LANGUAGES = {"Python", "Java", "C++", "JavaScript", "C", "Go", "Rust"}
ALLOWED_LEVELS    = {"Débutant", "Intermédiaire", "Avancé"}


def validate_email(email: str) -> bool:
    return bool(email and EMAIL_RE.match(email))


def validate_password(pw: str) -> bool:
    return bool(pw and len(pw) >= 8)


def safe_str(val, max_len: int = 200) -> str:
    if not isinstance(val, str):
        return ""
    return val.strip()[:max_len]


def _err(msg: str, code: int):
    return jsonify({"error": msg, "code": code}), code


# ─── [E] Helpers MFA ─────────────────────────────────────────────────────────

def _generate_qr_base64(secret: str, email: str) -> str:
    """Génère un QR code TOTP et le retourne en base64 PNG."""
    issuer = os.environ.get("MFA_ISSUER", "CodeMentor-ENSABM")
    uri    = pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name=issuer)
    qr     = qrcode.QRCode(version=1, box_size=5, border=2)
    qr.add_data(uri)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    return base64.b64encode(buf.getvalue()).decode()


# ─── [E] RBAC decorator ──────────────────────────────────────────────────────

def roles_required(*roles: str):
    """
    Décorateur RBAC : bloque l'accès si l'utilisateur authentifié
    n'a pas l'un des rôles listés.
    Doit être placé APRÈS @jwt_required().
    """
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            student_id = get_jwt_identity()
            student    = Student.query.get(int(student_id))
            if not student or student.role not in roles:
                return _err("Accès refusé — rôle insuffisant", 403)
            return f(*args, **kwargs)
        return wrapper
    return decorator


# ─── [F] Audit logging ───────────────────────────────────────────────────────

def log_audit(action: str, status: str, user_id: int = None, details: dict = None):
    """
    Insère une entrée dans audit_logs de façon non-bloquante.
    Les erreurs d'écriture du log ne propagent jamais d'exception.
    """
    try:
        ip = request.remote_addr
        ua = (request.user_agent.string or "")[:512]
        entry = AuditLog(
            user_id=user_id,
            action=action,
            status=status,
            ip_address=ip,
            user_agent=ua,
            details=details,
        )
        db.session.add(entry)
        db.session.commit()
    except Exception:
        app.logger.exception("log_audit failed (non-critical)")


# ── DB create + migration ────────────────────────────────────────────────────

def _migrate_students_table():
    """
    Ajoute les nouvelles colonnes de sécurité à la table students existante.
    SQLite ne supporte pas IF NOT EXISTS sur ALTER TABLE — on vérifie via inspect.
    """
    try:
        inspector  = sa_inspect(db.engine)
        existing   = {c['name'] for c in inspector.get_columns('students')}
        migrations = {
            'role':        "ALTER TABLE students ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'student'",
            'mfa_secret':  "ALTER TABLE students ADD COLUMN mfa_secret VARCHAR(64)",
            'mfa_enabled': "ALTER TABLE students ADD COLUMN mfa_enabled BOOLEAN NOT NULL DEFAULT 0",
        }
        with db.engine.connect() as conn:
            for col, sql in migrations.items():
                if col not in existing:
                    conn.execute(text(sql))
                    conn.commit()
                    app.logger.info(f"[MIGRATE] Added column students.{col}")
    except Exception:
        app.logger.exception("[MIGRATE] students migration failed")


with app.app_context():
    db.create_all()
    _migrate_students_table()
    # Seed test student
    if not Student.query.filter_by(email="etudiant.test@usms.ac.ma").first():
        _seed_pw = os.environ.get("SEED_STUDENT_PASSWORD", secrets.token_urlsafe(16))
        hashed   = bcrypt.hashpw(_seed_pw.encode(), bcrypt.gensalt()).decode()
        s = Student(
            name="Étudiant USMS",
            email="etudiant.test@usms.ac.ma",
            password_hash=hashed,
            level="Débutant",
            role="student",
        )
        db.session.add(s)
        db.session.commit()
        if os.environ.get("FLASK_ENV") != "production":
            app.logger.warning(f"[SEED] etudiant.test@usms.ac.ma created with password: {_seed_pw}")


# ── Request / response hooks ─────────────────────────────────────────────────

@app.before_request
def _block_banned_ips():
    ip = request.remote_addr
    if ip and is_ip_banned(ip):
        log_audit('ip_blocked', 'blocked', details={'ip': ip})
        return _err("Accès refusé", 403)


@app.after_request
def _set_security_headers(response):
    return add_security_headers(response, request.path)


# ════════════════════════════════════════════════════════════════════════════
# [E] AUTH ROUTES
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/auth/register", methods=["POST"])
@limiter.limit("5 per minute")
def register():
    data     = request.get_json(silent=True) or {}
    email    = safe_str(data.get("email", ""), 120).lower()
    password = data.get("password", "")
    name     = safe_str(data.get("name", "Utilisateur"), 100)
    level    = safe_str(data.get("level", "Débutant"), 50)

    if not validate_email(email):
        log_audit('register', 'failure', details={'reason': 'invalid_email', 'email': email})
        return _err("L'email doit être un email institutionnel USMS (ex: prenom.nom@usms.ac.ma)", 400)
    if not validate_password(password):
        return _err("Le mot de passe doit contenir au moins 8 caractères", 400)
    if level not in ALLOWED_LEVELS:
        level = "Débutant"
    if Student.query.filter_by(email=email).first():
        return _err("Cet email est déjà utilisé", 409)

    hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    new_student = Student(email=email, password_hash=hashed, name=name, level=level, role='student')
    db.session.add(new_student)
    db.session.commit()
    log_audit('register', 'success', user_id=new_student.id, details={'email': email})
    return jsonify({"message": "Inscription réussie"}), 201


@app.route("/api/auth/login", methods=["POST"])
@limiter.limit("10 per minute")
def login():
    data     = request.get_json(silent=True) or {}
    email    = safe_str(data.get("email", ""), 120).lower()
    password = data.get("password", "")

    # [Security] Account lockout check
    locked, secs = check_lockout(email)
    if locked:
        log_audit('login', 'locked', details={'email': email, 'wait_seconds': secs})
        return _err(f"Compte temporairement bloqué. Réessayez dans {secs}s.", 429)

    student    = Student.query.filter_by(email=email).first()
    dummy_hash = "$2b$12$invalidhashusedfordummycheck000000000000000000000000000"
    check_hash = student.password_hash.encode() if student else dummy_hash.encode()
    valid      = bcrypt.checkpw(password.encode(), check_hash)

    if not student or not valid:
        record_failed_login(email)
        log_audit('login', 'failure', details={'email': email, 'reason': 'bad_credentials'})
        return _err("Email ou mot de passe incorrect", 401)

    clear_failed_login(email)

    # [E] Si MFA activé : retourner un token temporaire à usage unique (5 min)
    if student.mfa_enabled and student.mfa_secret:
        mfa_token = create_access_token(
            identity=str(student.id),
            additional_claims={"mfa_pending": True},
            expires_delta=timedelta(minutes=5),
        )
        log_audit('login', 'success', user_id=student.id, details={'mfa': 'pending'})
        return jsonify({"mfa_required": True, "mfa_token": mfa_token}), 200

    # Connexion directe (pas de MFA)
    access_token  = create_access_token(identity=str(student.id))
    refresh_token = create_refresh_token(identity=str(student.id))
    csrf_access   = get_csrf_token(access_token)
    csrf_refresh  = get_csrf_token(refresh_token)

    resp = jsonify({
        "message":           "Connexion réussie",
        "user":              student.to_dict(),
        "csrf_token":        csrf_access,
        "refresh_csrf_token": csrf_refresh,
    })
    set_access_cookies(resp, access_token)
    set_refresh_cookies(resp, refresh_token)
    log_audit('login', 'success', user_id=student.id, details={'mfa': 'none'})
    return resp, 200


@app.route("/api/auth/refresh", methods=["POST"])
@jwt_required(refresh=True)
def token_refresh():
    """[E] Renouvelle l'access token à partir du refresh token (cookie httpOnly)."""
    student_id = get_jwt_identity()
    student    = Student.query.get(int(student_id))
    if not student:
        return _err("Utilisateur introuvable", 404)

    new_access = create_access_token(identity=str(student.id))
    csrf_token = get_csrf_token(new_access)
    resp = jsonify({
        "message":    "Token rafraîchi",
        "csrf_token": csrf_token,
        "user":       student.to_dict(),
    })
    set_access_cookies(resp, new_access)
    return resp, 200


@app.route("/api/auth/logout", methods=["POST"])
def logout():
    try:
        from flask_jwt_extended import verify_jwt_in_request
        verify_jwt_in_request(optional=True)
        sid = get_jwt_identity()
        if sid:
            # [Security] Blacklist the token so it can't be reused after logout
            claims = get_jwt()
            jti = claims.get("jti")
            exp = claims.get("exp", 0)
            if jti:
                blacklist_token(jti, exp)
            log_audit('logout', 'success', user_id=int(sid))
    except Exception:
        pass
    resp = jsonify({"message": "Déconnexion réussie"})
    unset_jwt_cookies(resp)
    return resp, 200


@app.route("/api/auth/me", methods=["GET"])
@jwt_required()
def get_me():
    student = Student.query.get(int(get_jwt_identity()))
    if not student:
        return _err("Utilisateur introuvable", 404)
    return jsonify({"user": student.to_dict()}), 200


# ─── [E] MFA endpoints ───────────────────────────────────────────────────────

@app.route("/api/auth/mfa/setup", methods=["POST"])
@jwt_required()
@limiter.limit("10 per hour")
def mfa_setup():
    """Génère un secret TOTP et retourne le QR code (base64 PNG). Ne l'active pas encore."""
    try:
        student = Student.query.get(int(get_jwt_identity()))
        if not student:
            return _err("Utilisateur introuvable", 404)
        if student.mfa_enabled:
            return _err("MFA déjà activé — désactivez-le d'abord", 400)

        secret   = pyotp.random_base32()
        qr_b64   = _generate_qr_base64(secret, student.email)
        # Stocker le secret provisoirement (avant vérification)
        student.mfa_secret = secret
        db.session.commit()
        log_audit('mfa_setup', 'success', user_id=student.id)
        return jsonify({
            "secret":    secret,
            "qr_code":   f"data:image/png;base64,{qr_b64}",
            "message":   "Scannez le QR code avec votre application TOTP puis validez avec un code.",
        }), 200
    except Exception:
        app.logger.exception("mfa_setup failed")
        return _err("Erreur lors de la configuration MFA", 500)


@app.route("/api/auth/mfa/enable", methods=["POST"])
@jwt_required()
@limiter.limit("10 per hour")
def mfa_enable():
    """Active le MFA après vérification du premier code TOTP."""
    data = request.get_json(silent=True) or {}
    code = safe_str(data.get("totp_code", ""), 10)
    try:
        student = Student.query.get(int(get_jwt_identity()))
        if not student or not student.mfa_secret:
            return _err("Configurez d'abord le MFA via /mfa/setup", 400)
        if student.mfa_enabled:
            return _err("MFA déjà activé", 400)

        if not verify_totp_once(student.mfa_secret, code, str(student.id)):
            log_audit('mfa_enable', 'failure', user_id=student.id, details={'reason': 'bad_totp'})
            return _err("Code TOTP invalide", 401)

        student.mfa_enabled = True
        db.session.commit()
        log_audit('mfa_enable', 'success', user_id=student.id)
        return jsonify({"message": "MFA activé avec succès", "user": student.to_dict()}), 200
    except Exception:
        app.logger.exception("mfa_enable failed")
        return _err("Erreur lors de l'activation MFA", 500)


@app.route("/api/auth/mfa/disable", methods=["POST"])
@jwt_required()
@limiter.limit("5 per hour")
def mfa_disable():
    """Désactive le MFA après vérification d'un code TOTP valide."""
    data = request.get_json(silent=True) or {}
    code = safe_str(data.get("totp_code", ""), 10)
    try:
        student = Student.query.get(int(get_jwt_identity()))
        if not student or not student.mfa_enabled:
            return _err("MFA non activé", 400)

        if not verify_totp_once(student.mfa_secret, code, f"{student.id}_disable"):
            log_audit('mfa_disable', 'failure', user_id=student.id, details={'reason': 'bad_totp'})
            return _err("Code TOTP invalide", 401)

        student.mfa_enabled = False
        student.mfa_secret  = None
        db.session.commit()
        log_audit('mfa_disable', 'success', user_id=student.id)
        return jsonify({"message": "MFA désactivé", "user": student.to_dict()}), 200
    except Exception:
        app.logger.exception("mfa_disable failed")
        return _err("Erreur lors de la désactivation MFA", 500)


@app.route("/api/auth/mfa/complete", methods=["POST"])
@limiter.limit("10 per minute")
def mfa_complete():
    """
    Finalise la connexion MFA :
    - Vérifie le mfa_token temporaire (issu de /login)
    - Vérifie le code TOTP
    - Si OK : pose les cookies JWT réels (access + refresh)
    """
    data      = request.get_json(silent=True) or {}
    mfa_token = safe_str(data.get("mfa_token", ""), 1000)
    totp_code = safe_str(data.get("totp_code", ""), 10)

    if not mfa_token or not totp_code:
        return _err("mfa_token et totp_code requis", 400)
    try:
        decoded = decode_token(mfa_token)
    except Exception:
        return _err("Token MFA invalide ou expiré", 401)

    if not decoded.get("mfa_pending"):
        return _err("Token non valide pour la complétion MFA", 401)

    student_id = decoded.get("sub")
    student    = Student.query.get(int(student_id))
    if not student or not student.mfa_enabled or not student.mfa_secret:
        return _err("Compte introuvable ou MFA non configuré", 400)

    if not verify_totp_once(student.mfa_secret, totp_code, f"{student.id}_complete"):
        log_audit('mfa_complete', 'failure', user_id=student.id, details={'reason': 'bad_totp'})
        return _err("Code TOTP invalide", 401)

    access_token  = create_access_token(identity=str(student.id))
    refresh_token = create_refresh_token(identity=str(student.id))
    csrf_access   = get_csrf_token(access_token)
    csrf_refresh  = get_csrf_token(refresh_token)

    resp = jsonify({
        "message":            "Connexion MFA réussie",
        "user":               student.to_dict(),
        "csrf_token":         csrf_access,
        "refresh_csrf_token": csrf_refresh,
    })
    set_access_cookies(resp, access_token)
    set_refresh_cookies(resp, refresh_token)
    log_audit('mfa_complete', 'success', user_id=student.id)
    return resp, 200


# ════════════════════════════════════════════════════════════════════════════
# EXERCISES
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/exercises/generate", methods=["POST"])
@jwt_required()
@limiter.limit("20 per hour")
def api_generate_exercise():
    data     = request.get_json(silent=True) or {}
    language = safe_str(data.get("language", ""), 50)
    level    = safe_str(data.get("level", ""), 50)
    topic    = safe_str(data.get("topic", ""), 100)

    if language not in ALLOWED_LANGUAGES:
        return _err("Langage non supporté", 400)
    if level not in ALLOWED_LEVELS:
        return _err("Niveau invalide", 400)
    if not topic:
        return _err("Le sujet est requis", 400)

    # [Security] Prompt injection guard on topic field
    inj = score_prompt_injection(topic)
    if inj['is_injection']:
        log_audit('prompt_injection', 'blocked',
                  user_id=int(get_jwt_identity()),
                  details={'context': 'exercise_topic', 'score': inj['score']})
        return _err("Sujet refusé : contenu suspect détecté.", 400)

    try:
        ex_data = generate_exercise(language, level, topic)
        ex = Exercise(language=language, level=level, topic=topic, content=ex_data)
        db.session.add(ex)
        db.session.commit()
        return jsonify(ex.to_dict()), 201
    except Exception:
        app.logger.exception("generate_exercise failed")
        return _err("Erreur lors de la génération de l'exercice", 500)


@app.route("/api/exercises", methods=["GET"])
@jwt_required()
def api_get_exercises():
    try:
        lang  = request.args.get("language", "")
        level = request.args.get("level", "")
        limit = min(int(request.args.get("limit", 10)), 50)
        query = Exercise.query
        if lang and lang in ALLOWED_LANGUAGES:
            query = query.filter_by(language=lang)
        if level and level in ALLOWED_LEVELS:
            query = query.filter_by(level=level)
        exercises = query.order_by(Exercise.created_at.desc()).limit(limit).all()
        return jsonify([e.to_dict() for e in exercises]), 200
    except Exception:
        app.logger.exception("get_exercises failed")
        return _err("Erreur lors de la récupération des exercices", 500)


@app.route("/api/exercises/<int:id>", methods=["GET"])
@jwt_required()
def api_get_exercise(id):
    ex = Exercise.query.get_or_404(id)
    return jsonify(ex.to_dict()), 200


# ════════════════════════════════════════════════════════════════════════════
# SUBMISSIONS — avec vérification de plagiat [G]
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/submissions", methods=["POST"])
@jwt_required()
@limiter.limit("30 per hour")
def api_submit_code():
    data        = request.get_json(silent=True) or {}
    code        = data.get("code", "")
    language    = safe_str(data.get("language", ""), 50)
    exercise_id = data.get("exercise_id")

    if not isinstance(code, str) or not code.strip():
        return _err("Le code est requis", 400)
    if len(code) > 50_000:
        return _err("Le code dépasse la taille maximale autorisée (50 000 caractères)", 400)
    if language not in ALLOWED_LANGUAGES:
        return _err("Langage non supporté", 400)

    try:
        student_id = int(get_jwt_identity())

        # [Security] Secrets scanner — warn student, log for audit
        secret_hits = scan_secrets(code)
        if secret_hits:
            log_audit('secrets_detected', 'warning', user_id=student_id,
                      details={'types': [h['type'] for h in secret_hits], 'language': language})

        # [Security] Behavioral anomaly scoring
        risk = record_activity(student_id, 'submit')
        if risk['risk_score'] >= 60:
            log_audit('behavioral_anomaly', 'warning', user_id=student_id,
                      details=risk)

        ex         = Exercise.query.get(exercise_id)
        analysis   = analyze_code(code, language, ex)

        sub = Submission(
            student_id=student_id,
            exercise_id=exercise_id,
            code=code,
            feedback=analysis,
            score=analysis.get("score", 0),
        )
        db.session.add(sub)
        db.session.commit()

        # [F] Audit de la soumission
        log_audit(
            'submit', 'success',
            user_id=student_id,
            details={'exercise_id': exercise_id, 'language': language, 'score': sub.score},
        )

        # [G] Détection de plagiat en arrière-plan (non bloquant)
        try:
            existing_subs = (
                Submission.query
                .filter(
                    Submission.exercise_id == exercise_id,
                    Submission.student_id  != student_id,
                )
                .order_by(Submission.created_at.desc())
                .limit(100)
                .all()
            )
            existing = [(s.id, s.code) for s in existing_subs]
            flags    = check_plagiarism(code, sub.id, existing, language)

            if flags:
                for flag in flags:
                    pf = PlagiarismFlag(
                        submission_id=sub.id,
                        similar_to_id=flag['submission_id'],
                        similarity=flag['similarity'],
                        method=flag['method'],
                        detail=flag['detail'],
                    )
                    db.session.add(pf)
                db.session.commit()
                analysis['plagiarism_flags'] = len(flags)
                app.logger.warning(
                    f"[PLAGIARISM] {len(flags)} flag(s) for submission {sub.id} "
                    f"(student {student_id}, exercise {exercise_id})"
                )
        except Exception:
            app.logger.exception("plagiarism check failed (non-critical)")

        if secret_hits:
            analysis['security_warnings'] = [
                f"Secret détecté dans le code : {h['type']} ({h['snippet']}) — ne committez jamais de credentials !"
                for h in secret_hits
            ]
        return jsonify(analysis), 201
    except Exception:
        app.logger.exception("submit_code failed")
        return _err("Erreur lors de l'analyse du code", 500)


@app.route("/api/submissions", methods=["GET"])
@jwt_required()
def api_get_submissions():
    try:
        student_id = int(get_jwt_identity())
        limit = min(request.args.get("limit", 20, type=int), 100)
        subs = (
            Submission.query.filter_by(student_id=student_id)
            .order_by(Submission.created_at.desc())
            .limit(limit).all()
        )
        return jsonify([s.to_dict() for s in subs]), 200
    except Exception:
        app.logger.exception("get_submissions failed")
        return _err("Erreur lors de la récupération des soumissions", 500)


# ════════════════════════════════════════════════════════════════════════════
# [D] SANDBOX — exécution sécurisée du code
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/code/execute", methods=["POST"])
@jwt_required()
@limiter.limit("30 per hour")
def api_execute_code():
    data     = request.get_json(silent=True) or {}
    code     = data.get("code", "")
    language = safe_str(data.get("language", ""), 50)

    if not isinstance(code, str) or not code.strip():
        return _err("Le code est requis", 400)
    if len(code) > 10_000:
        return _err("Le code dépasse 10 000 caractères", 400)
    if language not in ALLOWED_LANGUAGES:
        return _err("Langage non supporté", 400)

    try:
        student_id = int(get_jwt_identity())
        result     = execute_code(code, language)

        if result.get('blocked'):
            log_audit(
                'exec_blocked', 'failure',
                user_id=student_id,
                details={'language': language, 'violations': result.get('violations', [])},
            )
        return jsonify(result), 200
    except Exception:
        app.logger.exception("execute_code failed")
        return _err("Erreur lors de l'exécution", 500)


@app.route("/api/code/analyze-security", methods=["POST"])
@jwt_required()
def api_analyze_security():
    """Analyse statique seule, sans exécution — pour feedback immédiat dans l'éditeur."""
    data     = request.get_json(silent=True) or {}
    code     = data.get("code", "")
    language = safe_str(data.get("language", ""), 50)

    if not isinstance(code, str) or not code.strip():
        return _err("Le code est requis", 400)
    if language not in ALLOWED_LANGUAGES:
        return _err("Langage non supporté", 400)
    try:
        result = analyze_code_security(code, language)
        return jsonify(result), 200
    except Exception:
        app.logger.exception("analyze_security failed")
        return _err("Erreur lors de l'analyse de sécurité", 500)


# ════════════════════════════════════════════════════════════════════════════
# CHAT
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/chat", methods=["POST"])
@jwt_required()
@limiter.limit("60 per hour")
def api_chat():
    data    = request.get_json(silent=True) or {}
    message = safe_str(data.get("message", ""), 4000)
    if not message:
        return _err("Le message ne peut pas être vide", 400)

    # [Security] Prompt injection guard
    inj = score_prompt_injection(message)
    if inj['is_injection']:
        student_id_check = get_jwt_identity()
        log_audit('prompt_injection', 'blocked',
                  user_id=int(student_id_check) if student_id_check else None,
                  details={'score': inj['score'], 'patterns': inj['patterns_matched']})
        return _err("Message refusé : tentative d'injection de prompt détectée.", 400)

    try:
        student_id = int(get_jwt_identity())
        user_msg   = ChatMessage(student_id=student_id, role="user", content=message)
        db.session.add(user_msg)

        student = Student.query.get(student_id)
        history = data.get("history", [])
        if not isinstance(history, list):
            history = []
        history = [
            {"role": h["role"], "content": str(h["content"])[:4000]}
            for h in history[-20:]
            if isinstance(h, dict) and h.get("role") in ("user", "assistant")
        ]
        response_text = chat_response(
            history + [{"role": "user", "content": message}],
            f"Level: {student.level if student else 'Unknown'}",
        )

        ai_msg = ChatMessage(student_id=student_id, role="assistant", content=response_text)
        db.session.add(ai_msg)
        db.session.commit()

        # Analyse passive de la qualité du prompt (Feature 1 — non-bloquant)
        msg_context = safe_str(data.get("context", "free_chat"), 50)
        if msg_context not in ("free_chat", "tp_exercise", "learning"):
            msg_context = "free_chat"
        _analyze_conversation_bg(student_id, message, msg_context)

        return jsonify({"response": response_text, "message_id": ai_msg.id}), 201
    except Exception:
        app.logger.exception("chat failed")
        return _err("Erreur lors de la génération de la réponse", 500)


@app.route("/api/chat/history", methods=["GET"])
@jwt_required()
def api_get_chat():
    try:
        student_id = int(get_jwt_identity())
        msgs = (
            ChatMessage.query.filter_by(student_id=student_id)
            .order_by(ChatMessage.created_at.asc()).limit(100).all()
        )
        return jsonify([m.to_dict() for m in msgs]), 200
    except Exception:
        app.logger.exception("get_chat failed")
        return _err("Erreur lors de la récupération de l'historique", 500)


@app.route("/api/chat/history", methods=["DELETE"])
@jwt_required()
def api_delete_chat():
    try:
        student_id = int(get_jwt_identity())
        ChatMessage.query.filter_by(student_id=student_id).delete()
        db.session.commit()
        return jsonify({"status": "deleted"}), 200
    except Exception:
        app.logger.exception("delete_chat failed")
        return _err("Erreur lors de la suppression de l'historique", 500)


# ════════════════════════════════════════════════════════════════════════════
# PROMPT LAB
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/prompts/evaluate", methods=["POST"])
@jwt_required()
@limiter.limit("30 per hour")
def api_evaluate_prompt():
    data        = request.get_json(silent=True) or {}
    prompt_text = safe_str(data.get("prompt_text", ""), 4000)
    title       = safe_str(data.get("title", "Sans titre"), 200)

    if not prompt_text:
        return _err("Le texte du prompt est requis", 400)
    try:
        eval_data = evaluate_prompt(prompt_text)
        p = Prompt(
            title=title,
            content=prompt_text,
            response=eval_data.get("response", ""),
            score=eval_data.get("quality_score", 0),
        )
        db.session.add(p)
        db.session.commit()
        return jsonify(eval_data), 201
    except Exception:
        app.logger.exception("evaluate_prompt failed")
        return _err("Erreur lors de l'évaluation du prompt", 500)


@app.route("/api/prompts", methods=["GET"])
@jwt_required()
def api_get_prompts():
    try:
        prompts = Prompt.query.order_by(Prompt.score.desc()).all()
        return jsonify([p.to_dict() for p in prompts]), 200
    except Exception:
        app.logger.exception("get_prompts failed")
        return _err("Erreur lors de la récupération des prompts", 500)


@app.route("/api/prompts/<int:id>", methods=["DELETE"])
@jwt_required()
def api_delete_prompt(id):
    try:
        p = Prompt.query.get_or_404(id)
        db.session.delete(p)
        db.session.commit()
        return jsonify({"status": "deleted"}), 200
    except Exception:
        app.logger.exception("delete_prompt failed")
        return _err("Erreur lors de la suppression du prompt", 500)


# ════════════════════════════════════════════════════════════════════════════
# TP TRACKER
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/tp/session/start", methods=["POST"])
@jwt_required()
def api_start_tp():
    data = request.get_json(silent=True) or {}
    try:
        student_id = int(get_jwt_identity())
        watch_path = safe_str(data.get("watch_path", "."), 512)
        session    = TPSession(student_id=student_id, status="active")
        db.session.add(session)
        db.session.commit()
        tracker = TPTracker(session.id, watch_path, db)
        tracker.set_app_context(app)
        tracker.start_tracking()
        active_trackers[session.id] = tracker
        return jsonify({"session_id": session.id, "started_at": session.start_time.isoformat()}), 201
    except Exception:
        app.logger.exception("start_tp failed")
        return _err("Erreur lors du démarrage de la session TP", 500)


@app.route("/api/tp/session/<int:session_id>/stop", methods=["POST"])
@jwt_required()
def api_stop_tp(session_id):
    try:
        if session_id in active_trackers:
            tracker  = active_trackers.pop(session_id)
            timeline = tracker.stop_tracking()
            patterns = tracker.detect_patterns()
        else:
            timeline, patterns = [], {}

        session = TPSession.query.get(session_id)
        if session:
            session.status   = "completed"
            session.end_time = datetime.utcnow()
            db.session.commit()
            dur = (session.end_time - session.start_time).total_seconds()
        else:
            dur = 0

        return jsonify({
            "timeline": timeline,
            "patterns": patterns,
            "stats":    {"events": len(timeline)},
            "duration": dur,
        }), 200
    except Exception:
        app.logger.exception("stop_tp failed")
        return _err("Erreur lors de l'arrêt de la session TP", 500)


@app.route("/api/tp/session/<int:session_id>/live", methods=["GET"])
@jwt_required()
def api_live_tp(session_id):
    try:
        if session_id in active_trackers:
            tracker = active_trackers[session_id]
            events  = tracker.build_timeline()
            return jsonify({"events": events, "stats": {"events": len(events)}, "is_running": True}), 200
        return jsonify({"events": [], "stats": {}, "is_running": False}), 200
    except Exception:
        app.logger.exception("live_tp failed")
        return _err("Erreur lors de la récupération des événements en direct", 500)


@app.route("/api/tp/session/<int:session_id>/event", methods=["POST"])
@jwt_required()
def api_tp_event(session_id):
    data = request.get_json(silent=True) or {}
    try:
        if session_id in active_trackers:
            event_type = safe_str(data.get("event_type", ""), 100)
            active_trackers[session_id].log_event(event_type, data.get("event_data"), source="manual")
        return jsonify({"status": "ok"}), 201
    except Exception:
        app.logger.exception("tp_event failed")
        return _err("Erreur lors de l'enregistrement de l'événement", 500)


@app.route("/api/tp/import", methods=["POST"])
@jwt_required()
def api_tp_import():
    data = request.get_json(silent=True) or {}
    try:
        session_id = data.get("session_id")
        if session_id in active_trackers:
            active_trackers[session_id].import_json_trace(data.get("json_data"))
            return jsonify(active_trackers[session_id].build_timeline()), 201
        return _err("Session non active", 400)
    except Exception:
        app.logger.exception("tp_import failed")
        return _err("Erreur lors de l'import de la trace", 500)


@app.route("/api/tp/session/<int:session_id>/timeline", methods=["GET"])
@jwt_required()
def api_tp_timeline(session_id):
    try:
        events  = TPEvent.query.filter_by(session_id=session_id).order_by(TPEvent.timestamp.asc()).all()
        heatmap = [0] * 24
        for e in events:
            heatmap[e.timestamp.hour] += 1
        mapped = [
            {"time": e.timestamp.isoformat(), "type": e.event_type, "data": e.event_data, "source": e.source}
            for e in events
        ]
        return jsonify({"timeline": mapped, "heatmap": heatmap, "patterns": {}}), 200
    except Exception:
        app.logger.exception("tp_timeline failed")
        return _err("Erreur lors de la récupération de la timeline", 500)


@app.route("/api/tp/sessions", methods=["GET"])
@jwt_required()
def api_tp_sessions():
    try:
        student_id = int(get_jwt_identity())
        sessions   = TPSession.query.filter_by(student_id=student_id).order_by(TPSession.start_time.desc()).all()
        res = []
        for s in sessions:
            events_count = TPEvent.query.filter_by(session_id=s.id).count()
            dur = 0
            if s.end_time and s.start_time:
                dur = (s.end_time - s.start_time).total_seconds()
            res.append({
                "id": s.id, "date": s.start_time.isoformat(),
                "duration": dur, "events_count": events_count, "status": s.status,
            })
        return jsonify(res), 200
    except Exception:
        app.logger.exception("tp_sessions failed")
        return _err("Erreur lors de la récupération des sessions", 500)


# ════════════════════════════════════════════════════════════════════════════
# ANALYTICS
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/analytics", methods=["GET"])
@jwt_required()
def api_analytics():
    try:
        student_id  = int(get_jwt_identity())
        subs        = Submission.query.filter_by(student_id=student_id).all()
        ex_count    = len(subs)
        scored      = [s for s in subs if s.score is not None]
        avg_score   = sum(s.score for s in scored) / max(1, len(scored))
        success_rate= len([s for s in scored if s.score >= 50]) / max(1, ex_count) * 100

        seven_days_ago = datetime.utcnow() - timedelta(days=7)
        recent_subs = (
            Submission.query.filter(
                Submission.student_id  == student_id,
                Submission.created_at >= seven_days_ago,
            ).order_by(Submission.created_at.asc()).all()
        )

        score_progression = [
            {"date": s.created_at.strftime("%m-%d"), "score": s.score or 0}
            for s in recent_subs
        ]

        exercises_per_day: dict = {}
        for s in recent_subs:
            d = s.created_at.strftime("%m-%d")
            exercises_per_day[d] = exercises_per_day.get(d, 0) + 1
        epd = [{"date": k, "count": v} for k, v in exercises_per_day.items()]

        topic_scores: dict = {}
        topic_counts: dict = {}
        for s in scored:
            ex = Exercise.query.get(s.exercise_id)
            if ex:
                topic_scores[ex.topic] = topic_scores.get(ex.topic, 0) + s.score
                topic_counts[ex.topic] = topic_counts.get(ex.topic, 0) + 1
        perf_topic = [
            {"topic": t, "score": int(topic_scores[t] / topic_counts[t])}
            for t in topic_scores
        ]

        chat_count  = ChatMessage.query.filter_by(student_id=student_id).count()
        tp_sessions = TPSession.query.filter_by(student_id=student_id).all()
        total_tp_time = sum(
            (s.end_time - s.start_time).total_seconds()
            for s in tp_sessions if s.end_time and s.start_time
        )

        return jsonify({
            "total_exercises":    ex_count,
            "success_rate":       int(success_rate),
            "avg_score":          int(avg_score),
            "exercises_per_day":  epd,
            "score_progression":  score_progression,
            "performance_by_topic": perf_topic,
            "total_chat_messages":  chat_count,
            "total_tp_sessions":    len(tp_sessions),
            "total_tp_time":        total_tp_time,
        }), 200
    except Exception:
        app.logger.exception("analytics failed")
        return _err("Erreur lors du calcul des analytics", 500)


# ════════════════════════════════════════════════════════════════════════════
# QCM
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/qcm/languages", methods=["GET"])
def api_qcm_languages():
    return jsonify({"languages": SUPPORTED_LANGUAGES}), 200


@app.route("/api/qcm/questions", methods=["GET"])
def api_qcm_questions():
    language = request.args.get("language", "").strip()
    if language not in SUPPORTED_LANGUAGES:
        return _err(f"Langage non supporté. Choisissez parmi : {', '.join(SUPPORTED_LANGUAGES)}", 400)

    seed = request.args.get("seed")
    rng  = random.Random(int(seed)) if seed else random.Random()

    general_pool  = rng.sample(GENERAL,                min(N_GENERAL,  len(GENERAL)))
    specific_pool = rng.sample(ALL_BY_LANGUAGE[language], min(N_SPECIFIC, len(ALL_BY_LANGUAGE[language])))
    questions     = general_pool + specific_pool
    rng.shuffle(questions)

    public = [
        {"id": q["id"], "language": q["language"], "level": q["level"],
         "question": q["question"], "options": q["options"], "correct": q["correct"]}
        for q in questions
    ]
    return jsonify({"questions": public, "total": len(public), "language": language}), 200


@app.route("/api/qcm/evaluate", methods=["POST"])
def api_qcm_evaluate():
    data        = request.get_json(silent=True) or {}
    answers_map = data.get("answers", {})
    language    = safe_str(data.get("language", ""), 50)

    if not isinstance(answers_map, dict) or not answers_map:
        return _err("Aucune réponse fournie", 400)

    all_questions = GENERAL + ALL_BY_LANGUAGE.get(language, [])
    q_by_id       = {str(q["id"]): q for q in all_questions}

    questions_answered, answers_list = [], []
    for qid, chosen in answers_map.items():
        q = q_by_id.get(str(qid))
        if q and isinstance(chosen, str) and chosen in ("A", "B", "C", "D"):
            questions_answered.append(q)
            answers_list.append(chosen)

    if not questions_answered:
        return _err("Aucune réponse valide trouvée", 400)

    result           = evaluate_qcm(answers_list, questions_answered)
    result["language"] = language

    from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity as _gji
    try:
        verify_jwt_in_request(optional=True)
        student_id = _gji()
        if student_id:
            student = Student.query.get(int(student_id))
            if student:
                student.level = result["level"]
                db.session.commit()
    except Exception:
        pass

    return jsonify(result), 200


# ════════════════════════════════════════════════════════════════════════════
# [E] [F] [G] ADMIN ROUTES
# Accès réservé : instructor + admin
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/admin/logs", methods=["GET"])
@jwt_required()
@roles_required('admin', 'instructor')
def api_admin_logs():
    """[F] Récupère les logs d'audit avec filtres et pagination."""
    try:
        page     = max(request.args.get('page',     1,  type=int), 1)
        per_page = min(request.args.get('per_page', 50, type=int), 200)
        action_f = request.args.get('action',  '')
        status_f = request.args.get('status',  '')
        user_f   = request.args.get('user_id', '', type=str)

        query = AuditLog.query
        if action_f:
            query = query.filter(AuditLog.action == action_f)
        if status_f:
            query = query.filter(AuditLog.status == status_f)
        if user_f.isdigit():
            query = query.filter(AuditLog.user_id == int(user_f))

        total = query.count()
        logs  = (
            query.order_by(AuditLog.timestamp.desc())
            .offset((page - 1) * per_page)
            .limit(per_page)
            .all()
        )
        return jsonify({
            'logs':     [l.to_dict() for l in logs],
            'total':    total,
            'page':     page,
            'per_page': per_page,
            'pages':    max((total + per_page - 1) // per_page, 1),
        }), 200
    except Exception:
        app.logger.exception("admin_logs failed")
        return _err("Erreur lors de la récupération des logs", 500)


@app.route("/api/admin/plagiarism", methods=["GET"])
@jwt_required()
@roles_required('admin', 'instructor')
def api_admin_plagiarism():
    """[G] Liste les signalements de plagiat (non-reviewés en premier)."""
    try:
        page        = max(request.args.get('page',     1,  type=int), 1)
        per_page    = min(request.args.get('per_page', 50, type=int), 200)
        reviewed_f  = request.args.get('reviewed', '')

        query = PlagiarismFlag.query
        if reviewed_f == 'false':
            query = query.filter(PlagiarismFlag.reviewed == False)
        elif reviewed_f == 'true':
            query = query.filter(PlagiarismFlag.reviewed == True)

        total = query.count()
        flags = (
            query.order_by(PlagiarismFlag.reviewed.asc(), PlagiarismFlag.similarity.desc())
            .offset((page - 1) * per_page)
            .limit(per_page)
            .all()
        )

        # Enrichir avec noms des étudiants
        enriched = []
        for f in flags:
            d = f.to_dict()
            sub_a = Submission.query.get(f.submission_id)
            sub_b = Submission.query.get(f.similar_to_id)
            if sub_a:
                st_a = Student.query.get(sub_a.student_id)
                d['student_a'] = st_a.name if st_a else None
            if sub_b:
                st_b = Student.query.get(sub_b.student_id)
                d['student_b'] = st_b.name if st_b else None
            enriched.append(d)

        return jsonify({
            'flags':    enriched,
            'total':    total,
            'page':     page,
            'per_page': per_page,
            'pages':    max((total + per_page - 1) // per_page, 1),
        }), 200
    except Exception:
        app.logger.exception("admin_plagiarism failed")
        return _err("Erreur lors de la récupération des signalements", 500)


@app.route("/api/admin/plagiarism/<int:flag_id>/review", methods=["POST"])
@jwt_required()
@roles_required('admin', 'instructor')
def api_admin_plagiarism_review(flag_id):
    """[G] Marque un signalement comme reviewé par un instructeur."""
    try:
        flag = PlagiarismFlag.query.get_or_404(flag_id)
        flag.reviewed = True
        db.session.commit()
        log_audit('plagiarism_review', 'success', user_id=int(get_jwt_identity()), details={'flag_id': flag_id})
        return jsonify({"message": "Signalement marqué comme reviewé", "flag": flag.to_dict()}), 200
    except Exception:
        app.logger.exception("admin_plagiarism_review failed")
        return _err("Erreur lors de la mise à jour", 500)


@app.route("/api/admin/users", methods=["GET"])
@jwt_required()
@roles_required('admin', 'instructor')
def api_admin_users():
    """Liste tous les utilisateurs avec leurs statistiques globales."""
    try:
        users = Student.query.order_by(Student.created_at.desc()).all()
        result = []
        for u in users:
            subs        = Submission.query.filter_by(student_id=u.id).all()
            scored      = [s for s in subs if s.score is not None]
            avg_score   = int(sum(s.score for s in scored) / max(1, len(scored))) if scored else 0
            analyses_ct = ConversationAnalysis.query.filter_by(student_id=u.id).count()
            snapshots_ct= CodeSnapshot.query.filter_by(student_id=u.id).count()
            tp_sessions = TPSession.query.filter_by(student_id=u.id).count()
            d = u.to_dict()
            d['stats'] = {
                'submissions':  len(subs),
                'avg_score':    avg_score,
                'analyses':     analyses_ct,
                'snapshots':    snapshots_ct,
                'tp_sessions':  tp_sessions,
            }
            result.append(d)
        return jsonify(result), 200
    except Exception:
        app.logger.exception("admin_users failed")
        return _err("Erreur lors de la récupération des utilisateurs", 500)


@app.route("/api/admin/student/<int:student_id>/overview", methods=["GET"])
@jwt_required()
@roles_required('admin', 'instructor')
def api_admin_student_overview(student_id):
    """Vue complète d'un étudiant : soumissions, analyses de prompts, sessions TP."""
    try:
        student = Student.query.get_or_404(student_id)

        # Dernières soumissions
        subs = (
            Submission.query.filter_by(student_id=student_id)
            .order_by(Submission.created_at.desc()).limit(10).all()
        )
        subs_data = []
        for s in subs:
            ex = Exercise.query.get(s.exercise_id)
            subs_data.append({
                **s.to_dict(),
                'topic': ex.topic if ex else None,
                'language': ex.language if ex else None,
            })

        # Analyses de prompts (progression de qualité)
        analyses = (
            ConversationAnalysis.query.filter_by(student_id=student_id)
            .filter(ConversationAnalysis.quality_score.isnot(None))
            .order_by(ConversationAnalysis.created_at.asc())
            .all()
        )
        prompt_progression = [
            {'date': a.created_at.strftime('%Y-%m-%d'), 'score': a.quality_score, 'context': a.context}
            for a in analyses
        ]

        # Sessions TP
        tp_sessions = (
            TPSession.query.filter_by(student_id=student_id)
            .order_by(TPSession.start_time.desc()).limit(5).all()
        )

        # Stats code snapshots
        total_snaps  = CodeSnapshot.query.filter_by(student_id=student_id).count()
        paste_snaps  = CodeSnapshot.query.filter_by(student_id=student_id, is_paste=True).count()
        paste_ratio  = round(paste_snaps / max(1, total_snaps) * 100)

        return jsonify({
            'student':           student.to_dict(),
            'submissions':       subs_data,
            'prompt_progression': prompt_progression,
            'tp_sessions':       [s.to_dict() for s in tp_sessions],
            'snapshot_stats':    {
                'total':       total_snaps,
                'paste_count': paste_snaps,
                'paste_ratio': paste_ratio,
            },
        }), 200
    except Exception:
        app.logger.exception("admin_student_overview failed")
        return _err("Erreur lors de la récupération du profil étudiant", 500)


@app.route("/api/admin/users/<int:user_id>/role", methods=["PATCH"])
@jwt_required()
@roles_required('admin')
def api_admin_set_role(user_id):
    """Modifie le rôle d'un utilisateur (admin uniquement)."""
    data     = request.get_json(silent=True) or {}
    new_role = safe_str(data.get("role", ""), 20)
    if new_role not in ('student', 'instructor', 'admin'):
        return _err("Rôle invalide (student | instructor | admin)", 400)
    try:
        user = Student.query.get_or_404(user_id)
        old_role  = user.role
        user.role = new_role
        db.session.commit()
        log_audit(
            'role_change', 'success',
            user_id=int(get_jwt_identity()),
            details={'target_id': user_id, 'old_role': old_role, 'new_role': new_role},
        )
        return jsonify({"message": f"Rôle mis à jour : {new_role}", "user": user.to_dict()}), 200
    except Exception:
        app.logger.exception("admin_set_role failed")
        return _err("Erreur lors de la mise à jour du rôle", 500)


# ════════════════════════════════════════════════════════════════════════════
# [Security] HONEYPOT ENDPOINTS — never advertised, trigger IP ban on access
# ════════════════════════════════════════════════════════════════════════════

def _honeypot_response():
    ip = request.remote_addr or "unknown"
    should_ban = record_honeypot_hit(ip)
    log_audit('honeypot_hit', 'alert', details={'ip': ip, 'path': request.path, 'banned': should_ban})
    if should_ban:
        ban_ip(ip)
    return jsonify({"error": "Not found"}), 404


@app.route("/api/v1/admin/debug",   methods=["GET", "POST"])
@app.route("/api/v1/admin/config",  methods=["GET", "POST"])
@app.route("/api/internal/metrics", methods=["GET"])
@app.route("/.env",                 methods=["GET"])
@app.route("/wp-admin",             methods=["GET"])
@app.route("/phpmyadmin",           methods=["GET"])
def honeypot():
    return _honeypot_response()


# ════════════════════════════════════════════════════════════════════════════
# [Security] ADMIN SECURITY STATS
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/admin/security/stats", methods=["GET"])
@jwt_required()
@roles_required('admin')
def api_security_stats():
    """Vue d'ensemble de la posture de sécurité en temps réel."""
    from security import (
        _blacklist, _locked, _banned_ips, _honeypot_hits,
    )
    import time
    now = time.time()
    return jsonify({
        "jwt_blacklisted_tokens": len(_blacklist),
        "locked_accounts":        len(_locked),
        "banned_ips":             len({ip for ip, exp in _banned_ips.items() if exp > now}),
        "honeypot_unique_ips":    len(_honeypot_hits),
        "timestamp":              datetime.utcnow().isoformat(),
    }), 200


# ════════════════════════════════════════════════════════════════════════════
# ASSISTANT TP PÉDAGOGIQUE PAS-À-PAS
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/tp-guide/upload", methods=["POST"])
@jwt_required()
@limiter.limit("10 per hour")
def api_tp_guide_upload():
    """
    Upload d'un fichier TP (PDF / DOCX / TXT).
    Extrait le texte, GPT-4o analyse les exigences, démarre la session guidée.
    """
    try:
        student_id = int(get_jwt_identity())

        # ── Cas 1 : fichier uploadé (multipart/form-data) ───────────────
        if 'file' in request.files:
            f = request.files['file']
            filename = f.filename or 'tp.txt'
            if len(filename) > 200:
                return _err("Nom de fichier trop long", 400)

            file_bytes = f.read()
            if len(file_bytes) > 5_000_000:   # 5 Mo max
                return _err("Fichier trop volumineux (max 5 Mo)", 400)

            try:
                tp_content = extract_text_from_file(file_bytes, filename)
            except ValueError as e:
                return _err(str(e), 400)

            tp_title = request.form.get('tp_title', '') or filename.rsplit('.', 1)[0]

        # ── Cas 2 : texte collé (JSON) ──────────────────────────────────
        else:
            data       = request.get_json(silent=True) or {}
            tp_content = safe_str(data.get("tp_content", ""), 10000)
            tp_title   = safe_str(data.get("tp_title", "TP"), 200)

        if len(tp_content.strip()) < 30:
            return _err("Contenu du TP trop court ou illisible", 400)

        # GPT-4o analyse le contenu et extrait les exigences
        parsed = parse_tp_requirements(tp_content)

        session = TPGuideSession(
            student_id=student_id,
            tp_title=parsed.get("title") or safe_str(tp_title, 200),
            tp_content=tp_content,
            steps=parsed.get("requirements", []),
            current_step=0,
            status="active",
        )
        db.session.add(session)
        db.session.commit()

        # Message d'accueil automatique avec présentation du TP
        reqs = session.steps or []
        if reqs:
            first = reqs[0]
            notions = '\n'.join(f"• {c}" for c in first.get('what_to_understand', []))
            welcome = (
                f"J'ai lu ton fichier TP : **{session.tp_title}**\n\n"
                f"**Objectif :** {parsed.get('objective', '')}\n\n"
                f"J'ai identifié **{len(reqs)} tâche(s)** à accomplir.\n\n"
                f"---\n"
                f"**Tâche 1 — {first.get('title', '')}**\n\n"
                f"_{first.get('task', '')}_\n\n"
                f"Pour réussir cette tâche, tu vas avoir besoin de comprendre :\n{notions}\n\n"
                f"Dis-moi ce que tu comprends déjà de ce qui t'est demandé."
            )
            db.session.add(TPGuideMessage(
                session_id=session.id, step_index=0,
                role="assistant", content=welcome,
            ))
            db.session.commit()

        return jsonify(session.to_dict()), 201
    except Exception as e:
        app.logger.exception("tp_guide_upload failed")
        return _err(f"Erreur lors de l'analyse du TP : {str(e)}", 500)


@app.route("/api/tp-guide/<int:session_id>", methods=["GET"])
@jwt_required()
def api_tp_guide_get(session_id):
    """Retourne la session et l'historique des messages de l'étape courante."""
    try:
        student_id = int(get_jwt_identity())
        session    = TPGuideSession.query.filter_by(id=session_id, student_id=student_id).first()
        if not session:
            return _err("Session introuvable", 404)

        messages = (
            TPGuideMessage.query
            .filter_by(session_id=session_id, step_index=session.current_step)
            .order_by(TPGuideMessage.created_at.asc())
            .all()
        )
        return jsonify({
            "session":  session.to_dict(),
            "messages": [m.to_dict() for m in messages],
        }), 200
    except Exception:
        app.logger.exception("tp_guide_get failed")
        return _err("Erreur lors de la récupération de la session", 500)


@app.route("/api/tp-guide/<int:session_id>/message", methods=["POST"])
@jwt_required()
@limiter.limit("60 per hour")
def api_tp_guide_message(session_id):
    """
    L'étudiant envoie un message.
    GPT répond en guidant sans donner la solution (méthode socratique).
    """
    data    = request.get_json(silent=True) or {}
    content = safe_str(data.get("message", ""), 2000)
    if not content.strip():
        return _err("Message vide", 400)

    try:
        student_id = int(get_jwt_identity())
        session    = TPGuideSession.query.filter_by(id=session_id, student_id=student_id).first()
        if not session or not session.steps:
            return _err("Session introuvable ou TP sans étapes", 404)

        # Sauvegarder le message de l'étudiant
        user_msg = TPGuideMessage(
            session_id=session_id,
            step_index=session.current_step,
            role="user",
            content=content,
        )
        db.session.add(user_msg)
        db.session.flush()

        # Récupérer l'historique pour le contexte GPT
        history = (
            TPGuideMessage.query
            .filter_by(session_id=session_id, step_index=session.current_step)
            .filter(TPGuideMessage.role.in_(["user", "assistant"]))
            .order_by(TPGuideMessage.created_at.asc())
            .limit(20).all()
        )

        current_step = session.steps[session.current_step]
        response_text = guide_tp_requirement(
            current_step,
            content,
            [{"role": m.role, "content": m.content} for m in history],
        )

        ai_msg = TPGuideMessage(
            session_id=session_id,
            step_index=session.current_step,
            role="assistant",
            content=response_text,
        )
        db.session.add(ai_msg)
        db.session.commit()

        # Analyse passive de la qualité du prompt de l'étudiant
        _analyze_conversation_bg(student_id, content, "tp_guide")

        return jsonify({"response": response_text, "message_id": ai_msg.id}), 201
    except Exception:
        app.logger.exception("tp_guide_message failed")
        return _err("Erreur lors de la réponse guidée", 500)


@app.route("/api/tp-guide/<int:session_id>/hint", methods=["POST"])
@jwt_required()
@limiter.limit("30 per hour")
def api_tp_guide_hint(session_id):
    """
    Retourne un hint pré-généré pour l'étape courante.
    hint_level : 1 (léger), 2 (moyen), 3 (avancé).
    Si les hints pré-générés sont absents, appelle l'IA en fallback.
    """
    data       = request.get_json(silent=True) or {}
    hint_level = max(1, min(3, int(data.get("hint_level", 1))))

    try:
        student_id = int(get_jwt_identity())
        session    = TPGuideSession.query.filter_by(id=session_id, student_id=student_id).first()
        if not session or not session.steps:
            return _err("Session introuvable", 404)

        current_step = session.steps[session.current_step]
        # Use pre-generated hints when available, fall back to AI
        prebuilt = (current_step.get("hints") or {}).get(str(hint_level))
        hint_text = prebuilt if prebuilt else get_tp_hint(current_step, hint_level)

        hint_msg = TPGuideMessage(
            session_id=session_id,
            step_index=session.current_step,
            role="hint",
            content=hint_text,
        )
        db.session.add(hint_msg)
        db.session.commit()

        return jsonify({
            "hint":       hint_text,
            "hint_level": hint_level,
            "message_id": hint_msg.id,
        }), 200
    except Exception:
        app.logger.exception("tp_guide_hint failed")
        return _err("Erreur lors de la génération du hint", 500)


@app.route("/api/tp-guide/<int:session_id>/step/<int:step_idx>/review", methods=["POST"])
@jwt_required()
@limiter.limit("30 per hour")
def api_tp_guide_review(session_id, step_idx):
    """
    Analyse le code soumis pour une étape et retourne un feedback pédagogique.
    """
    data     = request.get_json(silent=True) or {}
    code     = (data.get("code") or "").strip()
    language = (data.get("language") or "python").strip()
    output   = (data.get("output") or "").strip()

    if not code:
        return _err("Aucun code à analyser", 400)

    try:
        student_id = int(get_jwt_identity())
        session    = TPGuideSession.query.filter_by(id=session_id, student_id=student_id).first()
        if not session or not session.steps:
            return _err("Session introuvable", 404)
        if step_idx < 0 or step_idx >= len(session.steps):
            return _err("Étape invalide", 400)

        step_req = session.steps[step_idx]
        result   = review_step_code(step_req, code, language, output)
        return jsonify(result), 200
    except Exception:
        app.logger.exception("tp_guide_review failed")
        return _err("Erreur lors de la revue du code", 500)


@app.route("/api/tp-guide/<int:session_id>/next-step", methods=["POST"])
@jwt_required()
def api_tp_guide_next(session_id):
    """Passe à l'étape suivante. Envoie automatiquement un message d'introduction."""
    try:
        student_id = int(get_jwt_identity())
        session    = TPGuideSession.query.filter_by(id=session_id, student_id=student_id).first()
        if not session or not session.steps:
            return _err("Session introuvable", 404)

        next_idx = session.current_step + 1

        if next_idx >= len(session.steps):
            session.status = "completed"
            db.session.commit()
            return jsonify({"completed": True, "message": "Félicitations ! Tu as terminé toutes les étapes du TP."}), 200

        session.current_step = next_idx
        db.session.commit()

        next_req = session.steps[next_idx]
        notions  = '\n'.join(f"• {c}" for c in next_req.get('what_to_understand', []))
        intro = (
            f"Parfait ! Tâche {next_idx + 1} : **{next_req.get('title', '')}**\n\n"
            f"_{next_req.get('task', '')}_\n\n"
            f"Pour y arriver, il faut comprendre :\n{notions}\n\n"
            "Qu'est-ce que tu comprends déjà de cette tâche ?"
        )
        # Keep old variable name for compatibility
        next_step = next_req
        intro_msg = TPGuideMessage(
            session_id=session_id,
            step_index=next_idx,
            role="assistant",
            content=intro,
        )
        db.session.add(intro_msg)
        db.session.commit()

        return jsonify({
            "completed":   False,
            "current_step": next_idx,
            "step":         next_step,
            "intro":        intro,
        }), 200
    except Exception:
        app.logger.exception("tp_guide_next failed")
        return _err("Erreur lors du passage à l'étape suivante", 500)


@app.route("/api/tp-guide/sessions", methods=["GET"])
@jwt_required()
def api_tp_guide_sessions():
    """Liste les sessions de guidage de l'étudiant connecté."""
    try:
        student_id = int(get_jwt_identity())
        sessions   = (
            TPGuideSession.query
            .filter_by(student_id=student_id)
            .order_by(TPGuideSession.created_at.desc())
            .limit(20).all()
        )
        return jsonify([s.to_dict() for s in sessions]), 200
    except Exception:
        app.logger.exception("tp_guide_sessions failed")
        return _err("Erreur", 500)


# ════════════════════════════════════════════════════════════════════════════
# FEATURE 1 — Analyses conversationnelles passives
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/conversations/analyses", methods=["GET"])
@jwt_required()
def api_get_conversation_analyses():
    """Retourne les analyses de qualité des conversations de l'étudiant connecté."""
    try:
        student_id = int(get_jwt_identity())
        limit = min(request.args.get("limit", 20, type=int), 100)
        analyses = (
            ConversationAnalysis.query
            .filter_by(student_id=student_id)
            .filter(ConversationAnalysis.quality_score.isnot(None))
            .order_by(ConversationAnalysis.created_at.desc())
            .limit(limit).all()
        )
        return jsonify([a.to_dict() for a in analyses]), 200
    except Exception:
        app.logger.exception("get_conversation_analyses failed")
        return _err("Erreur lors de la récupération des analyses", 500)


# ════════════════════════════════════════════════════════════════════════════
# FEATURE 2 — Progression mensuelle des prompts
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/analytics/prompt-progress", methods=["GET"])
@jwt_required()
def api_prompt_progress():
    """Agrège les scores de qualité par mois et calcule la progression."""
    try:
        student_id = int(get_jwt_identity())
        analyses = (
            ConversationAnalysis.query
            .filter_by(student_id=student_id)
            .filter(ConversationAnalysis.quality_score.isnot(None))
            .order_by(ConversationAnalysis.created_at.asc())
            .all()
        )

        monthly: dict = {}
        for a in analyses:
            key = a.created_at.strftime("%Y-%m")
            if key not in monthly:
                monthly[key] = {'all': [], 'free_chat': [], 'tp_exercise': [], 'learning': []}
            monthly[key]['all'].append(a.quality_score)
            if a.context in monthly[key]:
                monthly[key][a.context].append(a.quality_score)

        result = []
        prev_avg = None
        for month in sorted(monthly.keys()):
            data = monthly[month]
            avg = int(sum(data['all']) / len(data['all'])) if data['all'] else 0
            delta = avg - prev_avg if prev_avg is not None else 0
            prev_avg = avg
            by_ctx = {}
            for ctx in ('free_chat', 'tp_exercise', 'learning'):
                scores = data[ctx]
                by_ctx[ctx] = int(sum(scores) / len(scores)) if scores else None
            result.append({
                'month':      month,
                'avg_score':  avg,
                'delta':      delta,
                'count':      len(data['all']),
                'by_context': by_ctx,
            })

        # Paliers de badges
        BADGES = [
            {'threshold': 30, 'name': 'Débutant IA',     'icon': '🌱'},
            {'threshold': 50, 'name': 'Communicateur IA', 'icon': '💬'},
            {'threshold': 70, 'name': 'Prompt Craftsman', 'icon': '⚡'},
            {'threshold': 85, 'name': 'Prompt Expert',    'icon': '🏆'},
            {'threshold': 95, 'name': 'Prompt Master',    'icon': '🔮'},
        ]
        last_avg = result[-1]['avg_score'] if result else 0
        earned   = [b for b in BADGES if last_avg >= b['threshold']]

        return jsonify({
            'monthly_progress': result,
            'badges':           earned,
            'total_analyses':   len(analyses),
            'overall_avg':      last_avg,
        }), 200
    except Exception:
        app.logger.exception("prompt_progress failed")
        return _err("Erreur lors du calcul de la progression", 500)


# ════════════════════════════════════════════════════════════════════════════
# FEATURE 3 — Snapshots de code + Timeline Admin
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/code/snapshot", methods=["POST"])
@jwt_required()
@limiter.limit("500 per hour")
def api_code_snapshot():
    """Enregistre un snapshot du code de l'éditeur (toutes les 10s côté client)."""
    data = request.get_json(silent=True) or {}
    try:
        student_id = int(get_jwt_identity())
        code = data.get("code_snapshot", "")
        if not isinstance(code, str):
            code = ""
        if len(code) > 100_000:
            return _err("Snapshot trop volumineux (max 100 000 chars)", 400)

        raw_output = data.get("execution_output")
        exec_out   = str(raw_output)[:5000] if raw_output is not None else None
        exec_ok    = bool(data.get("execution_success")) if raw_output is not None else None

        snap = CodeSnapshot(
            student_id=student_id,
            exercise_id=data.get("exercise_id"),
            code_snapshot=code,
            lines_added=max(0, int(data.get("lines_added", 0))),
            lines_removed=max(0, int(data.get("lines_removed", 0))),
            char_delta=int(data.get("char_delta", 0)),
            is_paste=bool(data.get("is_paste", False)),
            total_chars=len(code),
            execution_output=exec_out,
            execution_success=exec_ok,
        )
        db.session.add(snap)
        db.session.commit()
        return jsonify({"id": snap.id}), 201
    except Exception:
        app.logger.exception("code_snapshot failed")
        return _err("Erreur lors de l'enregistrement du snapshot", 500)


@app.route("/api/admin/timeline/students", methods=["GET"])
@jwt_required()
@roles_required('admin', 'instructor')
def api_admin_timeline_students():
    """Liste les étudiants ayant des snapshots, avec détail de chaque exercice."""
    try:
        rows = (
            db.session.query(CodeSnapshot.student_id, CodeSnapshot.exercise_id)
            .distinct()
            .all()
        )
        students_map: dict = {}
        for sid, eid in rows:
            if sid not in students_map:
                st = Student.query.get(sid)
                snap_count = CodeSnapshot.query.filter_by(student_id=sid).count()
                paste_count = CodeSnapshot.query.filter_by(student_id=sid, is_paste=True).count()
                students_map[sid] = {
                    'student':      st.to_dict() if st else {'id': sid, 'name': f'Étudiant #{sid}'},
                    'exercises':    [],
                    'total_snaps':  snap_count,
                    'paste_ratio':  round(paste_count / max(1, snap_count) * 100),
                }
            if eid is not None:
                # Vérifier que cet exercice n'est pas déjà dans la liste
                existing_ids = [e['id'] for e in students_map[sid]['exercises']]
                if eid not in existing_ids:
                    ex = Exercise.query.get(eid)
                    students_map[sid]['exercises'].append({
                        'id':       eid,
                        'topic':    ex.topic    if ex else f'Exercice #{eid}',
                        'language': ex.language if ex else '—',
                        'level':    ex.level    if ex else '—',
                    })
        return jsonify(list(students_map.values())), 200
    except Exception:
        app.logger.exception("admin_timeline_students failed")
        return _err("Erreur lors de la récupération des étudiants", 500)


@app.route("/api/admin/timeline/<int:student_id>", methods=["GET"])
@jwt_required()
@roles_required('admin', 'instructor')
def api_admin_timeline(student_id):
    """
    Timeline de code complète d'un étudiant.
    Calcule : ratio code tapé / collé, vitesse de frappe, gaps d'inactivité.
    """
    try:
        exercise_id = request.args.get("exercise_id", type=int)
        query = CodeSnapshot.query.filter_by(student_id=student_id)
        if exercise_id is not None:
            query = query.filter_by(exercise_id=exercise_id)
        snapshots = query.order_by(CodeSnapshot.timestamp.asc()).all()

        if not snapshots:
            return jsonify({'snapshots': [], 'metrics': {}}), 200

        # Calcul des métriques globales
        typed_chars  = sum(s.char_delta for s in snapshots if not s.is_paste and s.char_delta > 0)
        pasted_chars = sum(s.char_delta for s in snapshots if s.is_paste     and s.char_delta > 0)
        total_delta  = max(1, typed_chars + pasted_chars)

        start_ts  = snapshots[0].timestamp
        end_ts    = snapshots[-1].timestamp
        total_sec = max(1, int((end_ts - start_ts).total_seconds()))

        # Détection des périodes d'inactivité (gap > 2 minutes entre deux snapshots)
        gaps = []
        for i in range(1, len(snapshots)):
            d = (snapshots[i].timestamp - snapshots[i - 1].timestamp).total_seconds()
            if d > 120:
                gaps.append({
                    'start':         snapshots[i - 1].timestamp.isoformat(),
                    'duration_secs': int(d),
                })

        metrics = {
            'total_seconds':   total_sec,
            'manual_ratio':    round((typed_chars  / total_delta) * 100),
            'paste_ratio':     round((pasted_chars / total_delta) * 100),
            'typing_speed':    round(typed_chars / max(1, total_sec / 60)),
            'paste_events':    sum(1 for s in snapshots if s.is_paste),
            'inactivity_gaps': gaps,
        }
        return jsonify({'snapshots': [s.to_dict() for s in snapshots], 'metrics': metrics}), 200
    except Exception:
        app.logger.exception("admin_timeline failed")
        return _err("Erreur lors de la récupération de la timeline", 500)


# ════════════════════════════════════════════════════════════════════════════
# HEALTH
# ════════════════════════════════════════════════════════════════════════════

@app.route("/api/health", methods=["GET"])
def api_health():
    return jsonify({
        "status":    "ok",
        "version":   "3.0.0",
        "timestamp": datetime.utcnow().isoformat(),
    }), 200


if __name__ == "__main__":
    debug = os.environ.get("FLASK_ENV") != "production"
    app.run(port=5000, debug=debug)
