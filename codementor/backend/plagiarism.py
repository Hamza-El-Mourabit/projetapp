"""
[G] Détection de similarité de code entre soumissions étudiantes.

Deux mécanismes complémentaires :
  1. Hash AST normalisé (Python) — copie structurelle après renommage des identifiants
  2. TF-IDF + similarité cosinus — similarité textuelle tous langages

Seuil de flag configurable via TFIDF_THRESHOLD.
"""
import ast
import hashlib
import re
from typing import List, Tuple

try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
    _SKLEARN_OK = True
except ImportError:
    _SKLEARN_OK = False

TFIDF_THRESHOLD = 0.85   # score cosinus à partir duquel on flag


# ─── Normalisation AST (Python) ───────────────────────────────────────────────

_BUILTINS = frozenset({
    'True', 'False', 'None', 'print', 'range', 'len', 'int', 'str', 'float',
    'list', 'dict', 'set', 'tuple', 'bool', 'input', 'type', 'isinstance',
    'enumerate', 'zip', 'map', 'filter', 'sorted', 'reversed', 'sum', 'min',
    'max', 'abs', 'round', 'open', 'iter', 'next', 'hasattr', 'getattr',
    'setattr', 'delattr', 'vars', 'dir', 'repr', 'format', 'hash', 'id',
    'Exception', 'ValueError', 'TypeError', 'IndexError', 'KeyError',
    'StopIteration', 'NotImplementedError', 'AttributeError',
    'return', 'yield', 'raise', 'pass', 'break', 'continue',
    'self', 'cls',
})


class _Renamer(ast.NodeTransformer):
    """Remplace tous les identifiants non-builtins par des placeholders X0, X1, …"""

    def __init__(self):
        self._map: dict[str, str] = {}
        self._n = 0

    def _get(self, name: str) -> str:
        if name in _BUILTINS:
            return name
        if name not in self._map:
            self._map[name] = f'X{self._n}'
            self._n += 1
        return self._map[name]

    def visit_Name(self, node):
        node.id = self._get(node.id)
        return node

    def visit_FunctionDef(self, node):
        node.name = self._get(node.name)
        self.generic_visit(node)
        return node

    def visit_AsyncFunctionDef(self, node):
        return self.visit_FunctionDef(node)

    def visit_ClassDef(self, node):
        node.name = self._get(node.name)
        self.generic_visit(node)
        return node

    def visit_arg(self, node):
        node.arg = self._get(node.arg)
        return node


def _normalize_python(code: str) -> str:
    """Supprime les commentaires et normalise les identifiants Python."""
    code = re.sub(r'#.*', '', code)
    try:
        tree = ast.parse(code)
        normalized = _Renamer().visit(tree)
        return ast.unparse(normalized)
    except Exception:
        return re.sub(r'\s+', ' ', code).strip()


def ast_hash(code: str, language: str = 'Python') -> str:
    """Hash SHA-256 de la structure normalisée du code."""
    if language == 'Python':
        normalized = _normalize_python(code)
    else:
        # Normalisation approx pour autres langages : remplacer identifiants
        normalized = re.sub(r'\b[a-zA-Z_]\w*\b', 'X', code)
        normalized = re.sub(r'\s+', ' ', normalized).strip()
    return hashlib.sha256(normalized.encode('utf-8')).hexdigest()


# ─── Similarité TF-IDF ────────────────────────────────────────────────────────

def _tokenize(code: str) -> str:
    """Nettoyage minimal avant vectorisation : supprime commentaires et normalise."""
    code = re.sub(r'#.*|//.*|/\*[\s\S]*?\*/', '', code)
    code = re.sub(r'["\'].*?["\']', 'STR', code)
    code = re.sub(r'\b\d+\b', 'NUM', code)
    return code


def tfidf_similarity(code_a: str, code_b: str) -> float:
    """Similarité cosinus TF-IDF entre deux codes source."""
    if not _SKLEARN_OK:
        return 0.0
    try:
        vec = TfidfVectorizer(analyzer='char_wb', ngram_range=(3, 5), min_df=1)
        matrix = vec.fit_transform([_tokenize(code_a), _tokenize(code_b)])
        return float(cosine_similarity(matrix[0], matrix[1])[0][0])
    except Exception:
        return 0.0


# ─── Point d'entrée public ────────────────────────────────────────────────────

def check_plagiarism(
    new_code: str,
    new_submission_id: int,
    existing: List[Tuple[int, str]],
    language: str = 'Python',
) -> list[dict]:
    """
    Compare la nouvelle soumission aux soumissions existantes du même exercice.

    Args:
        new_code:           code de la nouvelle soumission
        new_submission_id:  id de la nouvelle soumission (pour éviter auto-comparaison)
        existing:           liste de (submission_id, code) des autres étudiants
        language:           langage de programmation

    Returns:
        liste de dicts {submission_id, similarity, method, detail}
        vide si aucune similarité suspecte détectée
    """
    flags: list[dict] = []
    if not existing or not new_code.strip():
        return flags

    new_hash = ast_hash(new_code, language)

    for sub_id, sub_code in existing:
        if not sub_code or not sub_code.strip() or sub_id == new_submission_id:
            continue

        # Mécanisme 1 : hash AST — copie structurelle exacte
        if ast_hash(sub_code, language) == new_hash and new_code.strip() != sub_code.strip():
            flags.append({
                'submission_id': sub_id,
                'similarity':    1.0,
                'method':        'ast_hash',
                'detail':        'Structure AST identique après normalisation des identifiants.',
            })
            continue  # inutile de faire TF-IDF si déjà 100%

        # Mécanisme 2 : TF-IDF — similarité textuelle
        sim = tfidf_similarity(new_code, sub_code)
        if sim >= TFIDF_THRESHOLD:
            flags.append({
                'submission_id': sub_id,
                'similarity':    round(sim, 3),
                'method':        'tfidf',
                'detail':        f'Similarité textuelle TF-IDF : {sim:.1%}.',
            })

    return flags
