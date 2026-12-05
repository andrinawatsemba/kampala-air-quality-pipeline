
"""Tests for production cross-origin request configuration."""

import sys
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / "src"),
)

from api import app


class TestCORS(unittest.TestCase):

    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_production_frontend_allowed(self):
        origin = "https://kampala-airwatch.pages.dev"

        response = self.client.get(
            "/",
            headers={"Origin": origin},
        )

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            response.headers.get(
                "access-control-allow-origin"
            ),
            origin,
        )

    def test_local_frontend_allowed(self):
        origin = "http://localhost:5173"

        response = self.client.get(
            "/",
            headers={"Origin": origin},
        )

        self.assertEqual(
            response.headers.get(
                "access-control-allow-origin"
            ),
            origin,
        )

    def test_unapproved_origin_not_allowed(self):
        response = self.client.get(
            "/",
            headers={
                "Origin": "https://unapproved.example"
            },
        )

        self.assertNotIn(
            "access-control-allow-origin",
            response.headers,
        )

    def test_production_preflight_request(self):
        origin = "https://kampala-airwatch.pages.dev"

        response = self.client.options(
            "/health",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "GET",
            },
        )

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            response.headers.get(
                "access-control-allow-origin"
            ),
            origin,
        )

    def test_credentials_not_enabled(self):
        response = self.client.get(
            "/",
            headers={
                "Origin":
                    "https://kampala-airwatch.pages.dev"
            },
        )

        self.assertNotIn(
            "access-control-allow-credentials",
            response.headers,
        )


if __name__ == "__main__":
    unittest.main()
