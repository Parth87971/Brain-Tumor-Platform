import sqlite3
import sys
from pathlib import Path

DB = Path(__file__).resolve().parents[1] / 'database' / 'app.db'
if not DB.exists():
    print(f"DB not found: {DB}")
    sys.exit(1)

conn = sqlite3.connect(DB.as_posix())
try:
    conn.execute("ALTER TABLE users ADD COLUMN name TEXT;")
    conn.commit()
    print('Added column `name` to users table')
except Exception as e:
    print('Error:', e)
finally:
    conn.close()
