from datetime import datetime
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class Student(db.Model):
    __tablename__ = 'students'
    id            = db.Column(db.Integer, primary_key=True)
    name          = db.Column(db.String(100), nullable=False)
    email         = db.Column(db.String(120), unique=True, nullable=False, default="student@ensabm.ma")
    password_hash = db.Column(db.String(128), nullable=False, default="")
    level         = db.Column(db.String(50),  nullable=False)
    # [E] Role-based access control
    role          = db.Column(db.String(20),  nullable=False, default='student')  # student | instructor | admin
    # [E] TOTP/MFA support
    mfa_secret    = db.Column(db.String(64),  nullable=True)
    mfa_enabled   = db.Column(db.Boolean,     default=False, nullable=False)
    created_at    = db.Column(db.DateTime,    default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':          self.id,
            'name':        self.name,
            'email':       self.email,
            'level':       self.level,
            'role':        self.role,
            'mfa_enabled': self.mfa_enabled,
            'created_at':  self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<Student {self.name}>"


class Exercise(db.Model):
    __tablename__ = 'exercises'
    id         = db.Column(db.Integer, primary_key=True)
    language   = db.Column(db.String(50),  nullable=False)
    level      = db.Column(db.String(50),  nullable=False)
    topic      = db.Column(db.String(100), nullable=False)
    content    = db.Column(db.JSON,        nullable=False)
    created_at = db.Column(db.DateTime,    default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':         self.id,
            'language':   self.language,
            'level':      self.level,
            'topic':      self.topic,
            'content':    self.content,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<Exercise {self.topic}>"


class Submission(db.Model):
    __tablename__ = 'submissions'
    id          = db.Column(db.Integer, primary_key=True)
    student_id  = db.Column(db.Integer, db.ForeignKey('students.id'),  nullable=False)
    exercise_id = db.Column(db.Integer, db.ForeignKey('exercises.id'), nullable=False)
    code        = db.Column(db.Text,    nullable=False)
    feedback    = db.Column(db.JSON,    nullable=True)
    score       = db.Column(db.Integer, nullable=True)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':          self.id,
            'student_id':  self.student_id,
            'exercise_id': self.exercise_id,
            'code':        self.code,
            'feedback':    self.feedback,
            'score':       self.score,
            'created_at':  self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<Submission {self.id}>"


class ChatMessage(db.Model):
    __tablename__ = 'chat_messages'
    id         = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('students.id'), nullable=False)
    role       = db.Column(db.String(50), nullable=False)
    content    = db.Column(db.Text,       nullable=False)
    created_at = db.Column(db.DateTime,   default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':         self.id,
            'student_id': self.student_id,
            'role':       self.role,
            'content':    self.content,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<ChatMessage {self.role}>"


class Prompt(db.Model):
    __tablename__ = 'prompts'
    id         = db.Column(db.Integer, primary_key=True)
    title      = db.Column(db.String(200), nullable=False)
    content    = db.Column(db.Text,        nullable=False)
    response   = db.Column(db.Text,        nullable=True)
    score      = db.Column(db.Integer,     nullable=True)
    created_at = db.Column(db.DateTime,    default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':         self.id,
            'title':      self.title,
            'content':    self.content,
            'response':   self.response,
            'score':      self.score,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<Prompt {self.title}>"


class TPSession(db.Model):
    __tablename__ = 'tp_sessions'
    id         = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('students.id'), nullable=False)
    start_time = db.Column(db.DateTime, default=datetime.utcnow)
    end_time   = db.Column(db.DateTime, nullable=True)
    status     = db.Column(db.String(50), default="active")

    def to_dict(self):
        return {
            'id':         self.id,
            'student_id': self.student_id,
            'start_time': self.start_time.isoformat() if self.start_time else None,
            'end_time':   self.end_time.isoformat() if self.end_time else None,
            'status':     self.status,
        }

    def __repr__(self):
        return f"<TPSession {self.id}>"


class TPEvent(db.Model):
    __tablename__ = 'tp_events'
    id         = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey('tp_sessions.id'), nullable=False)
    event_type = db.Column(db.String(100), nullable=False)
    event_data = db.Column(db.JSON,        nullable=False)
    timestamp  = db.Column(db.DateTime,    default=datetime.utcnow)
    source     = db.Column(db.String(50),  nullable=False)

    def to_dict(self):
        return {
            'id':         self.id,
            'session_id': self.session_id,
            'event_type': self.event_type,
            'event_data': self.event_data,
            'timestamp':  self.timestamp.isoformat() if self.timestamp else None,
            'source':     self.source,
        }

    def __repr__(self):
        return f"<TPEvent {self.event_type}>"


# ═══════════════════════════════════════════════════════════════════════════════
# [E] [F] [G] — Nouveaux modèles de sécurité
# ═══════════════════════════════════════════════════════════════════════════════

class AuditLog(db.Model):
    """
    [F] Log immuable de toutes les actions sensibles.
    user_id est nullable pour les tentatives de connexion d'utilisateurs inconnus.
    """
    __tablename__ = 'audit_logs'
    id         = db.Column(db.Integer,     primary_key=True)
    user_id    = db.Column(db.Integer,     db.ForeignKey('students.id'), nullable=True)
    action     = db.Column(db.String(100), nullable=False)   # login | logout | register | submit | mfa_* | exec_blocked
    status     = db.Column(db.String(20),  nullable=False)   # success | failure
    ip_address = db.Column(db.String(45),  nullable=True)
    user_agent = db.Column(db.String(512), nullable=True)
    details    = db.Column(db.JSON,        nullable=True)
    timestamp  = db.Column(db.DateTime,    default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':         self.id,
            'user_id':    self.user_id,
            'action':     self.action,
            'status':     self.status,
            'ip_address': self.ip_address,
            'user_agent': self.user_agent,
            'details':    self.details,
            'timestamp':  self.timestamp.isoformat() if self.timestamp else None,
        }

    def __repr__(self):
        return f"<AuditLog {self.action}/{self.status}>"


class PlagiarismFlag(db.Model):
    """
    [G] Signalement de similarité entre deux soumissions étudiantes.
    Nécessite une review manuelle d'un instructeur/admin.
    """
    __tablename__ = 'plagiarism_flags'
    id            = db.Column(db.Integer,     primary_key=True)
    submission_id = db.Column(db.Integer,     db.ForeignKey('submissions.id'), nullable=False)
    similar_to_id = db.Column(db.Integer,     db.ForeignKey('submissions.id'), nullable=False)
    similarity    = db.Column(db.Float,       nullable=False)
    method        = db.Column(db.String(50),  nullable=False)   # ast_hash | tfidf
    detail        = db.Column(db.String(512), nullable=True)
    reviewed      = db.Column(db.Boolean,     default=False, nullable=False)
    created_at    = db.Column(db.DateTime,    default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':            self.id,
            'submission_id': self.submission_id,
            'similar_to_id': self.similar_to_id,
            'similarity':    self.similarity,
            'method':        self.method,
            'detail':        self.detail,
            'reviewed':      self.reviewed,
            'created_at':    self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<PlagiarismFlag sub={self.submission_id} sim={self.similarity:.2f}>"


# ═══════════════════════════════════════════════════════════════════════════════
# Assistant TP pédagogique pas-à-pas
# ═══════════════════════════════════════════════════════════════════════════════

class TPGuideSession(db.Model):
    """Session d'accompagnement guidé sur un sujet de TP."""
    __tablename__ = 'tp_guide_sessions'
    id            = db.Column(db.Integer, primary_key=True)
    student_id    = db.Column(db.Integer, db.ForeignKey('students.id'), nullable=False)
    tp_title      = db.Column(db.String(200), nullable=True)
    tp_content    = db.Column(db.Text, nullable=False)   # Texte brut du sujet
    steps         = db.Column(db.JSON, nullable=True)    # Étapes parsées par GPT-4o
    current_step  = db.Column(db.Integer, default=0)
    status        = db.Column(db.String(20), default='active')  # active | completed
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':           self.id,
            'student_id':   self.student_id,
            'tp_title':     self.tp_title,
            'steps':        self.steps,
            'current_step': self.current_step,
            'status':       self.status,
            'created_at':   self.created_at.isoformat() if self.created_at else None,
        }


class TPGuideMessage(db.Model):
    """Message échangé dans une session de guidage TP."""
    __tablename__ = 'tp_guide_messages'
    id         = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey('tp_guide_sessions.id'), nullable=False)
    step_index = db.Column(db.Integer, nullable=False)
    role       = db.Column(db.String(20), nullable=False)   # user | assistant | hint
    content    = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':         self.id,
            'session_id': self.session_id,
            'step_index': self.step_index,
            'role':       self.role,
            'content':    self.content,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


# ═══════════════════════════════════════════════════════════════════════════════
# Analytics conversationnels + Timeline de code
# ═══════════════════════════════════════════════════════════════════════════════

class ConversationAnalysis(db.Model):
    """Analyse passive de la qualité des prompts issus des interactions quotidiennes."""
    __tablename__ = 'conversation_analyses'
    id                = db.Column(db.Integer, primary_key=True)
    student_id        = db.Column(db.Integer, db.ForeignKey('students.id'), nullable=False)
    message_text      = db.Column(db.Text, nullable=False)
    # free_chat | tp_exercise | learning
    context           = db.Column(db.String(50), nullable=False, default='free_chat')
    quality_score     = db.Column(db.Integer, nullable=True)
    clarity           = db.Column(db.Integer, nullable=True)
    specificity       = db.Column(db.Integer, nullable=True)
    contextualization = db.Column(db.Integer, nullable=True)
    structure         = db.Column(db.Integer, nullable=True)
    strengths         = db.Column(db.JSON, nullable=True)
    weaknesses        = db.Column(db.JSON, nullable=True)
    suggestions       = db.Column(db.JSON, nullable=True)
    created_at        = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':                self.id,
            'student_id':        self.student_id,
            'message_text':      self.message_text,
            'context':           self.context,
            'quality_score':     self.quality_score,
            'clarity':           self.clarity,
            'specificity':       self.specificity,
            'contextualization': self.contextualization,
            'structure':         self.structure,
            'strengths':         self.strengths,
            'weaknesses':        self.weaknesses,
            'suggestions':       self.suggestions,
            'created_at':        self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<ConversationAnalysis {self.id} ctx={self.context} score={self.quality_score}>"


class CodeSnapshot(db.Model):
    """Snapshot périodique (toutes les 10s) du code tapé dans l'éditeur."""
    __tablename__ = 'code_snapshots'
    id            = db.Column(db.Integer, primary_key=True)
    student_id    = db.Column(db.Integer, db.ForeignKey('students.id'), nullable=False)
    exercise_id   = db.Column(db.Integer, nullable=True)
    timestamp     = db.Column(db.DateTime, default=datetime.utcnow)
    code_snapshot = db.Column(db.Text, nullable=False)
    lines_added   = db.Column(db.Integer, default=0)
    lines_removed = db.Column(db.Integer, default=0)
    char_delta    = db.Column(db.Integer, default=0)
    # True si charDelta > 50 et événement paste détecté côté frontend
    is_paste          = db.Column(db.Boolean, default=False)
    total_chars       = db.Column(db.Integer, default=0)
    # Sortie d'exécution (uniquement pour les snapshots déclenchés par "Exécuter")
    execution_output  = db.Column(db.Text, nullable=True)
    execution_success = db.Column(db.Boolean, nullable=True)

    def to_dict(self):
        return {
            'id':                self.id,
            'student_id':        self.student_id,
            'exercise_id':       self.exercise_id,
            'timestamp':         self.timestamp.isoformat() if self.timestamp else None,
            'code_snapshot':     self.code_snapshot,
            'lines_added':       self.lines_added,
            'lines_removed':     self.lines_removed,
            'char_delta':        self.char_delta,
            'is_paste':          self.is_paste,
            'total_chars':       self.total_chars,
            'execution_output':  self.execution_output,
            'execution_success': self.execution_success,
        }

    def __repr__(self):
        return f"<CodeSnapshot {self.id} paste={self.is_paste}>"
