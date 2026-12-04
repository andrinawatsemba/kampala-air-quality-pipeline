
"""Unit tests for the Kampala Air Quality REST API."""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock
from datetime import datetime, date

import psycopg2
from fastapi.testclient import TestClient

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / "src"),
)

from api import app


class TestAirQualityAPI(unittest.TestCase):

    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

        self.record = {
            "time": datetime(2026, 12, 4, 16, 0),
            "pm2_5": 18.3,
            "pm10": 22.1,
            "nitrogen_dioxide": 6.1,
            "ozone": 30.0,
            "temperature_2m": 21.3,
            "relative_humidity_2m": 86,
            "precipitation": 0.0,
            "is_forecast": False,
        }

    def test_root_endpoint(self):
        response = self.client.get("/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["name"],
            "Kampala Air Quality API",
        )

    @patch("api.query_db")
    def test_health_endpoint(self, mock_query):
        mock_query.return_value = [{"connected": 1}]

        response = self.client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["database"],
            "connected",
        )

    @patch("api.query_db")
    def test_latest_record(self, mock_query):
        mock_query.return_value = [self.record]

        response = self.client.get("/air-quality/latest")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["pm2_5"], 18.3)

    @patch("api.query_db")
    def test_latest_record_not_found(self, mock_query):
        mock_query.return_value = []

        response = self.client.get("/air-quality/latest")

        self.assertEqual(response.status_code, 404)

    @patch("api.query_db")
    def test_hourly_records(self, mock_query):
        mock_query.return_value = [self.record]

        response = self.client.get(
            "/air-quality/hourly?limit=24"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 1)
        mock_query.assert_called_once()

        params = mock_query.call_args.args[1]
        self.assertEqual(params, (False, 24))

    @patch("api.query_db")
    def test_include_forecast(self, mock_query):
        mock_query.return_value = [self.record]

        response = self.client.get(
            "/air-quality/hourly?include_forecast=true"
        )

        self.assertEqual(response.status_code, 200)

        params = mock_query.call_args.args[1]
        self.assertEqual(params, (True, 24))

    @patch("api.query_db")
    def test_invalid_hourly_limit(self, mock_query):
        response = self.client.get(
            "/air-quality/hourly?limit=-5"
        )

        self.assertEqual(response.status_code, 422)
        mock_query.assert_not_called()

    @patch("api.query_db")
    def test_excessive_hourly_limit(self, mock_query):
        response = self.client.get(
            "/air-quality/hourly?limit=10000"
        )

        self.assertEqual(response.status_code, 422)
        mock_query.assert_not_called()

    @patch("api.query_db")
    def test_daily_summary(self, mock_query):
        mock_query.return_value = [{
            "day": date(2026, 12, 4),
            "avg_pm2_5": 19.2,
            "hours_recorded": 24,
        }]

        response = self.client.get("/air-quality/daily")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 1)

    @patch("api.query_db")
    def test_weekly_summary(self, mock_query):
        mock_query.return_value = [{
            "week_start": date(2026, 11, 30),
            "avg_pm2_5": 19.2,
        }]

        response = self.client.get("/air-quality/weekly")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 1)

    @patch("api.query_db")
    def test_worst_days(self, mock_query):
        mock_query.return_value = [{
            "day": date(2026, 12, 3),
            "avg_pm2_5": 25.3,
        }]

        response = self.client.get(
            "/air-quality/worst-days"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 1)

    @patch("api.get_connection")
    def test_database_unavailable(self, mock_connect):
        mock_connect.side_effect = psycopg2.OperationalError(
            "Simulated database failure"
        )

        with self.assertLogs("api", level="ERROR"):
            response = self.client.get("/health")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(
            response.json()["detail"],
            "Database service unavailable",
        )

    @patch("api.get_connection")
    def test_database_connection_closed(self, mock_connect):
        conn = MagicMock()
        cursor = conn.cursor.return_value.__enter__.return_value

        cursor.fetchall.return_value = [{"connected": 1}]
        mock_connect.return_value = conn

        response = self.client.get("/health")

        self.assertEqual(response.status_code, 200)
        conn.close.assert_called_once()
        conn.set_session.assert_called_once_with(
            readonly=True
        )

    @patch("api.query_db")
    def test_empty_hourly_response(self, mock_query):
        mock_query.return_value = []

        response = self.client.get("/air-quality/hourly")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {"count": 0, "records": []},
        )


if __name__ == "__main__":
    unittest.main()
