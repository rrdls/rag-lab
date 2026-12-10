import json
import sqlite3
from contextlib import contextmanager
from uuid import uuid4

from .config import DB


@contextmanager
def db(*, write=False):
    DB.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB, timeout=120)
    connection.row_factory = sqlite3.Row
    try:
        with connection:
            connection.executescript("""
                CREATE TABLE IF NOT EXISTS previews(id TEXT PRIMARY KEY, data TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS originals(preview TEXT PRIMARY KEY, content BLOB NOT NULL);
                CREATE TABLE IF NOT EXISTS versions(id TEXT PRIMARY KEY, model TEXT NOT NULL,
                  dimension INTEGER NOT NULL, documents TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS version_events(version TEXT PRIMARY KEY, data TEXT NOT NULL,
                  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
                CREATE TABLE IF NOT EXISTS purged_versions(version TEXT PRIMARY KEY);
                CREATE TABLE IF NOT EXISTS publications(preview TEXT PRIMARY KEY, version TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY, title TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS turns(id TEXT PRIMARY KEY, chat TEXT NOT NULL, data TEXT NOT NULL);
            """)
            if write:
                connection.execute("BEGIN IMMEDIATE")
            yield connection
    finally:
        connection.close()


def save_preview(data, original):
    key = uuid4().hex
    with db() as connection:
        connection.execute("INSERT INTO previews VALUES (?, ?)", (key, dump(data)))
        connection.execute("INSERT INTO originals VALUES (?, ?)", (key, original))
    return key


def active(connection):
    row = connection.execute("SELECT * FROM versions ORDER BY rowid DESC LIMIT 1").fetchone()
    return ({**dict(row), "documents": json.loads(row["documents"])} if row else None)


def version():
    with db() as connection:
        return active(connection)


def dump(value):
    return json.dumps(value, ensure_ascii=False)
