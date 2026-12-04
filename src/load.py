
"""Validate and load hourly Kampala environmental data into PostgreSQL."""

import logging
import os
from contextlib import closing
from pathlib import Path

import pandas as pd
import psycopg2
from dotenv import load_dotenv
from psycopg2.extras import execute_values

from ingest import fetch_kampala_data
from clean import clean_data


log = logging.getLogger(__name__)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env")

CONNECT_TIMEOUT = 15

COLUMNS = [
    "time",
    "pm2_5",
    "pm10",
    "nitrogen_dioxide",
    "ozone",
    "temperature_2m",
    "relative_humidity_2m",
    "precipitation",
    "is_forecast",
]


def get_connection():
    """Connect to cloud or local PostgreSQL."""

    database_url = os.getenv("DATABASE_URL")

    if database_url:
        return psycopg2.connect(
            database_url,
            connect_timeout=CONNECT_TIMEOUT,
        )

    return psycopg2.connect(
        host=os.getenv("PGHOST", "localhost"),
        port=os.getenv("PGPORT", "5432"),
        dbname=os.getenv("PGDATABASE", "airquality"),
        user=os.getenv("PGUSER", "pipeline"),
        password=os.getenv("PGPASSWORD", "pipeline_dev"),
        connect_timeout=CONNECT_TIMEOUT,
    )


def load(df: pd.DataFrame) -> int:
    """Validate and upsert hourly environmental records."""

    df = clean_data(df)

    # Convert missing measurements to SQL NULL.
    data = df[COLUMNS].astype(object).where(
        df[COLUMNS].notna(), None
    )

    rows = list(data.itertuples(index=False, name=None))

    updates = ", ".join(
        f"{column} = EXCLUDED.{column}"
        for column in COLUMNS[1:]
    )

    sql = f"""
        INSERT INTO air_quality_hourly ({", ".join(COLUMNS)})
        VALUES %s
        ON CONFLICT (time)
        DO UPDATE SET {updates}, loaded_at = now()
    """

    try:
        with closing(get_connection()) as conn:
            with conn:
                with conn.cursor() as cur:
                    execute_values(cur, sql, rows)

    except psycopg2.Error as exc:
        log.error(
            "Database operation failed (%s). Upsert unsuccessful.",
            type(exc).__name__,
        )
        raise

    log.info("Upserted %d rows", len(rows))

    return len(rows)


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
    )

    load(fetch_kampala_data())
