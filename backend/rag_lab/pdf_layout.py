from io import BytesIO

import pdfplumber


def page_blocks(page):
    tables = sorted(page.find_tables(), key=lambda table: table.bbox[1])
    middle = page.width / 2
    gutter = 8
    y = 0
    blocks = []

    def add_region(start, end, columns=False):
        if end <= start:
            return
        region = page.crop((0, start, page.width, end))
        areas = [region]
        if columns:
            areas = [region.crop((0, start, middle, end)),
                     region.crop((middle, start, page.width, end))]
        for area in areas:
            text = area.extract_text() or ""
            if text.strip():
                blocks.append({"kind": "text", "text": text})

    def add_text(start, end):
        if end <= start:
            return
        region = page.crop((0, start, page.width, end))
        words = region.extract_words()
        left_count = sum(word["x1"] <= middle - gutter for word in words)
        right_count = sum(word["x0"] >= middle + gutter for word in words)
        spanning = [word for word in words if word["x1"] > middle - gutter and word["x0"] < middle + gutter]
        if min(left_count, right_count) < 5 or len(spanning) > len(words) * 0.12:
            add_region(start, end)
            return
        bands = []
        for word in sorted(spanning, key=lambda item: item["top"]):
            top, bottom = max(start, word["top"] - 2), min(end, word["bottom"] + 2)
            if bands and top <= bands[-1][1]:
                bands[-1][1] = max(bands[-1][1], bottom)
            else:
                bands.append([top, bottom])
        for top, bottom in bands:
            add_region(start, top, columns=True)
            add_region(top, bottom)
            start = bottom
        add_region(start, end, columns=True)

    for table in tables:
        top, bottom = table.bbox[1], table.bbox[3]
        if top < y:
            continue
        add_text(y, top)
        rows = [[" ".join((cell or "").split()) for cell in row] for row in table.extract()]
        if rows:
            headers, *body = rows
            lines = [
                " · ".join(f"{header}: {value}" if header else value
                            for header, value in zip(headers, row) if value)
                for row in body
            ]
            blocks.append({"kind": "table", "text": "\n".join(lines) or " · ".join(headers), "rows": rows})
        y = bottom
    add_text(y, page.height)
    return blocks


def parse_pdf(raw):
    with pdfplumber.open(BytesIO(raw)) as pdf:
        if len(pdf.pages) > 200:
            raise ValueError("Envie um PDF com até 200 páginas.")
        parsed = []
        for number, page in enumerate(pdf.pages, start=1):
            lines = (page.extract_text() or "").splitlines()
            parsed.append({"page": number, "raw": page.extract_text(use_text_flow=True) or "",
                           "margins": lines[:1] + lines[-1:], "blocks": page_blocks(page)})
        return parsed
