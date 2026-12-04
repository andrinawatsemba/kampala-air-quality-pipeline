
"""Unit tests for PostgreSQL loading behaviour."""

import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

import pandas as pd
import psycopg2

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / "src"),
)

from load import load, get_connection
from clean import DataValidationError


class TestLoad(unittest.TestCase):

    def setUp(self):
        self.df = pd.DataFrame({
            "time": ["2026-12-04 08:00:00"],
            "pm2_5": [18.3],
            "pm10": [22.1],
            "nitrogen_dioxide": [6.1],
            "ozone": [30.0],
            "temperature_2m": [21.3],
            "relative_humidity_2m": [86],
            "precipitation": [0.0],
            "is_forecast": [False],
        })

        self.conn = MagicMock()
        self.conn.__enter__.return_value = self.conn
        self.conn.__exit__.return_value = False

    @patch("load.execute_values")
    @patch("load.get_connection")
    def test_successful_load(self, mock_connect, mock_execute):
        mock_connect.return_value = self.conn

        result = load(self.df)

        self.assertEqual(result, 1)
        mock_execute.assert_called_once()
        self.conn.close.assert_called_once()

    @patch("load.get_connection")
    def test_invalid_data_rejected(self, mock_connect):
        self.df.loc[0, "pm2_5"] = -10

        with self.assertRaises(DataValidationError):
            load(self.df)

        mock_connect.assert_not_called()

    @patch("load.execute_values")
    @patch("load.get_connection")
    def test_connection_closed_on_failure(
        self, mock_connect, mock_execute
    ):
        mock_connect.return_value = self.conn
        mock_execute.side_effect = psycopg2.DatabaseError(
            "Simulated database failure"
        )

        with self.assertLogs("load", level="ERROR"):
            with self.assertRaises(psycopg2.DatabaseError):
                load(self.df)

        self.conn.close.assert_called_once()

    @patch("load.execute_values")
    @patch("load.get_connection")
    def test_upsert_statement(self, mock_connect, mock_execute):
        mock_connect.return_value = self.conn

        load(self.df)

        sql = mock_execute.call_args.args[1]

        self.assertIn("ON CONFLICT (time)", sql)
        self.assertIn("DO UPDATE", sql)

    @patch("load.execute_values")
    @patch("load.get_connection")
    def test_missing_measurement_becomes_null(
        self, mock_connect, mock_execute
    ):
        mock_connect.return_value = self.conn
        self.df.loc[0, "pm2_5"] = None

        with self.assertLogs("clean", level="WARNING"):
            load(self.df)

        rows = mock_execute.call_args.args[2]

        self.assertIsNone(rows[0][1])

    @patch("load.psycopg2.connect")
    @patch.dict(
        "os.environ",
        {"DATABASE_URL": "postgresql://example/test"},
        clear=True,
    )
    def test_cloud_connection(self, mock_connect):
        get_connection()

        mock_connect.assert_called_once_with(
            "postgresql://example/test",
            connect_timeout=15,
        )

    @patch("load.psycopg2.connect")
    @patch.dict("os.environ", {}, clear=True)
    def test_local_connection(self, mock_connect):
        get_connection()

        options = mock_connect.call_args.kwargs

        self.assertEqual(options["host"], "localhost")
        self.assertEqual(options["port"], "5432")
        self.assertEqual(options["connect_timeout"], 15)


if __name__ == "__main__":
    unittest.main()
