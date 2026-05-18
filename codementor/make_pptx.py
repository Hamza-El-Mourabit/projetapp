"""
Génère la présentation CodeMentor — Cybersécurité & Fonctionnement
"""
import sys
sys.stdout.reconfigure(encoding='utf-8')

from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

# ── Palette ────────────────────────────────────────────────────────────────
BG_DARK   = RGBColor(0x06, 0x0F, 0x20)   # fond principal
BG_CARD   = RGBColor(0x0D, 0x1B, 0x38)   # carte
BLUE_PRI  = RGBColor(0x25, 0x63, 0xEB)   # bleu primaire
BLUE_SEC  = RGBColor(0x0E, 0xA5, 0xE9)   # bleu secondaire
GREEN     = RGBColor(0x10, 0xB9, 0x81)   # vert succès
ORANGE    = RGBColor(0xF5, 0x9E, 0x0B)   # avertissement
RED       = RGBColor(0xEF, 0x44, 0x44)   # danger
WHITE     = RGBColor(0xFF, 0xFF, 0xFF)
GRAY_LIGHT= RGBColor(0x94, 0xA3, 0xB8)
GRAY_MID  = RGBColor(0x1E, 0x3A, 0x5F)

W = Inches(13.33)   # 16:9 widescreen
H = Inches(7.5)

prs = Presentation()
prs.slide_width  = W
prs.slide_height = H

BLANK = prs.slide_layouts[6]   # blank layout

# ── Helpers ────────────────────────────────────────────────────────────────

def add_rect(slide, x, y, w, h, fill=BG_CARD, alpha=None, radius=None):
    shape = slide.shapes.add_shape(1, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    shape.line.fill.background()
    return shape

def add_text(slide, text, x, y, w, h,
             size=18, bold=False, color=WHITE,
             align=PP_ALIGN.LEFT, italic=False):
    txb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf  = txb.text_frame
    tf.word_wrap = True
    p   = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.size   = Pt(size)
    run.font.bold   = bold
    run.font.italic = italic
    run.font.color.rgb = color
    return txb

def add_bg(slide, color=BG_DARK):
    bg = add_rect(slide, 0, 0, 13.33, 7.5, fill=color)
    # send to back
    slide.shapes._spTree.remove(bg._element)
    slide.shapes._spTree.insert(2, bg._element)

def add_accent_bar(slide, x, y, w=0.06, h=0.5, color=BLUE_PRI):
    add_rect(slide, x, y, w, h, fill=color)

def add_bullet_row(slide, icon, text, x, y, w=10, icon_color=GREEN, size=15):
    add_text(slide, icon, x, y, 0.4, 0.35, size=size+2, bold=True, color=icon_color)
    add_text(slide, text, x+0.45, y, w-0.45, 0.38, size=size, color=WHITE)

def add_card(slide, title, lines, x, y, w, h, title_color=BLUE_SEC, icon=""):
    add_rect(slide, x, y, w, h, fill=GRAY_MID)
    add_text(slide, f"{icon}  {title}" if icon else title,
             x+0.15, y+0.1, w-0.3, 0.38,
             size=14, bold=True, color=title_color)
    for i, line in enumerate(lines):
        add_text(slide, line, x+0.2, y+0.55+i*0.33, w-0.35, 0.35,
                 size=12, color=GRAY_LIGHT)

def divider(slide, y, color=BLUE_PRI, opacity=0.3):
    bar = add_rect(slide, 0.5, y, 12.33, 0.025, fill=color)

# ══════════════════════════════════════════════════════════════════════════════
# SLIDE 1 — Titre
# ══════════════════════════════════════════════════════════════════════════════
s = prs.slides.add_slide(BLANK)
add_bg(s)
# gradient block left
add_rect(s, 0, 0, 5.5, 7.5, fill=RGBColor(0x0D, 0x1B, 0x38))
# accent vertical
add_rect(s, 5.45, 0, 0.08, 7.5, fill=BLUE_PRI)
# logo icon placeholder (blue rounded square)
logo = add_rect(s, 0.8, 1.6, 1.1, 1.1, fill=BLUE_PRI)
add_text(s, "</>", 0.85, 1.7, 1.0, 0.9, size=32, bold=True, color=WHITE, align=PP_ALIGN.CENTER)

add_text(s, "CodeMentor", 0.7, 2.9, 4.2, 0.7, size=38, bold=True, color=WHITE)
add_text(s, "ENSABM", 0.7, 3.55, 4.2, 0.45, size=20, bold=False, color=BLUE_SEC)
add_rect(s, 0.7, 4.08, 1.6, 0.05, fill=BLUE_PRI)
add_text(s, "Architecture & Cybersécurité", 0.7, 4.22, 4.6, 0.45, size=16, color=GRAY_LIGHT)

# right side — tag cloud of features
tags = [
    (6.2, 1.0, "JWT Blacklist",        BLUE_PRI),
    (9.2, 1.0, "TOTP MFA",             GREEN),
    (6.2, 1.9, "Sandbox AST",          ORANGE),
    (9.0, 1.9, "Prompt Injection",      RED),
    (6.5, 2.8, "Account Lockout",       BLUE_SEC),
    (9.3, 2.8, "IP Honeypot",          RGBColor(0xA8,0x55,0xF7)),
    (6.2, 3.7, "Secrets Scanner",       GREEN),
    (9.1, 3.7, "RBAC",                 ORANGE),
    (6.5, 4.6, "Behavioral Anomaly",    RED),
    (9.2, 4.6, "Audit Logs",           BLUE_PRI),
    (6.2, 5.5, "Plagiarism Detection",  BLUE_SEC),
    (9.3, 5.5, "Docker Sandbox",        GREEN),
]
for tx, ty, label, col in tags:
    add_rect(s, tx, ty, len(label)*0.105+0.3, 0.38, fill=RGBColor(0x1E,0x3A,0x5F))
    add_text(s, label, tx+0.15, ty+0.04, len(label)*0.105+0.2, 0.35, size=12, bold=True, color=col)

add_text(s, "Mai 2026", 0.7, 6.8, 4.0, 0.4, size=13, color=GRAY_LIGHT)

# ══════════════════════════════════════════════════════════════════════════════
# SLIDE 2 — Sommaire
# ══════════════════════════════════════════════════════════════════════════════
s = prs.slides.add_slide(BLANK)
add_bg(s)
add_text(s, "Sommaire", 0.6, 0.3, 12, 0.7, size=32, bold=True, color=WHITE)
add_rect(s, 0.6, 1.05, 1.8, 0.05, fill=BLUE_PRI)

sections = [
    ("01", "Architecture de l'application",    "Stack technique, modules principaux, flux de données"),
    ("02", "Authentification avancée [E]",      "JWT refresh, MFA TOTP, RBAC, blacklist de tokens"),
    ("03", "Sandbox sécurisée [D]",             "Analyse AST, blocage bypasses, exécution Docker"),
    ("04", "Module Security.py",                "8 couches de défense indépendantes"),
    ("05", "Détection de plagiat [G]",          "Hash AST normalisé + TF-IDF cosine similarity"),
    ("06", "Logs d'audit [F]",                  "Traçabilité complète des actions sensibles"),
    ("07", "Tableau de bord admin",             "Visualisation temps réel de la posture de sécurité"),
    ("08", "Démonstration",                     "Interface étudiante et flux complets"),
]
cols = [(0.6, 6.1), (6.8, 6.1)]
for i, (num, title, sub) in enumerate(sections):
    col_x = cols[i % 2][0]
    row_y = 1.3 + (i // 2) * 1.3
    add_rect(s, col_x, row_y, 5.9, 1.1, fill=GRAY_MID)
    add_text(s, num, col_x+0.12, row_y+0.08, 0.55, 0.45, size=22, bold=True, color=BLUE_PRI)
    add_text(s, title, col_x+0.72, row_y+0.08, 5.0, 0.38, size=14, bold=True, color=WHITE)
    add_text(s, sub,   col_x+0.72, row_y+0.52, 5.0, 0.45, size=11, color=GRAY_LIGHT)

# ══════════════════════════════════════════════════════════════════════════════
# SLIDE 3 — Architecture
# ══════════════════════════════════════════════════════════════════════════════
s = prs.slides.add_slide(BLANK)
add_bg(s)
add_text(s, "01  Architecture de l'application", 0.6, 0.2, 12, 0.6, size=26, bold=True, color=WHITE)
add_rect(s, 0.6, 0.85, 2.5, 0.05, fill=BLUE_PRI)

# Three columns
cols_data = [
    ("FRONTEND", BLUE_PRI, [
        "React 18 + Vite",
        "Composants : Dashboard, Editor,",
        "  Chat, PromptLab, Analytics,",
        "  MFASetup, Auth",
        "Services API : httpOnly cookies",
        "Dual CSRF tokens (access + refresh)",
        "Auto-refresh silencieux (15 min)",
    ]),
    ("BACKEND", GREEN, [
        "Flask 3.x + SQLAlchemy (SQLite)",
        "Flask-JWT-Extended 4.7.1",
        "Flask-Talisman (CSP / HSTS)",
        "Flask-Limiter (rate limiting)",
        "bcrypt (hachage mot de passe)",
        "pyotp (TOTP MFA)",
        "sandbox.py / plagiarism.py",
        "security.py (8 modules)",
    ]),
    ("IA & SÉCURITÉ", ORANGE, [
        "OpenAI GPT-4o (httpx streaming)",
        "generate_exercise()",
        "analyze_code() — feedback IA",
        "chat_response() — tutorat",
        "evaluate_prompt() — scoring",
        "Docker sandbox isolé",
        "scikit-learn TF-IDF plagiat",
    ]),
]
for i, (title, col, lines) in enumerate(cols_data):
    cx = 0.5 + i * 4.27
    add_rect(s, cx, 1.1, 4.1, 5.9, fill=GRAY_MID)
    add_rect(s, cx, 1.1, 4.1, 0.5, fill=col)
    add_text(s, title, cx+0.15, 1.15, 3.8, 0.38, size=14, bold=True, color=BG_DARK)
    for j, line in enumerate(lines):
        add_text(s, ("• " if not line.startswith(" ") else "") + line.strip(),
                 cx+0.2, 1.7+j*0.56, 3.7, 0.48, size=11.5, color=WHITE)

# arrows between columns
add_text(s, "⟷", 4.55, 3.8, 0.5, 0.5, size=22, bold=True, color=BLUE_SEC, align=PP_ALIGN.CENTER)
add_text(s, "⟷", 8.82, 3.8, 0.5, 0.5, size=22, bold=True, color=BLUE_SEC, align=PP_ALIGN.CENTER)

# ══════════════════════════════════════════════════════════════════════════════
# SLIDE 4 — Authentification avancée
# ══════════════════════════════════════════════════════════════════════════════
s = prs.slides.add_slide(BLANK)
add_bg(s)
add_text(s, "02  Authentification avancée [E]", 0.6, 0.2, 12, 0.6, size=26, bold=True, color=WHITE)
add_rect(s, 0.6, 0.85, 3.0, 0.05, fill=BLUE_PRI)

# JWT flow diagram
add_text(s, "Flux de connexion", 0.6, 1.1, 6, 0.4, size=16, bold=True, color=BLUE_SEC)

steps = [
    ("1", "POST /api/auth/login",           "email + password", BLUE_PRI),
    ("2", "bcrypt.checkpw()",               "Vérification hash sécurisé", GRAY_MID),
    ("3", "check_lockout(email)",           "Protection brute-force", ORANGE),
    ("4", "MFA activé ?",                   "Branche TOTP ou direct", RGBColor(0xA8,0x55,0xF7)),
    ("5", "create_access_token(15 min)",    "httpOnly cookie + CSRF", GREEN),
    ("6", "create_refresh_token(7 jours)",  "httpOnly cookie séparé", GREEN),
]
for i, (num, action, desc, col) in enumerate(steps):
    sy = 1.65 + i * 0.77
    add_rect(s, 0.6, sy, 0.42, 0.42, fill=col)
    add_text(s, num, 0.6, sy, 0.42, 0.42, size=16, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    add_text(s, action, 1.12, sy+0.03, 3.2, 0.22, size=12, bold=True, color=WHITE)
    add_text(s, desc,   1.12, sy+0.24, 3.2, 0.2,  size=10, color=GRAY_LIGHT)
    if i < len(steps)-1:
        add_text(s, "|", 0.75, sy+0.42, 0.2, 0.3, size=10, color=BLUE_PRI, align=PP_ALIGN.CENTER)

# Right panel — MFA TOTP
add_rect(s, 5.2, 1.1, 7.6, 6.2, fill=GRAY_MID)
add_text(s, "MFA TOTP — Double facteur", 5.4, 1.2, 7.2, 0.4, size=15, bold=True, color=GREEN)

mfa_items = [
    ("Génération",   "pyotp.random_base32()  →  secret stocké en DB",           BLUE_SEC),
    ("QR Code",      "qrcode[pil] → base64 PNG → scannable Google Auth/Authy",   BLUE_SEC),
    ("Validation",   "verify_totp_once(secret, code, user_id)",                   GREEN),
    ("Replay Block", "Déduplication 90s — même code refusé 2x",                   ORANGE),
    ("Token temp",   "mfa_token JWT 5 min avec claim mfa_pending:True",           RGBColor(0xA8,0x55,0xF7)),
    ("Désactivation","TOTP requis pour désactiver  →  pas de bypass social",      RED),
]
for i, (label, desc, col) in enumerate(mfa_items):
    ry = 1.75 + i * 0.83
    add_rect(s, 5.35, ry, 1.3, 0.55, fill=RGBColor(0x0D,0x1B,0x38))
    add_text(s, label, 5.42, ry+0.08, 1.2, 0.38, size=11, bold=True, color=col, align=PP_ALIGN.CENTER)
    add_text(s, desc,  6.75, ry+0.1, 5.8, 0.38, size=11.5, color=WHITE)

# RBAC badge
add_rect(s, 5.35, 6.7, 7.2, 0.5, fill=RGBColor(0x0D,0x1B,0x38))
add_text(s, "RBAC :  student  |  instructor  |  admin   —   @roles_required() decorator sur chaque route protégée",
         5.5, 6.75, 7.0, 0.38, size=12, bold=False, color=ORANGE)

# ══════════════════════════════════════════════════════════════════════════════
# SLIDE 5 — Sandbox sécurisée
# ══════════════════════════════════════════════════════════════════════════════
s = prs.slides.add_slide(BLANK)
add_bg(s)
add_text(s, "03  Sandbox sécurisée [D]", 0.6, 0.2, 12, 0.6, size=26, bold=True, color=WHITE)
add_rect(s, 0.6, 0.85, 2.2, 0.05, fill=BLUE_PRI)

# Left: pipeline
add_text(s, "Pipeline d'exécution (2 niveaux indépendants)", 0.6, 1.05, 7, 0.4, size=15, bold=True, color=BLUE_SEC)

pipeline = [
    ("NIVEAU 1", "Analyse AST statique",     "Toujours active — Python uniquement",          BLUE_PRI,  True),
    ("",         "Patterns texte",            "Java, C, C++, Go, Rust, JavaScript",           BLUE_PRI,  False),
    ("NIVEAU 2", "Exécution Docker",          "--memory=128m  --cpus=0.5  --network=none",    GREEN,     True),
    ("",         "stdin pipe + timeout 10s",  "Pas de bind-mount — code via stdin uniquement", GREEN,    False),
]
py = 1.55
for label, title, sub, col, is_level in pipeline:
    if is_level:
        add_rect(s, 0.6, py, 0.9, 0.75, fill=col)
        add_text(s, label, 0.6, py+0.15, 0.9, 0.42, size=10, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    add_rect(s, 1.6, py+0.05, 5.8, 0.55, fill=GRAY_MID)
    add_text(s, title, 1.75, py+0.07, 4.0, 0.28, size=13, bold=True, color=WHITE)
    add_text(s, sub,   1.75, py+0.33, 5.5, 0.22, size=10, color=GRAY_LIGHT)
    py += 0.78

# Right: bypasses blocked
add_text(s, "Bypasses détectés & corrigés", 7.8, 1.05, 5.3, 0.4, size=14, bold=True, color=RED)
bypasses = [
    ("__builtins__['__import__']('os')", "visit_Name — _BLOCKED_NAMES"),
    ("vars()['__builtins__']",           "vars ajouté à _BLOCKED_CALLS"),
    ("globals()['__builtins__']",        "globals ajouté à _BLOCKED_CALLS"),
    ("locals()['__loader__']",           "locals ajouté à _BLOCKED_CALLS"),
    ("[[[[200 niveaux]]]]",              "_check_ast_complexity() BFS"),
    ("getattr(obj, '__class__')",        "getattr ajouté à _BLOCKED_CALLS"),
]
for i, (attack, fix) in enumerate(bypasses):
    by = 1.55 + i * 0.82
    add_rect(s, 7.8, by, 5.3, 0.7, fill=GRAY_MID)
    add_text(s, attack, 7.95, by+0.04, 5.1, 0.28, size=10.5, bold=True, color=RED,
             italic=True)
    add_text(s, "  Fix: " + fix, 7.95, by+0.36, 5.1, 0.26, size=10, color=GREEN)

# AST analysis details
add_text(s, "Analyseur AST — couvertures", 0.6, 4.6, 7.5, 0.38, size=14, bold=True, color=BLUE_SEC)
ast_items = [
    ("visit_Call",     "exec, eval, compile, vars, globals, locals, getattr, setattr…"),
    ("visit_Name",     "__builtins__, __loader__, __spec__, __build_class__"),
    ("visit_Import",   "os, sys, subprocess, socket, importlib, requests…  (32 modules)"),
    ("visit_Attribute",".{dunder} : __class__, __bases__, __subclasses__, __globals__…"),
    ("visit_Constant", "Chaînes encodant des noms de modules/fonctions bloqués"),
    ("Complexité",     "Max 5 000 nœuds AST  |  profondeur max 80  (BFS itératif)"),
]
for i, (label, desc) in enumerate(ast_items):
    ay = 5.05 + i * 0.36
    add_text(s, label, 0.65, ay, 1.7, 0.32, size=10.5, bold=True, color=ORANGE)
    add_text(s, desc,  2.45, ay, 10.5, 0.32, size=10.5, color=WHITE)

# ══════════════════════════════════════════════════════════════════════════════
# SLIDE 6 — Module Security.py
# ══════════════════════════════════════════════════════════════════════════════
s = prs.slides.add_slide(BLANK)
add_bg(s)
add_text(s, "04  Module Security.py — 8 couches de défense", 0.5, 0.2, 12.5, 0.6,
         size=24, bold=True, color=WHITE)
add_rect(s, 0.5, 0.85, 3.5, 0.05, fill=BLUE_PRI)

modules = [
    ("1", "JWT Blacklist",         BLUE_PRI,  [
        "Dict jti → exp (in-memory, TTL auto)",
        "@jwt.token_in_blocklist_loader",
        "Token révoqué dès le logout",
        "Cleanup automatique des JTI expirés",
    ]),
    ("2", "Account Lockout",       ORANGE, [
        "5 échecs → blocage exponentiel",
        "Durées : 60s / 2min / 5min / 10min / 30min",
        "Fenêtre glissante de 10 minutes",
        "Hash MD5 du compteur par email",
    ]),
    ("3", "TOTP Replay Prevention",GREEN, [
        "Déduplication 90s par (user_id, code)",
        "Cleanup automatique des codes expirés",
        "Empêche la réutilisation dans la même fenêtre",
        "Utilisé sur enable / disable / complete",
    ]),
    ("4", "Prompt Injection",      RED, [
        "17 patterns regex (IGNORECASE)",
        "Score basé sur nb de patterns matchés",
        "Bloque /api/chat + /api/exercises/generate",
        "Audit log systématique",
    ]),
    ("5", "Secrets Scanner",       RGBColor(0xA8,0x55,0xF7), [
        "12 patterns : OpenAI, AWS, GitHub, JWT…",
        "Masquage partiel pour le log d'audit",
        "Avertissement visible dans la réponse",
        "Pédagogique : éduque l'étudiant",
    ]),
    ("6", "Honeypot Tracker",      ORANGE, [
        "6 endpoints cachés (/.env, /wp-admin…)",
        "3 hits en 1h → ban IP 24h",
        "Détecte scanners automatisés",
        "Log audit avec chemin accédé",
    ]),
    ("7", "Behavioral Anomaly",    BLUE_SEC, [
        "Score risque 0–100 par action",
        "Flag burst : 15+ soumissions / 60s (+40)",
        "Flag heure : 2h–5h UTC (+20)",
        "Flag volume : 50+/h (+30)",
    ]),
    ("8", "Security Headers",      GREEN, [
        "Cache-Control: no-store (routes sensibles)",
        "Referrer-Policy: strict-origin-when-cross-origin",
        "Permissions-Policy: camera=(), mic=()…",
        "Complément à Flask-Talisman (CSP/HSTS)",
    ]),
]

positions = [
    (0.4, 1.05), (3.6, 1.05), (6.8, 1.05), (10.0, 1.05),
    (0.4, 4.0),  (3.6, 4.0),  (6.8, 4.0),  (10.0, 4.0),
]
for idx, (num, title, col, lines) in enumerate(modules):
    cx, cy = positions[idx]
    add_rect(s, cx, cy, 3.0, 2.8, fill=GRAY_MID)
    add_rect(s, cx, cy, 3.0, 0.48, fill=col)
    add_text(s, f"#{num}  {title}", cx+0.12, cy+0.07, 2.76, 0.35,
             size=12, bold=True, color=BG_DARK)
    for j, line in enumerate(lines):
        add_text(s, "• " + line, cx+0.14, cy+0.6+j*0.52, 2.72, 0.45,
                 size=10, color=WHITE)

# ══════════════════════════════════════════════════════════════════════════════
# SLIDE 7 — Détection de plagiat
# ══════════════════════════════════════════════════════════════════════════════
s = prs.slides.add_slide(BLANK)
add_bg(s)
add_text(s, "05  Détection de plagiat [G]", 0.6, 0.2, 12, 0.6, size=26, bold=True, color=WHITE)
add_rect(s, 0.6, 0.85, 2.5, 0.05, fill=BLUE_PRI)

# Left — Méthode 1
add_rect(s, 0.5, 1.05, 6.0, 5.9, fill=GRAY_MID)
add_rect(s, 0.5, 1.05, 6.0, 0.5, fill=BLUE_PRI)
add_text(s, "Méthode 1 — Hash AST normalisé", 0.65, 1.1, 5.7, 0.38, size=14, bold=True, color=WHITE)

ast_steps = [
    ("_Renamer",     "Renomme toutes les variables en X0, X1, X2…"),
    ("ast.unparse()", "Retranscrit l'AST normalisé en code source"),
    ("SHA-256",      "Hash déterministe du code normalisé"),
    ("Comparaison",  "Hash identique → plagiat certain (ratio = 1.0)"),
    ("Résistance",   "Renommage de variables, reformatage, commentaires"),
]
for i, (label, desc) in enumerate(ast_steps):
    ry = 1.7 + i * 0.82
    add_rect(s, 0.65, ry, 5.7, 0.65, fill=RGBColor(0x0D,0x1B,0x38))
    add_text(s, label, 0.8,  ry+0.1, 1.5, 0.32, size=12, bold=True, color=BLUE_SEC)
    add_text(s, desc,  2.4,  ry+0.1, 3.8, 0.42, size=11, color=WHITE)

# Right — Méthode 2
add_rect(s, 6.8, 1.05, 6.0, 5.9, fill=GRAY_MID)
add_rect(s, 6.8, 1.05, 6.0, 0.5, fill=GREEN)
add_text(s, "Méthode 2 — TF-IDF cosine similarity", 6.95, 1.1, 5.7, 0.38, size=14, bold=True, color=BG_DARK)

tfidf_steps = [
    ("Vectorizer",  "TfidfVectorizer(analyzer='char_wb', ngram=(3,5))"),
    ("Corpus",      "Nouveau code + 100 dernières soumissions"),
    ("Cosine",      "cosine_similarity(matrix) — valeur 0.0–1.0"),
    ("Seuil",       "≥ 0.85 → signalement automatique"),
    ("Résistance",  "Reformatage, logique équivalente, renommage"),
]
for i, (label, desc) in enumerate(tfidf_steps):
    ry = 1.7 + i * 0.82
    add_rect(s, 6.95, ry, 5.7, 0.65, fill=RGBColor(0x0D,0x1B,0x38))
    add_text(s, label, 7.1,  ry+0.1, 1.5, 0.32, size=12, bold=True, color=GREEN)
    add_text(s, desc,  8.7,  ry+0.1, 3.8, 0.42, size=11, color=WHITE)

# Bottom bar
add_rect(s, 0.5, 7.1, 12.3, 0.28, fill=RGBColor(0x0D,0x1B,0x38))
add_text(s, "Double méthode : Hash AST (exact) + TF-IDF (structurel)  —  signalement non-bloquant, reviewable par l'instructeur",
         0.7, 7.12, 12.0, 0.24, size=11, color=ORANGE)

# ══════════════════════════════════════════════════════════════════════════════
# SLIDE 8 — Logs d'audit
# ══════════════════════════════════════════════════════════════════════════════
s = prs.slides.add_slide(BLANK)
add_bg(s)
add_text(s, "06  Logs d'audit [F]", 0.6, 0.2, 12, 0.6, size=26, bold=True, color=WHITE)
add_rect(s, 0.6, 0.85, 1.8, 0.05, fill=BLUE_PRI)

# Schema
add_text(s, "Modèle AuditLog", 0.6, 1.05, 5, 0.4, size=15, bold=True, color=BLUE_SEC)
schema_fields = [
    ("id",         "Integer, PK autoincrement"),
    ("user_id",    "FK → students (nullable : actions anonymes)"),
    ("action",     "login / logout / submit / mfa_enable / exec_blocked…"),
    ("status",     "success / failure / blocked / warning / alert"),
    ("ip_address", "Adresse IP du client"),
    ("user_agent", "Browser / client (tronqué à 512 chars)"),
    ("details",    "JSON flexible : raison, langue, score, violations…"),
    ("timestamp",  "datetime.utcnow() — indexé pour performance"),
]
for i, (field, desc) in enumerate(schema_fields):
    fy = 1.52 + i * 0.47
    add_text(s, field,    0.65, fy, 1.6, 0.38, size=12, bold=True, color=ORANGE)
    add_text(s, desc,     2.35, fy, 4.8, 0.38, size=11.5, color=WHITE)

# Events tracked
add_text(s, "Événements tracés automatiquement", 7.3, 1.05, 5.7, 0.4, size=14, bold=True, color=BLUE_SEC)
events = [
    ("register",           GREEN,   "Inscription — email + statut"),
    ("login",              GREEN,   "Connexion — MFA pending / direct"),
    ("login (locked)",     ORANGE,  "Compte bloqué brute-force"),
    ("logout",             BLUE_SEC,"JTI blacklisté à la déconnexion"),
    ("mfa_enable/disable", GREEN,   "Activation / désactivation MFA"),
    ("mfa_complete",       GREEN,   "Connexion MFA finalisée"),
    ("exec_blocked",       RED,     "Code bloqué par sandbox"),
    ("prompt_injection",   RED,     "Injection détectée + bloquée"),
    ("secrets_detected",   ORANGE,  "Credentials dans le code"),
    ("behavioral_anomaly", ORANGE,  "Score risque >= 60"),
    ("honeypot_hit",       RED,     "Accès endpoint piège + IP"),
    ("ip_blocked",         RED,     "IP bannie — requête rejetée"),
    ("plagiarism_review",  BLUE_SEC,"Instructeur a reviewé un flag"),
    ("role_change",        RGBColor(0xA8,0x55,0xF7), "Admin modifie un rôle"),
]
for i, (action, col, desc) in enumerate(events):
    ey = 1.52 + i * 0.4
    add_rect(s, 7.3, ey, 2.1, 0.32, fill=GRAY_MID)
    add_text(s, action, 7.38, ey+0.04, 2.0, 0.26, size=10, bold=True, color=col)
    add_text(s, desc,   9.5, ey+0.04, 3.7, 0.26, size=10, color=GRAY_LIGHT)

# Admin endpoint
add_rect(s, 0.5, 7.1, 12.3, 0.3, fill=GRAY_MID)
add_text(s, "GET /api/admin/logs   —   pagination, filtres action/status/user_id   —   accès instructor + admin uniquement",
         0.7, 7.14, 12.0, 0.24, size=11, bold=False, color=BLUE_SEC)

# ══════════════════════════════════════════════════════════════════════════════
# SLIDE 9 — Tableau de bord admin & posture sécurité
# ══════════════════════════════════════════════════════════════════════════════
s = prs.slides.add_slide(BLANK)
add_bg(s)
add_text(s, "07  Tableau de bord admin & posture de sécurité", 0.5, 0.2, 12.5, 0.6,
         size=24, bold=True, color=WHITE)
add_rect(s, 0.5, 0.85, 3.8, 0.05, fill=BLUE_PRI)

# KPI cards (top row)
kpis = [
    ("JWT Révoqués",     "tokens blacklistés en mémoire",       BLUE_PRI),
    ("Comptes bloqués",  "backoff exponentiel actif",            ORANGE),
    ("IPs bannies",      "honeypot + comportement suspect",      RED),
    ("IPs honeypot",     "unique IPs ayant touché un piège",     RGBColor(0xA8,0x55,0xF7)),
]
for i, (title, sub, col) in enumerate(kpis):
    cx = 0.5 + i * 3.2
    add_rect(s, cx, 1.05, 3.0, 1.1, fill=GRAY_MID)
    add_rect(s, cx, 1.05, 3.0, 0.08, fill=col)
    add_text(s, title, cx+0.15, 1.2, 2.7, 0.38, size=13, bold=True, color=WHITE)
    add_text(s, sub,   cx+0.15, 1.6, 2.7, 0.38, size=10, color=GRAY_LIGHT)

add_text(s, "GET /api/admin/security/stats  (admin only)", 0.5, 2.28, 8, 0.32,
         size=11, color=GRAY_LIGHT, italic=True)

# Left: Admin routes
add_rect(s, 0.5, 2.7, 6.0, 4.65, fill=GRAY_MID)
add_text(s, "Routes d'administration", 0.65, 2.78, 5.7, 0.38, size=14, bold=True, color=BLUE_SEC)

admin_routes = [
    ("GET  /api/admin/logs",                "Audit trail paginé + filtres"),
    ("GET  /api/admin/plagiarism",           "Signalements plagiat enrichis"),
    ("POST /api/admin/plagiarism/:id/review","Marquer comme reviewé"),
    ("GET  /api/admin/users",               "Liste utilisateurs (admin only)"),
    ("PATCH /api/admin/users/:id/role",     "Modifier rôle étudiant"),
    ("GET  /api/admin/security/stats",      "Posture sécurité temps réel"),
]
for i, (route, desc) in enumerate(admin_routes):
    ry = 3.22 + i * 0.68
    add_rect(s, 0.65, ry, 5.7, 0.55, fill=RGBColor(0x0D,0x1B,0x38))
    add_text(s, route, 0.78, ry+0.06, 3.1, 0.26, size=10.5, bold=True, color=GREEN, italic=True)
    add_text(s, desc,  3.95, ry+0.06, 2.3, 0.38, size=10, color=WHITE)

# Right: Rate limiting + Talisman
add_rect(s, 6.8, 2.7, 6.0, 2.15, fill=GRAY_MID)
add_text(s, "Rate limiting (Flask-Limiter)", 6.95, 2.78, 5.7, 0.38, size=14, bold=True, color=ORANGE)
rate_rules = [
    "300 req/jour  |  60 req/heure  (global)",
    "Login : 10/min  |  Register : 5/min",
    "MFA setup : 10/h  |  MFA disable : 5/h",
    "Submit code : 30/h  |  Chat : 60/h",
    "Generate exercise : 20/h",
]
for i, rule in enumerate(rate_rules):
    add_text(s, "• " + rule, 6.95, 3.25+i*0.3, 5.7, 0.27, size=11, color=WHITE)

add_rect(s, 6.8, 5.0, 6.0, 2.35, fill=GRAY_MID)
add_text(s, "Flask-Talisman — Headers HTTP", 6.95, 5.08, 5.7, 0.38, size=14, bold=True, color=BLUE_SEC)
talis = [
    "Content-Security-Policy  (script-src, style-src…)",
    "Strict-Transport-Security  (production)",
    "X-Content-Type-Options: nosniff",
    "Referrer-Policy: strict-origin-when-cross-origin",
    "Permissions-Policy: camera=(), mic=(), geo=()",
    "Cache-Control: no-store  (routes sensibles)",
]
for i, h in enumerate(talis):
    add_text(s, "• " + h, 6.95, 5.55+i*0.3, 5.7, 0.27, size=11, color=WHITE)

# ══════════════════════════════════════════════════════════════════════════════
# SLIDE 10 — Récapitulatif des améliorations
# ══════════════════════════════════════════════════════════════════════════════
s = prs.slides.add_slide(BLANK)
add_bg(s)
add_text(s, "Récapitulatif — ce qui a été réalisé", 0.6, 0.2, 12, 0.6, size=26, bold=True, color=WHITE)
add_rect(s, 0.6, 0.85, 3.5, 0.05, fill=BLUE_PRI)

done = [
    (GREEN,  "[E]", "Authentification avancée",     "JWT httpOnly + CSRF dual-token + refresh 7j + MFA TOTP + RBAC 3 niveaux"),
    (GREEN,  "[D]", "Sandbox sécurisée",             "AST analyser (6 visitors) + 4 bypasses patchés + Docker isolé"),
    (GREEN,  "[F]", "Audit logs",                    "14 types d'événements, pagination, filtres, JSON flexible"),
    (GREEN,  "[G]", "Détection plagiat",             "Hash AST normalisé (SHA-256) + TF-IDF char_wb ngram(3,5)"),
    (GREEN,  "[S]", "JWT Blacklist",                 "Révocation immédiate au logout — jti → exp en mémoire TTL"),
    (GREEN,  "[S]", "Account Lockout",               "Backoff exponentiel 60s→30min, fenêtre glissante 10min"),
    (GREEN,  "[S]", "TOTP Replay Prevention",        "Déduplication 90s — même code refusé deux fois"),
    (GREEN,  "[S]", "Prompt Injection Detection",    "17 regex patterns, score, log audit, bloque /chat et /generate"),
    (GREEN,  "[S]", "Secrets Scanner",               "12 patterns API keys/passwords, avertissement étudiant"),
    (GREEN,  "[S]", "Honeypot Tracker",              "6 endpoints pièges, ban IP 24h après 3 hits"),
    (GREEN,  "[S]", "Behavioral Anomaly",            "Score 0–100, flags burst/heure/volume, log audit"),
    (GREEN,  "[S]", "Security Headers",              "Cache-Control, Referrer-Policy, Permissions-Policy sur toutes les routes"),
]

for i, (col, tag, title, desc) in enumerate(done):
    ci = i % 2
    ri = i // 2
    cx = 0.5 + ci * 6.6
    cy = 1.1 + ri * 1.0
    add_rect(s, cx, cy, 6.2, 0.85, fill=GRAY_MID)
    add_rect(s, cx, cy, 0.08, 0.85, fill=col)
    add_text(s, tag,   cx+0.2,  cy+0.06, 0.6, 0.3,  size=11, bold=True, color=col)
    add_text(s, title, cx+0.85, cy+0.06, 5.1, 0.3,  size=12, bold=True, color=WHITE)
    add_text(s, desc,  cx+0.85, cy+0.38, 5.1, 0.38, size=10, color=GRAY_LIGHT)

# ══════════════════════════════════════════════════════════════════════════════
# SLIDE 11 — Conclusion
# ══════════════════════════════════════════════════════════════════════════════
s = prs.slides.add_slide(BLANK)
add_bg(s)
add_rect(s, 0, 0, 5.5, 7.5, fill=RGBColor(0x0D,0x1B,0x38))
add_rect(s, 5.45, 0, 0.08, 7.5, fill=GREEN)

add_text(s, "CodeMentor", 0.7, 1.5, 4.5, 0.65, size=36, bold=True, color=WHITE)
add_text(s, "Plateforme EdTech sécurisée", 0.7, 2.25, 4.5, 0.42, size=16, color=GREEN)
add_text(s, "pour l'enseignement de la programmation", 0.7, 2.72, 4.5, 0.38, size=13, color=GRAY_LIGHT)
add_rect(s, 0.7, 3.2, 2.0, 0.05, fill=GREEN)

persp = [
    "Ajouter persistence Redis pour JWT Blacklist",
    "Export PDF des logs d'audit",
    "Dashboard React pour l'admin",
    "Notifications email alertes sécurité",
    "Support C/C++/Go/Rust dans le sandbox",
]
add_text(s, "Perspectives", 0.7, 3.4, 4.5, 0.38, size=15, bold=True, color=BLUE_SEC)
for i, p in enumerate(persp):
    add_text(s, "→ " + p, 0.7, 3.85+i*0.45, 4.5, 0.38, size=12, color=WHITE)

# Right side
add_text(s, "Stack de sécurité finale", 5.8, 0.4, 7.2, 0.45, size=18, bold=True, color=WHITE)
final_stack = [
    ("Authentification",  "JWT dual-cookie + CSRF + MFA TOTP + Lockout",   BLUE_PRI),
    ("Exécution",        "AST sandbox (6 visitors) + Docker isolé",         GREEN),
    ("Détection",        "Plagiat (AST+TF-IDF) + Injection + Secrets",     ORANGE),
    ("Traçabilité",      "Audit logs (14 événements) + Behavioral anomaly", BLUE_SEC),
    ("Périmètre",        "Honeypot (6 endpoints) + IP ban + Rate limit",    RED),
    ("Headers",          "CSP + HSTS + Cache-Control + Referrer-Policy",   RGBColor(0xA8,0x55,0xF7)),
]
for i, (label, desc, col) in enumerate(final_stack):
    sy = 0.95 + i * 0.98
    add_rect(s, 5.8, sy, 7.2, 0.82, fill=GRAY_MID)
    add_rect(s, 5.8, sy, 0.08, 0.82, fill=col)
    add_text(s, label, 6.0, sy+0.08, 2.0, 0.32, size=12, bold=True, color=col)
    add_text(s, desc,  8.1, sy+0.08, 4.7, 0.6,  size=11, color=WHITE)

add_text(s, "Merci", 0.7, 6.4, 4.5, 0.65, size=30, bold=True, color=WHITE)
add_text(s, "Questions & Démonstration", 0.7, 6.95, 4.5, 0.35, size=13, color=GRAY_LIGHT)

# ── Sauvegarde ─────────────────────────────────────────────────────────────
out = r"C:\Users\msi pc\projetapp\codementor\CodeMentor_Securite.pptx"
prs.save(out)
print(f"Presentation saved: {out}")
