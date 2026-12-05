
"""REST API for Kampala environmental model estimates."""

import logging
from contextlib import closing

import psycopg2
from psycopg2.extras import RealDictCursor
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from load import get_connection


log = logging.getLogger(__name__)

app = FastAPI(
    title="Kampala Air Quality API",
    description=(
        "Access hourly air quality and weather model estimates "
        "for Kampala, Uganda."
    ),
    version="1.0.0",
)


# Allow the production frontend and local development.
ALLOWED_ORIGINS = [
    "https://kampala-airwatch.pages.dev",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["Accept", "Content-Type"],
)


def query_db(sql: str, params: tuple = ()) -> list[dict]:
    """Execute a read-only database query."""

    try:
        with closing(get_connection()) as conn:
            conn.set_session(readonly=True)

            with conn.cursor(
                cursor_factory=RealDictCursor
            ) as cur:
                cur.execute(sql, params)

                return [
                    dict(row) for row in cur.fetchall()
                ]

    except psycopg2.Error as exc:
        log.error(
            "Database query failed: %s",
            type(exc).__name__,
        )

        raise HTTPException(
            status_code=503,
            detail="Database service unavailable",
        ) from exc


@app.get("/")
def root():
    """Return basic API information."""

    return {
        "name": "Kampala Air Quality API",
        "version": "1.0.0",
        "location": "Kampala, Uganda",
        "source": "Open-Meteo",
        "data_type": "Model-derived environmental estimates",
        "timezone": "Africa/Kampala",
        "documentation": "/docs",
    }


@app.get("/health")
def health():
    """Check whether the database is reachable."""

    query_db("SELECT 1 AS connected")

    return {
        "status": "healthy",
        "database": "connected",
    }


@app.get("/air-quality/latest")
def latest_air_quality():
    """Return the latest non-forecast hourly record."""

    rows = query_db("""
        SELECT *
        FROM air_quality_hourly
        WHERE is_forecast = false
        ORDER BY time DESC
        LIMIT 1
    """)

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="No air quality records available",
        )

    return rows[0]


@app.get("/air-quality/hourly")
def hourly_air_quality(
    limit: int = Query(default=24, ge=1, le=720),
    include_forecast: bool = False,
):
    """Return recent hourly records with an optional forecast."""

    rows = query_db(
        """
        SELECT *
        FROM air_quality_hourly
        WHERE (%s OR is_forecast = false)
        ORDER BY time DESC
        LIMIT %s
        """,
        (include_forecast, limit),
    )

    return {
        "count": len(rows),
        "records": rows,
    }


@app.get("/air-quality/daily")
def daily_air_quality(
    limit: int = Query(default=30, ge=1, le=365),
):
    """Return recent daily environmental summaries."""

    rows = query_db(
        """
        SELECT *
        FROM daily_air_quality
        ORDER BY day DESC
        LIMIT %s
        """,
        (limit,),
    )

    return {
        "count": len(rows),
        "records": rows,
    }


@app.get("/air-quality/weekly")
def weekly_air_quality(
    limit: int = Query(default=12, ge=1, le=52),
):
    """Return recent weekly environmental summaries."""

    rows = query_db(
        """
        SELECT *
        FROM weekly_air_quality
        ORDER BY week_start DESC
        LIMIT %s
        """,
        (limit,),
    )

    return {
        "count": len(rows),
        "records": rows,
    }


@app.get("/air-quality/worst-days")
def worst_air_quality_days():
    """Return the most polluted complete days."""

    rows = query_db("""
        SELECT *
        FROM worst_air_days
        ORDER BY avg_pm2_5 DESC
    """)

    return {
        "count": len(rows),
        "records": rows,
    }
