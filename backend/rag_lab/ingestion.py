import json
import re
import unicodedata
from collections import Counter
from math import sqrt
from pathlib import Path
from typing import Literal

from langchain_text_splitters import RecursiveCharacterTextSplitter
from markdown_it import MarkdownIt
from pydantic import BaseModel, Field, model_validator

from .config import EMBEDDING_MODEL
from .document_metadata import DocumentMetadata
from .docling_pdf import DoclingOptions, comparison_view, convert_pdf, section_blocks
from .pdf_layout import parse_pdf
from .providers import embeddings


class ChunkConfig(BaseModel):
    strategy: Literal["fixed", "recursive"]
    size: int = Field(ge=100, le=4000)
    overlap: int = Field(ge=0, le=1000)

    @model_validator(mode="after")
    def valid_overlap(self):
        if self.overlap >= self.size:
            raise ValueError("O overlap precisa ser menor que o tamanho do trecho.")
        return self


class StructuralConfig(BaseModel):
    strategy: Literal["structural"] = "structural"


class SemanticConfig(BaseModel):
    strategy: Literal["semantic"] = "semantic"
    similarity: float = Field(0.55, ge=0, le=1)


def markdown_blocks(text, metadata):
    lines = text.splitlines(keepends=True)
    tokens = MarkdownIt("commonmark").parse(text)
    boundaries = [(0, None, 0, 0)]
    for index, token in enumerate(tokens):
        if token.type == "heading_open" and token.level == 0 and token.map:
            start, end = token.map
            boundaries.append((start, tokens[index + 1].content, int(token.tag[1]), end))
    scope = []
    output = []
    for index, (start, title, level, heading_end) in enumerate(boundaries):
        end = boundaries[index + 1][0] if index + 1 < len(boundaries) else len(lines)
        while scope and scope[-1][0] >= level:
            scope.pop()
        inherited = scope[-1][1] if scope else metadata
        body = "".join(lines[heading_end:end])
        annotation = re.match(r"\s*<!--\s*rag:\s*([^\r\n]+?)\s*-->[ \t]*(?:\r?\n|$)", body)
        if annotation:
            try:
                overrides = DocumentMetadata.model_validate(json.loads(annotation[1])).model_dump(mode="json", exclude_unset=True)
                inherited = DocumentMetadata.model_validate({**inherited, **overrides}).model_dump(mode="json", exclude_none=True)
            except ValueError as exc:
                raise ValueError(f"Metadados inválidos na seção {title or 'Introdução'}.") from exc
            body = body[annotation.end():]
        scope.append((level, inherited))
        content = "".join(lines[start:heading_end]) + body
        if content.strip():
            output.append({"kind": "section", "section": title, "text": content, "metadata": inherited})
    return output


def repeated_margins(pages):
    counts = Counter()
    for page in pages:
        counts.update({line.strip() for line in page["margins"] if line.strip()})
    return {text for text, count in counts.items() if count >= max(2, len(pages) / 2)}


def normalized(text):
    text = unicodedata.normalize("NFC", text).replace("\r\n", "\n").replace("\u00ad", "").replace("\u00a0", " ")
    return re.sub(r"\n{3,}", "\n\n", "\n".join(line.rstrip() for line in text.split("\n"))).strip()


def semantic_pieces(text, threshold):
    pieces = RecursiveCharacterTextSplitter(chunk_size=700, chunk_overlap=0, add_start_index=True)
    paragraphs = list(re.finditer(r"\S(?:.*?)(?=\n[ \t]*\n|\Z)", text, re.DOTALL))
    units = [(unit.page_content, match.start() + unit.metadata["start_index"])
             for match in paragraphs for unit in pieces.create_documents([match[0]])]
    if len(units) <= 1:
        return [(text, 0)], []
    if len(units) > 400:
        raise ValueError("Este bloco tem mais de 400 unidades para análise semântica. Divida o documento.")
    vectors = []
    for start in range(0, len(units), 24):
        vectors.extend(embeddings([content for content, _ in units[start:start + 24]], EMBEDDING_MODEL))
    cuts = [0]
    decisions = []
    for index, (left, right) in enumerate(zip(vectors, vectors[1:]), start=1):
        norm = sqrt(sum(x * x for x in left) * sum(x * x for x in right))
        score = sum(x * y for x, y in zip(left, right)) / norm if norm else 0
        offset = units[index][1]
        cut = score < threshold or offset - cuts[-1] >= 2200
        decisions.append({"offset": offset, "score": round(score, 3), "cut": cut, "reason": "similarity" if score < threshold else "size" if cut else None})
        if cut:
            cuts.append(offset)
    return [(text[start:end], start) for start, end in zip(cuts, cuts[1:] + [len(text)])], decisions


def preview(name, raw, config, metadata=None, clean=False, pdf_parser=None, docling_options=None):
    metadata = (metadata or DocumentMetadata()).model_dump(mode="json", exclude_none=True)
    extension = Path(name).suffix.lower()
    pdf_parser = pdf_parser or ("docling" if extension == ".pdf" else "plain")
    use_docling = extension == ".pdf" and pdf_parser == "docling"
    docling = None
    if config.strategy == "structural" and extension != ".md" and not use_docling:
        raise ValueError("A estratégia Estrutural está disponível para Markdown e PDFs processados com Docling.")
    if use_docling:
        docling = convert_pdf(name, raw, docling_options or DoclingOptions())
        extracted = [{"page": page["page"], "text": page["markdown"]} for page in docling["pages"]]
        if config.strategy == "structural":
            pages = [{"page": None, "blocks": list(section_blocks(docling["pages"]))}]
        else:
            pages = [{"page": page["page"], "blocks": page["blocks"]} for page in docling["pages"]]
    elif extension == ".pdf":
        try:
            pages = parse_pdf(raw)
        except ValueError:
            raise
        except Exception:
            raise ValueError("Não foi possível extrair texto deste PDF.") from None
    elif extension in {".md", ".txt"}:
        try:
            text = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            raise ValueError("Salve o texto usando a codificação UTF-8.") from None
        blocks = [{"kind": "text", "text": text, "metadata": metadata}]
        if extension == ".md" and (config.strategy == "structural" or "<!-- rag:" in text):
            blocks = markdown_blocks(text, metadata)
        pages = [{"page": None, "raw": text, "blocks": blocks}]
    else:
        raise ValueError("Use um PDF, Markdown ou TXT.")
    margins = repeated_margins(pages) if extension == ".pdf" and clean and not use_docling else set()
    splitter = RecursiveCharacterTextSplitter(chunk_size=config.size, chunk_overlap=config.overlap, add_start_index=True) if config.strategy == "recursive" else None
    chunks, blocks, boundaries = [], [], []
    for page in pages:
        prepared = page["blocks"]
        if extension == ".pdf" and pdf_parser == "plain":
            prepared = [{"kind": "text", "text": page["raw"]}]
        for block in prepared:
            text = block["text"]
            if clean and block["kind"] != "table":
                text = normalized("\n".join(line for line in text.split("\n") if line.strip() not in margins))
            if not text.strip():
                continue
            block_id = len(blocks) + 1
            tags = block.get("metadata", metadata)
            provenance = block.get("pages", [])
            first_page = provenance[0] if provenance else page["page"]
            blocks.append({**block, "id": block_id, "text": text, "page": first_page, "metadata": tags})
            if block["kind"] == "table":
                pieces = [(line, offset) for offset, line in line_offsets(text)]
            elif config.strategy == "semantic":
                pieces, decisions = semantic_pieces(text, config.similarity)
                boundaries.extend(dict(item, block=block_id) for item in decisions)
            elif config.strategy == "fixed":
                stride = config.size - config.overlap
                offsets = range(0, len(text) - config.overlap, stride) if len(text) > config.size else [0]
                pieces = [(text[start:start + config.size], start) for start in offsets]
            elif splitter:
                pieces = [(item.page_content, item.metadata["start_index"]) for item in splitter.create_documents([text])]
            else:
                pieces = [(text, 0)]
            position = {"page": first_page, "section": block.get("section")}
            if provenance:
                position["pages"] = provenance
            chunks.extend({"text": piece, **position, "offset": offset, "block": block_id, "metadata": tags}
                          for piece, offset in pieces if piece.strip())
    if not chunks and not docling:
        raise ValueError("O arquivo não tem texto extraível. PDFs digitalizados precisam de OCR.")
    if len(chunks) > 1500:
        raise ValueError("A prévia ultrapassou 1.500 trechos. Divida o arquivo ou ajuste a estratégia.")
    if not docling:
        extracted = [{"page": page["page"], "text": page["raw"]} for page in pages]
    processing = {"clean": clean, "pdf_parser": pdf_parser}
    if docling:
        processing["docling"] = docling["options"]
    return {"name": name, "config": config.model_dump(), "metadata": metadata,
            "processing": processing, "chunks": chunks, "blocks": blocks, "extracted": extracted,
            "removed_margins": docling["removed_margins"] if docling else sorted(margins),
            "semantic_boundaries": boundaries,
            **({"docling": comparison_view(docling)} if docling else {})}


def line_offsets(text):
    offset = 0
    for line in text.splitlines(keepends=True):
        yield offset, line.rstrip("\r\n")
        offset += len(line)
