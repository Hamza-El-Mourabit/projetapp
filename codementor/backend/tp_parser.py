"""
Extraction du texte brut depuis un fichier TP (PDF / DOCX / TXT).
Retourne le texte nettoyé, prêt à être analysé par GPT-4o.
"""
import io
import re


def extract_text_from_file(file_bytes: bytes, filename: str) -> str:
    """
    Extrait le texte d'un fichier TP selon son extension.
    Supporte : .pdf, .docx, .doc, .txt
    Retourne le texte brut nettoyé (max 8000 chars pour ne pas exploser le contexte GPT).
    """
    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else 'txt'

    if ext == 'pdf':
        return _extract_pdf(file_bytes)
    elif ext in ('docx', 'doc'):
        return _extract_docx(file_bytes)
    elif ext == 'md':
        # Markdown → supprimer les balises de formatage, garder le texte brut
        try:
            raw = file_bytes.decode('utf-8')
        except UnicodeDecodeError:
            raw = file_bytes.decode('latin-1', errors='replace')
        # Supprimer les balises markdown (##, **, __, ``, etc.)
        raw = re.sub(r'^#{1,6}\s*', '', raw, flags=re.MULTILINE)  # titres
        raw = re.sub(r'\*{1,2}(.+?)\*{1,2}', r'\1', raw)          # gras/italique
        raw = re.sub(r'_{1,2}(.+?)_{1,2}', r'\1', raw)
        raw = re.sub(r'`{1,3}[^`]*`{1,3}', lambda m: m.group(), raw)  # garder le code
        return _clean(raw)
    else:
        # TXT ou format inconnu → décodage UTF-8 avec fallback latin-1
        try:
            return _clean(file_bytes.decode('utf-8'))
        except UnicodeDecodeError:
            return _clean(file_bytes.decode('latin-1', errors='replace'))


def _extract_pdf(file_bytes: bytes) -> str:
    try:
        import pdfplumber
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            parts = []
            for page in pdf.pages[:15]:   # Limite à 15 pages
                text = page.extract_text()
                if text:
                    parts.append(text)
        return _clean('\n'.join(parts))
    except Exception as e:
        raise ValueError(f"Impossible de lire le PDF : {e}")


def _extract_docx(file_bytes: bytes) -> str:
    try:
        from docx import Document
        doc = Document(io.BytesIO(file_bytes))
        parts = [p.text for p in doc.paragraphs if p.text.strip()]
        return _clean('\n'.join(parts))
    except Exception as e:
        raise ValueError(f"Impossible de lire le DOCX : {e}")


def _clean(text: str) -> str:
    """Nettoie le texte extrait : espaces multiples, lignes vides en excès."""
    text = re.sub(r'\r\n', '\n', text)
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()[:8000]
