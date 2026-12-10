import json
import re
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from hashlib import sha256
from uuid import NAMESPACE_URL, uuid4, uuid5

import tiktoken
from qdrant_client import QdrantClient, models

from .config import EMBEDDING_MODEL, QDRANT_URL
from .contract import DEFAULT_TOP_K, MODES
from .document_metadata import SearchFilters
from .providers import embeddings
from .store import active, db, dump, version

CONTEXT_TOKENS = 2200
qdrant = QdrantClient(url=QDRANT_URL, timeout=45)


def terms(text):
    return re.findall(r"[^\W_]+(?:-[^\W_]+)*", text.casefold())


def lexical_document(text, average):
    return models.Document(text=" ".join(terms(text)), model="Qdrant/bm25", options={
        "language": "none", "tokenizer": "whitespace", "avg_len": average,
    })


def record_points(snapshot, document_id):
    if not snapshot or not snapshot["documents"]:
        return
    cursor = None
    while True:
        points, cursor = qdrant.scroll(snapshot["id"], limit=100, offset=cursor, with_vectors=["dense"])
        for point in points:
            if point.payload["document_id"] != document_id:
                vector = point.vector["dense"] if snapshot["model"] == EMBEDDING_MODEL else None
                yield str(point.id), point.payload, vector
        if cursor is None:
            break


def searchable_metadata(metadata):
    data = dict(metadata)
    if data.get("valid_from") or data.get("valid_to"):
        for key, fallback in (("valid_from", date.min), ("valid_to", date.max)):
            data[key + "_day"] = date.fromisoformat(data[key]).toordinal() if data.get(key) else fallback.toordinal()
    return data


def install_version(connection, collection, previous, catalog, records, event):
    average = max(1.0, sum(len(terms(payload["text"])) for _, payload, _ in records) / max(1, len(records)))
    if qdrant.collection_exists(collection):
        qdrant.delete_collection(collection)
    dimension = None
    try:
        for start in range(0, max(1, len(records)), 24):
            batch = records[start:start + 24]
            missing = [payload["text"] for _, payload, vector in batch if vector is None]
            generated = iter(embeddings(missing, EMBEDDING_MODEL) if missing else ())
            points = []
            for point_id, payload, vector in batch:
                vector = next(generated) if vector is None else vector
                dimension = dimension or len(vector)
                points.append(models.PointStruct(id=point_id, payload={
                    **payload, "embedding_model": EMBEDDING_MODEL,
                }, vector={"dense": vector, "lexical": lexical_document(payload["text"], average)}))
            if start == 0:
                dimension = dimension or previous["dimension"]
                qdrant.create_collection(
                    collection, vectors_config={"dense": models.VectorParams(size=dimension, distance=models.Distance.COSINE)},
                    sparse_vectors_config={"lexical": models.SparseVectorParams(modifier=models.Modifier.IDF)},
                )
            if points:
                qdrant.upsert(collection, points, wait=True)
        connection.execute("INSERT INTO versions VALUES (?, ?, ?, ?)",
                           (collection, EMBEDDING_MODEL, dimension, dump(catalog)))
        connection.execute("INSERT INTO version_events(version, data) VALUES (?, ?)", (collection, dump(event)))
    except Exception:
        try:
            qdrant.delete_collection(collection)
        except Exception:
            pass
        raise


def publish(preview_id):
    with db(write=True) as connection:
        existing = connection.execute("SELECT version FROM publications WHERE preview = ?", (preview_id,)).fetchone()
        if existing:
            return {"version": existing["version"], "action": "unchanged"}
        row = connection.execute("SELECT data FROM previews WHERE id = ?", (preview_id,)).fetchone()
        if not row:
            raise KeyError("Prévia não encontrada.")
        new = json.loads(row["data"])
        if not new["chunks"]:
            raise ValueError("Nenhum trecho para publicar. Confira a extração ou ative o OCR.")
        previous = active(connection)
        identity = new.get("metadata", {}).get("source_id")
        document_id = sha256((f"source:{identity.casefold()}" if identity else new["name"]).encode()).hexdigest()[:16]
        collection = "elevate_" + uuid4().hex
        catalog = list(previous["documents"]) if previous else []
        before = next((doc for doc in catalog if doc["id"] == document_id), None)
        original = connection.execute("SELECT content FROM originals WHERE preview = ?", (preview_id,)).fetchone()
        source_hash = sha256(original["content"]).hexdigest() if original else None
        fingerprint = sha256(dump({key: new.get(key) for key in ("name", "config", "metadata", "processing", "chunks")}).encode()).hexdigest()
        if before and before.get("fingerprint") == fingerprint and before.get("sha256") == source_hash and previous["model"] == EMBEDDING_MODEL:
            connection.execute("INSERT INTO publications VALUES (?, ?)", (preview_id, previous["id"]))
            return {"version": previous["id"], "action": "unchanged"}
        after = {
            "id": document_id, "name": new["name"], "count": len(new["chunks"]), "config": new["config"],
            "original_preview": preview_id if original else None, "metadata": new.get("metadata", {}),
            "processing": new.get("processing", {}), "sha256": source_hash, "fingerprint": fingerprint,
        }
        catalog = [doc for doc in catalog if doc["id"] != document_id] + [after]
        records = list(record_points(previous, document_id))
        records.extend((str(uuid5(NAMESPACE_URL, f"{preview_id}/{index}")), {
            **chunk, "document_id": document_id, "source": new["name"], "number": index,
            "config": new["config"], "embedding_model": EMBEDDING_MODEL, "has_original": original is not None,
            "metadata": searchable_metadata(chunk.get("metadata", new.get("metadata", {}))),
        }, None) for index, chunk in enumerate(new["chunks"], start=1))
        action = "updated" if before else "added"
        install_version(connection, collection, previous, catalog, records,
                        {"action": action, "before": before, "after": after})
        connection.execute("INSERT INTO publications VALUES (?, ?)", (preview_id, collection))
    return {"version": collection, "action": action}


def archive_document(collection, document_id):
    with db(write=True) as connection:
        previous = active(connection)
        if not previous or previous["id"] != collection:
            raise RuntimeError("A versão ativa da base mudou. Recarregue a lista de documentos.")
        before = next((doc for doc in previous["documents"] if doc["id"] == document_id), None)
        if not before:
            raise KeyError("Documento não encontrado.")
        catalog = [doc for doc in previous["documents"] if doc["id"] != document_id]
        new_version = "elevate_" + uuid4().hex
        install_version(connection, new_version, previous, catalog, list(record_points(previous, document_id)),
                        {"action": "archived", "before": before, "after": None})
    return {"version": new_version, "action": "archived"}


def clear_index(collection):
    with db(write=True) as connection:
        previous = active(connection)
        if not previous or previous["id"] != collection:
            raise RuntimeError("A versão ativa da base mudou. Recarregue antes de limpar.")
        new_version = "elevate_" + uuid4().hex
        marker = connection.execute("INSERT INTO versions VALUES (?, ?, ?, ?)",
                                    (new_version, EMBEDDING_MODEL, previous["dimension"], "[]"))
        connection.execute("INSERT INTO version_events(version, data) VALUES (?, ?)", (
            new_version, dump({"action": "cleared", "before": None, "after": None,
                               "documents_removed": len(previous["documents"])}),
        ))
        connection.execute("DELETE FROM publications")
        cutoff = marker.lastrowid
    deleted = 0
    pending = 0
    with db(write=True) as connection:
        versions = connection.execute("""
            SELECT id FROM versions LEFT JOIN purged_versions ON purged_versions.version = versions.id
            WHERE versions.rowid < ? AND purged_versions.version IS NULL
        """, (cutoff,)).fetchall()
        for row in versions:
            try:
                if qdrant.collection_exists(row["id"]):
                    if not qdrant.delete_collection(row["id"]):
                        pending += 1
                        continue
                    deleted += 1
                connection.execute("INSERT INTO purged_versions VALUES (?)", (row["id"],))
            except Exception:
                pending += 1
    return {"version": new_version, "deleted_collections": deleted, "pending_collections": pending}


def search(collection, name, vector, top_k, condition):
    hits = qdrant.query_points(collection, using=name, query=vector, limit=top_k, query_filter=condition, with_payload=True).points
    return [dict(item.payload, id=str(item.id), score=item.score, rank=index)
            for index, item in enumerate(hits, start=1)]


def semantic(snapshot, query, top_k, condition):
    vector = embeddings([query], snapshot["model"])[0]
    return search(snapshot["id"], "dense", vector, top_k, condition)


def metadata_filter(filters):
    conditions = [models.FieldCondition(key=f"metadata.{key}", match=models.MatchValue(value=value))
                  for key in ("country", "revision") if (value := getattr(filters, key))]
    if filters.valid_on:
        day = filters.valid_on.toordinal()
        conditions.extend([
            models.FieldCondition(key="metadata.valid_from_day", range=models.Range(lte=day)),
            models.FieldCondition(key="metadata.valid_to_day", range=models.Range(gte=day)),
        ])
    return models.Filter(must=conditions) if conditions else None


def fuse(lexical, semantic_hits, top_k):
    scores = defaultdict(float)
    records = {}
    for hit in [*lexical, *semantic_hits]:
        scores[hit["id"]] += 1 / (60 + hit["rank"])
        records[hit["id"]] = hit
    order = sorted(scores, key=lambda hit_id: (-scores[hit_id], hit_id))
    return [dict(records[hit_id], score=scores[hit_id], rank=index)
            for index, hit_id in enumerate(order[:top_k], start=1)]


def retrieve(query, mode, top_k=DEFAULT_TOP_K, filters=None):
    filters = filters or SearchFilters()
    condition = metadata_filter(filters)
    snapshot = version()
    ranks = {name: [] for name in MODES}
    states = {name: "ok" for name in MODES}
    if snapshot and snapshot["documents"]:
        with ThreadPoolExecutor(max_workers=2) as executor:
            lexical = (executor.submit(search, snapshot["id"], "lexical", lexical_document(query, 1.0), top_k, condition)
                       if terms(query) else None)
            dense = executor.submit(semantic, snapshot, query, top_k, condition)
            for name, pending in (("lexical", lexical), ("semantic", dense)):
                if pending is not None:
                    try:
                        ranks[name] = pending.result()
                    except Exception:
                        states[name] = "unavailable"
        if all(states[name] == "ok" for name in ("lexical", "semantic")):
            ranks["hybrid"] = fuse(ranks["lexical"], ranks["semantic"], top_k)
        else:
            states["hybrid"] = "unavailable"
    encoder = tiktoken.get_encoding("cl100k_base")
    context = []
    remaining = CONTEXT_TOKENS
    for hit in ranks[mode]:
        size = len(encoder.encode_ordinary(dump({"id": hit["id"], "text": hit["text"]})))
        if size <= remaining:
            context.append(hit)
            remaining -= size
        if len(context) == 5:
            break
    return {"query": query, "version": snapshot["id"] if snapshot else None, "mode": mode, "top_k": top_k,
            "rankings": ranks, "states": states, "context": context, "filters": filters.model_dump(mode="json")}
