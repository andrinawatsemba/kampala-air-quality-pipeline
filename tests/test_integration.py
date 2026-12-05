
"""PostgreSQL integration tests using an isolated testing database."""

import os
import sys
import unittest
from pathlib import Path
from contextlib import closing
from unittest.mock import patch
from urllib.parse import urlparse

import pandas as pd
import psycopg2
from dotenv import load_dotenv

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / "src"),
)

from load import load
from api import app
from fastapi.testclient import TestClient


PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")

TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL")
PRODUCTION_DATABASE_URL = os.getenv("DATABASE_URL")

RUN_INTEGRATION_TESTS = (
    os.getenv("RUN_INTEGRATION_TESTS") == "1"
)

TEST_TIME = "2099-01-01 08:00:00"


def endpoint(url):
    """Normalize pooled and direct Neon endpoint names."""
    hostname = urlparse(url).hostname or ""
    return hostname.split(".")[0].removesuffix("-pooler")


@unittest.skipUnless(
    RUN_INTEGRATION_TESTS and TEST_DATABASE_URL,
    "Integration tests require explicit opt-in and a test database",
)
class TestPostgresIntegration(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        """Prevent accidental execution against production."""

        if not PRODUCTION_DATABASE_URL:
            raise RuntimeError(
                "Production URL required for safety comparison"
            )

        if (
            not endpoint(TEST_DATABASE_URL)
            or endpoint(TEST_DATABASE_URL)
            == endpoint(PRODUCTION_DATABASE_URL)
        ):
            raise RuntimeError(
                "Testing and production endpoints must differ"
            )

        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls):
        cls.client.close()

    def setUp(self):
        self.df = pd.DataFrame({
            "time": [TEST_TIME],
            "pm2_5": [18.3],
            "pm10": [22.1],
            "nitrogen_dioxide": [6.1],
            "ozone": [30.0],
            "temperature_2m": [21.3],
            "relative_humidity_2m": [86],
            "precipitation": [0.0],
            "is_forecast": [True],
        })

        self.env_patch = patch.dict(
            os.environ,
            {"DATABASE_URL": TEST_DATABASE_URL},
        )

        self.env_patch.start()
        self.addCleanup(self.env_patch.stop)

        self.remove_test_records()
        self.addCleanup(self.remove_test_records)

    def connect(self):
        return psycopg2.connect(
            TEST_DATABASE_URL,
            connect_timeout=15,
        )

    def remove_test_records(self):
        """Delete only records created by this test suite."""

        with closing(self.connect()) as conn:
            with conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        DELETE FROM air_quality_hourly
                        WHERE time = %s
                        """,
                        (TEST_TIME,),
                    )

    def fetch_test_record(self):
        with closing(self.connect()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT pm2_5, pm10, relative_humidity_2m
                    FROM air_quality_hourly
                    WHERE time = %s
                    """,
                    (TEST_TIME,),
                )

                return cur.fetchone()

    def test_database_connectivity(self):
        with closing(self.connect()) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")

                self.assertEqual(cur.fetchone()[0], 1)

    def test_insert_record(self):
        result = load(self.df)

        self.assertEqual(result, 1)

        record = self.fetch_test_record()

        self.assertIsNotNone(record)
        self.assertAlmostEqual(record[0], 18.3)

    def test_idempotent_loading(self):
        load(self.df)
        load(self.df)

        with closing(self.connect()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT COUNT(*)
                    FROM air_quality_hourly
                    WHERE time = %s
                    """,
                    (TEST_TIME,),
                )

                self.assertEqual(cur.fetchone()[0], 1)

    def test_upsert_updates_existing_record(self):
        load(self.df)

        self.df.loc[0, "pm2_5"] = 35.5

        load(self.df)

        record = self.fetch_test_record()

        self.assertAlmostEqual(record[0], 35.5)

    def test_missing_measurement_stored_as_null(self):
        self.df.loc[0, "pm2_5"] = None

        load(self.df)

        record = self.fetch_test_record()

        self.assertIsNone(record[0])

    def test_transaction_rollback(self):
        load(self.df)

        with closing(self.connect()) as conn:
            with self.assertRaises(psycopg2.Error):
                with conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            UPDATE air_quality_hourly
                            SET pm2_5 = 999
                            WHERE time = %s
                            """,
                            (TEST_TIME,),
                        )

                        # Deliberately trigger a SQL error.
                        cur.execute("SELECT 1 / 0")

        record = self.fetch_test_record()

        self.assertAlmostEqual(record[0], 18.3)

    def test_sql_views_accessible(self):
        views = [
            "daily_air_quality",
            "weekly_air_quality",
            "worst_air_days",
        ]

        with closing(self.connect()) as conn:
            with conn.cursor() as cur:
                for view in views:
                    with self.subTest(view=view):
                        cur.execute(
                            f"SELECT * FROM {view} LIMIT 1"
                        )

                        self.assertIsNotNone(cur.description)

    def test_live_api_health(self):
        response = self.client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["database"],
            "connected",
        )

    def test_live_hourly_endpoint(self):
        load(self.df)

        response = self.client.get(
            "/air-quality/hourly?include_forecast=true&limit=1"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 1)

        record = response.json()["records"][0]

        self.assertAlmostEqual(record["pm2_5"], 18.3)
        self.assertTrue(record["is_forecast"])
        self.assertEqual(
            record["time"],
            "2099-01-01T08:00:00",
        )


if __name__ == "__main__":
    unittest.main()
