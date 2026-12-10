"""Convert PDFs through the local Docling service and retain page provenance."""

from time import monotonic
from typing import Literal

import httpx
from pydantic import BaseModel

from .config import DOCLING_URL

PAGE_BREAK = "<!-- elevate:docling-page -->"


class DoclingOptions(BaseModel):
    tables: bool = True
    table_mode: Literal["fast", "accurate"] = "accurate"
    ocr: bool = False


class DoclingError(RuntimeError):
    pass


def convert_pdf(name, raw, options):
    form = {
        "to_formats": ["md", "json"],
        "do_table_structure": str(options.tables).lower(),
        "table_mode": options.table_mode,
        "do_ocr": str(options.ocr).lower(),
        "do_pdf_heading_hierarchy": "true",
        "include_images": "false",
        "image_export_mode": "placeholder",
        "md_page_break_placeholder": PAGE_BREAK,
        "document_timeout": "220",
        "abort_on_error": "false",
    }
    if options.ocr:
        form.update({"ocr_engine": "easyocr", "ocr_lang": ["pt", "en"]})
    start = monotonic()
    try:
        response = httpx.post(
            DOCLING_URL.rstrip("/") + "/v1/convert/file", data=form,
            files={"files": (name, raw, "application/pdf")}, timeout=httpx.Timeout(240, connect=5),
            trust_env=False,
        )
        response.raise_for_status()
        result = response.json()
    except httpx.ConnectError as exc:
        raise DoclingError("Docling indisponível. Inicie o serviço Docling do laboratório.") from exc
    except (httpx.HTTPError, ValueError) as exc:
        raise DoclingError("O Docling não concluiu a extração. Confira o serviço e tente novamente.") from exc
    document = result.get("document") or {}
    structure = document.get("json_content")
    if result.get("status") not in {"success", "partial_success"} or not isinstance(structure, dict):
        raise DoclingError("O Docling não retornou a estrutura do documento.")
    page_map, removed_margins = normalize_pages(structure, options.tables)
    markdown = document.get("md_content") or ""
    page_content = markdown.split(PAGE_BREAK)
    if len(page_content) == len(page_map):
        for page, content in zip(page_map, page_content):
            page["markdown"] = content.strip()
    return {
        "options": options.model_dump(), "status": result["status"],
        "seconds": result.get("processing_time") or monotonic() - start,
        "markdown": markdown.replace(PAGE_BREAK, "\n\n"), "pages": page_map, "removed_margins": removed_margins,
    }


def comparison_view(extraction):
    return {**extraction, "pages": [
        {key: value for key, value in page.items() if key != "blocks"} for page in extraction["pages"]
    ]}


def source_items(document, parent):
    for child in parent.get("children", []):
        reference = child.get("$ref", "").split("/")
        if len(reference) != 3:
            continue
        _, kind, position = reference
        collection = document.get(kind, [])
        if not position.isdecimal() or int(position) >= len(collection):
            continue
        item = collection[int(position)]
        if kind != "groups":
            yield item
        yield from source_items(document, item)


def table_matrix(data):
    if grid := data.get("grid"):
        return [[(cell.get("text") or "").strip() for cell in line] for line in grid]
    width, height = data.get("num_cols", 0), data.get("num_rows", 0)
    if not width or not height or width * height > 20000:
        return []
    rows = [[""] * width for _ in range(height)]
    for cell in data.get("table_cells", []):
        row, col = cell.get("start_row_offset_idx"), cell.get("start_col_offset_idx")
        if row is not None and col is not None and 0 <= row < height and 0 <= col < width:
            rows[row][col] = (cell.get("text") or "").strip()
    return rows


def table_text(rows):
    headers, *body = rows
    return "\n".join(" · ".join(f"{key}: {value}" if key else value
                               for key, value in zip(headers, row) if value) for row in body) or " · ".join(headers)


def markdown_table(rows):
    def row(values):
        return "| " + " | ".join(value.replace("|", "\\|").replace("\n", " ") for value in values) + " |"
    return "\n".join([row(rows[0]), row(["---"] * len(rows[0])), *map(row, rows[1:])])


def normalize_pages(document, tables_enabled):
    pages = {int(number): [] for number in document.get("pages", {})}
    removed_margins = set()
    last_page = min(pages, default=1)
    for item in source_items(document, document.get("body", {})):
        label = item.get("label")
        if label in {"page_header", "page_footer"}:
            if text := (item.get("text") or "").strip():
                removed_margins.add(text)
            continue
        provenance = sorted({point["page_no"] for point in item.get("prov", []) if point.get("page_no")})
        page = provenance[0] if provenance else last_page
        last_page = page
        rows = table_matrix(item.get("data") or {}) if label == "table" else []
        if tables_enabled and any(any(row) for row in rows):
            block = {"kind": "table", "text": table_text(rows), "markdown": markdown_table(rows), "rows": rows}
        else:
            text = (item.get("text") or "").strip()
            if not text:
                continue
            if label in {"title", "section_header"}:
                level = 1 if label == "title" else max(1, min(int(item.get("level") or 1), 6))
                block = {"kind": "heading", "text": text, "markdown": "#" * level + " " + text}
            else:
                block = {"kind": "text", "text": text, "markdown": text}
        pages.setdefault(page, []).append({**block, "pages": provenance or [page]})
    normalized = [
        {"page": number, "markdown": "\n\n".join(block["markdown"] for block in blocks),
         "tables": [block["rows"] for block in blocks if block["kind"] == "table"], "blocks": blocks}
        for number, blocks in sorted(pages.items())
    ]
    return normalized, sorted(removed_margins)


def section_blocks(pages):
    current = []
    for page in pages:
        for block in page["blocks"]:
            if block["kind"] == "heading" and current:
                yield join_section(current)
                current = []
            current.append(block)
    if current:
        yield join_section(current)


def join_section(blocks):
    first = blocks[0]
    return {
        "kind": "section", "section": first["text"] if first["kind"] == "heading" else None,
        "text": "\n\n".join(block["markdown"] if block["kind"] == "heading" else block["text"] for block in blocks),
        "pages": sorted({page for block in blocks for page in block["pages"]}),
    }
