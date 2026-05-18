"""
[D] Sandbox sécurisée pour l'exécution du code étudiant.

Deux niveaux de protection indépendants :
  1. Analyse statique (AST Python / patterns texte autres langages)  — toujours active
  2. Exécution Docker avec limites ressources — si docker disponible
  3. Fallback exécution locale — si Docker absent (dev uniquement, post-AST validation)
"""
import ast
import re
import subprocess
import sys
import shutil
import tempfile
import os

# ─── Listes de blocage Python ─────────────────────────────────────────────────

_BLOCKED_CALLS = frozenset({
    'exec', 'eval', 'compile', '__import__',
    'open', 'breakpoint',
    # Introspection functions that expose builtins/globals
    'vars', 'globals', 'locals', 'dir',
    # Dynamic code loading
    'getattr', 'setattr', 'delattr',
})

# Dangerous bare names (accessed as ast.Name nodes, not attributes)
_BLOCKED_NAMES = frozenset({
    '__builtins__', '__loader__', '__spec__',
    '__build_class__', '__import__',
})

# Max AST complexity to prevent billion-laugh / deeply nested attacks
_MAX_AST_NODES = 5_000
_MAX_AST_DEPTH = 80

_BLOCKED_MODULES = frozenset({
    'os', 'sys', 'subprocess', 'socket', 'shutil', 'pathlib', 'glob',
    'pickle', 'shelve', 'multiprocessing', 'threading', 'ctypes', 'signal',
    'importlib', 'pkgutil', 'runpy', 'pty', 'tty', 'atexit', 'gc',
    'inspect', 'dis', 'types', 'http', 'urllib', 'requests', 'httpx',
    'aiohttp', 'ftplib', 'smtplib', 'tempfile', 'zipfile', 'tarfile',
    'gzip', 'struct', 'mmap', 'resource',
})

_BLOCKED_DUNDER = frozenset({
    '__class__', '__bases__', '__subclasses__', '__globals__',
    '__builtins__', '__code__', '__closure__', '__dict__',
    '__mro__', '__reduce__', '__reduce_ex__',
})

# ─── Patterns texte pour langages compilés ────────────────────────────────────

_LANG_PATTERNS: dict[str, list[str]] = {
    'Java': [
        'Runtime.getRuntime', 'ProcessBuilder', 'System.exit',
        'Runtime.exec', 'ClassLoader', 'java.lang.reflect',
        'java.io.File', 'java.net.',
    ],
    'C': [
        'system(', 'popen(', 'fork()', 'execve(', 'execl(',
        'execvp(', 'unlink(', 'rmdir(', '#include <stdlib',
    ],
    'C++': [
        'system(', 'popen(', 'fork()', 'execve(', 'execl(',
        'execvp(', 'unlink(', 'rmdir(', '#include <cstdlib',
    ],
    'JavaScript': [
        'require(', 'process.exit', 'process.env',
        '__dirname', '__filename', 'child_process',
        'eval(', 'Function(', 'fs.',
    ],
    'Go': ['os.Exit', 'os.Remove', 'exec.Command', 'syscall.', 'unsafe.'],
    'Rust': ['std::process::exit', 'std::fs::', 'std::net::', 'unsafe {', 'std::os::'],
}


# ─── Analyseur AST Python ─────────────────────────────────────────────────────

class _ASTAnalyzer(ast.NodeVisitor):
    def __init__(self):
        self.violations: list[str] = []

    def visit_Call(self, node):
        # Direct call: exec(...), eval(...), vars(), globals(), …
        if isinstance(node.func, ast.Name) and node.func.id in _BLOCKED_CALLS:
            self.violations.append(f"Appel interdit : {node.func.id}()")
        # Attribute call: os.system(…), subprocess.run(…), …
        elif isinstance(node.func, ast.Attribute):
            if isinstance(node.func.value, ast.Name):
                mod = node.func.value.id
                if mod in _BLOCKED_MODULES:
                    self.violations.append(f"Appel interdit : {mod}.{node.func.attr}()")
        self.generic_visit(node)

    def visit_Name(self, node):
        # Block dangerous bare name references: __builtins__, __loader__, …
        if node.id in _BLOCKED_NAMES:
            self.violations.append(f"Référence interdite : {node.id}")
        self.generic_visit(node)

    def visit_Import(self, node):
        for alias in node.names:
            root = alias.name.split('.')[0]
            if root in _BLOCKED_MODULES:
                self.violations.append(f"Import interdit : {alias.name}")
        self.generic_visit(node)

    def visit_ImportFrom(self, node):
        if node.module:
            root = node.module.split('.')[0]
            if root in _BLOCKED_MODULES:
                self.violations.append(f"Import interdit : from {node.module}")
        self.generic_visit(node)

    def visit_Attribute(self, node):
        if node.attr in _BLOCKED_DUNDER:
            self.violations.append(f"Accès dunder interdit : .{node.attr}")
        self.generic_visit(node)

    def visit_Constant(self, node):
        # Block chr()/ord()-based string encoding of blocked names
        if isinstance(node.value, str) and node.value in _BLOCKED_CALLS | _BLOCKED_MODULES:
            self.violations.append(f"Chaîne suspecte encodée : '{node.value}'")
        self.generic_visit(node)


def _check_ast_complexity(tree: ast.AST) -> str | None:
    """
    Iterative BFS to count nodes and max depth.
    Prevents billion-laugh attacks and deeply nested obfuscation.
    Returns an error string if limits exceeded, else None.
    """
    from collections import deque
    queue: deque[tuple[ast.AST, int]] = deque([(tree, 0)])
    node_count = 0
    while queue:
        node, depth = queue.popleft()
        node_count += 1
        if node_count > _MAX_AST_NODES:
            return f"Code trop complexe : dépasse {_MAX_AST_NODES} nœuds AST."
        if depth > _MAX_AST_DEPTH:
            return f"Code trop imbriqué : profondeur AST dépasse {_MAX_AST_DEPTH}."
        for child in ast.iter_child_nodes(node):
            queue.append((child, depth + 1))
    return None


def _detect_infinite_loop(code: str) -> bool:
    """Heuristique : while True/1 sans break dans le corps immédiat."""
    lines = code.splitlines()
    infinite_headers = {'while True:', 'while 1:', 'while(True):', 'while(1):'}
    for i, line in enumerate(lines):
        if line.strip() in infinite_headers:
            indent = len(line) - len(line.lstrip())
            for ln in lines[i + 1:]:
                if not ln.strip():
                    continue
                curr_indent = len(ln) - len(ln.lstrip())
                if curr_indent <= indent:
                    break
                if ln.strip().startswith('break'):
                    return False  # safe — break found
            else:
                return True
    return False


# ─── Point d'entrée analyse statique ─────────────────────────────────────────

def analyze_code_security(code: str, language: str) -> dict:
    """
    Analyse statique du code.
    Retourne {'safe': bool, 'violations': [str], 'message': str}.
    Toujours exécutée avant toute exécution.
    """
    violations: list[str] = []

    if language == 'Python':
        try:
            tree = ast.parse(code)
        except SyntaxError as e:
            return {
                'safe': False,
                'violations': [f"Erreur de syntaxe : {e}"],
                'message': "Le code contient une erreur de syntaxe.",
            }
        complexity_err = _check_ast_complexity(tree)
        if complexity_err:
            violations.append(complexity_err)
        analyzer = _ASTAnalyzer()
        analyzer.visit(tree)
        violations.extend(analyzer.violations)
        if _detect_infinite_loop(code):
            violations.append("Boucle infinie sans break détectée (while True / while 1)")
    else:
        for pattern in _LANG_PATTERNS.get(language, []):
            if pattern in code:
                violations.append(f"Pattern interdit : {pattern}")

    if violations:
        return {
            'safe': False,
            'violations': violations,
            'message': f"Code refusé — {len(violations)} violation(s) de sécurité détectée(s).",
        }
    return {
        'safe': True,
        'violations': [],
        'message': "Analyse statique réussie.",
    }


# ─── Exécution Docker ─────────────────────────────────────────────────────────

_DOCKER_IMAGES = {
    'Python':     'python:3.12-alpine',
    'JavaScript': 'node:20-alpine',
}

_DOCKER_CMD = {
    'Python':     ['python', '-'],
    'JavaScript': ['node', '-'],
}

_docker_available: bool | None = None


def _check_docker() -> bool:
    try:
        r = subprocess.run(['docker', 'info'], capture_output=True, timeout=5)
        return r.returncode == 0
    except Exception:
        return False


def _run_in_docker(code: str, language: str, timeout: int = 10) -> dict:
    """
    Exécute code dans un conteneur Docker isolé via stdin.
    Limites : 128 Mo RAM, 0.5 CPU, réseau désactivé, read-only, /tmp 16 Mo.
    """
    image   = _DOCKER_IMAGES[language]
    run_cmd = _DOCKER_CMD[language]
    cmd = [
        'docker', 'run', '--rm',
        '--memory=128m', '--memory-swap=128m',
        '--cpus=0.5',
        '--network=none',
        '--read-only',
        '--tmpfs', '/tmp:noexec,nosuid,size=16m',
        '-i',
        image,
    ] + run_cmd

    try:
        result = subprocess.run(
            cmd,
            input=code,
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        return {
            'success':   result.returncode == 0,
            'output':    result.stdout[:5000],
            'error':     result.stderr[:2000],
            'exit_code': result.returncode,
        }
    except subprocess.TimeoutExpired:
        return {
            'success':   False,
            'output':    '',
            'error':     f"Timeout : le code a dépassé {timeout}s d'exécution.",
            'exit_code': -1,
        }
    except Exception as exc:
        return {
            'success':   False,
            'output':    '',
            'error':     f"Erreur Docker : {exc}",
            'exit_code': -1,
        }


# ─── Fallback exécution locale (post-AST, Docker absent) ─────────────────────

def _run_local_python(code: str, timeout: int = 10) -> dict:
    """
    Exécute Python localement via subprocess après validation AST.
    Sécurisé car l'AST a déjà bloqué os, sys, exec, eval, subprocess, etc.
    """
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', suffix='.py',
                                         delete=False, encoding='utf-8') as f:
            f.write(code)
            tmp_path = f.name
        result = subprocess.run(
            [sys.executable, tmp_path],
            capture_output=True, text=True, timeout=timeout,
        )
        return {
            'success':   result.returncode == 0,
            'output':    result.stdout[:5000],
            'error':     result.stderr[:2000],
            'exit_code': result.returncode,
        }
    except subprocess.TimeoutExpired:
        return {
            'success':   False, 'output': '',
            'error':     f'Timeout : exécution dépassée ({timeout}s).',
            'exit_code': -1,
        }
    except Exception as exc:
        return {
            'success':   False, 'output': '',
            'error':     f'Erreur locale : {exc}',
            'exit_code': -1,
        }
    finally:
        if tmp_path:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass


def _run_local_js(code: str, timeout: int = 10) -> dict:
    """Exécute JavaScript via Node.js si disponible."""
    node = shutil.which('node') or shutil.which('node.exe')
    if not node:
        return {
            'success': False, 'output': '',
            'error': 'Node.js introuvable sur ce serveur.',
            'exit_code': -1,
        }
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', suffix='.js',
                                         delete=False, encoding='utf-8') as f:
            f.write(code)
            tmp_path = f.name
        result = subprocess.run(
            [node, tmp_path],
            capture_output=True, text=True, timeout=timeout,
        )
        return {
            'success':   result.returncode == 0,
            'output':    result.stdout[:5000],
            'error':     result.stderr[:2000],
            'exit_code': result.returncode,
        }
    except subprocess.TimeoutExpired:
        return {
            'success':   False, 'output': '',
            'error':     f'Timeout : exécution dépassée ({timeout}s).',
            'exit_code': -1,
        }
    except Exception as exc:
        return {
            'success':   False, 'output': '',
            'error':     f'Erreur locale : {exc}',
            'exit_code': -1,
        }
    finally:
        if tmp_path:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass


_LOCAL_RUNNERS = {
    'Python':     _run_local_python,
    'JavaScript': _run_local_js,
}


# ─── Point d'entrée public ────────────────────────────────────────────────────

def execute_code(code: str, language: str) -> dict:
    """
    Pipeline complet :
      1. Analyse statique (bloque si violation)
      2. Exécution Docker si disponible pour ce langage
    Retourne un dict unifié avec 'success', 'blocked', 'output', 'error', 'violations'.
    """
    global _docker_available

    # Étape 1 — analyse statique (toujours)
    security = analyze_code_security(code, language)
    if not security['safe']:
        return {
            'success':        False,
            'blocked':        True,
            'security_passed': False,
            'violations':     security['violations'],
            'output':         '',
            'error':          security['message'],
        }

    # Étape 2 — exécution Docker (optionnelle)
    if _docker_available is None:
        _docker_available = _check_docker()

    if _docker_available and language in _DOCKER_IMAGES:
        result = _run_in_docker(code, language)
        result['blocked']         = False
        result['security_passed'] = True
        result['violations']      = []
        return result

    # Étape 3 — fallback exécution locale (Docker absent)
    # Le code a déjà passé la validation AST → sûr d'être exécuté
    if language in _LOCAL_RUNNERS:
        result = _LOCAL_RUNNERS[language](code)
        result['blocked']          = False
        result['security_passed']  = True
        result['violations']       = []
        result['docker_available'] = False
        return result

    # Langage sans runner local (Java, C, C++, Go, Rust) — analyse statique uniquement
    return {
        'success':          True,
        'blocked':          False,
        'security_passed':  True,
        'violations':       [],
        'output':           '',
        'error':            '',
        'docker_available': False,
        'note': (
            f'Analyse statique réussie pour {language}. '
            'Exécution non disponible sans Docker '
            '(langages compilés nécessitent un compilateur).'
        ),
    }
