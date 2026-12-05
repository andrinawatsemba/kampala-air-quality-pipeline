
# Kampala AirWatch

An end-to-end environmental data engineering and full-stack
monitoring platform for Kampala, Uganda.

[![Backend CI](https://github.com/andrinawatsemba/kampala-air-quality-pipeline/actions/workflows/ci.yml/badge.svg)](https://github.com/andrinawatsemba/kampala-air-quality-pipeline/actions/workflows/ci.yml)
[![Frontend CI](https://github.com/andrinawatsemba/kampala-air-quality-pipeline/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/andrinawatsemba/kampala-air-quality-pipeline/actions/workflows/frontend-ci.yml)
[![Data Pipeline](https://github.com/andrinawatsemba/kampala-air-quality-pipeline/actions/workflows/pipeline.yml/badge.svg)](https://github.com/andrinawatsemba/kampala-air-quality-pipeline/actions/workflows/pipeline.yml)

## Live Demo

- **Web application:** https://kampala-airwatch.pages.dev
- **REST API:** https://kampala-airwatch-api.onrender.com
- **Interactive API documentation:** https://kampala-airwatch-api.onrender.com/docs

> The backend is hosted on Render's free tier and may take
> a minute or longer to respond after inactivity.

![Kampala AirWatch Overview](docs/screenshots/overview.png)

## Project Overview

Kampala AirWatch is an environmental monitoring platform
designed to make air quality and weather information more
accessible to residents, researchers and developers in Kampala.

The application collects environmental model estimates from
Open-Meteo, validates and processes the data, stores it in a
cloud PostgreSQL database, and exposes it through a REST API
and an interactive web application.

The project began as a data engineering pipeline and evolved
into a full-stack application incorporating automated testing,
cloud infrastructure, continuous integration, data quality
monitoring and secure public deployment.

It is motivated by the importance of accessible environmental
information in rapidly growing cities and aligns with
Sustainable Development Goals 3, 11 and 13.

## Features

### Environmental Data Pipeline

- Automated ingestion of air quality and weather data.
- Scheduled execution through GitHub Actions.
- HTTP retries and response validation.
- Data cleaning and measurement range validation.
- Idempotent PostgreSQL upserts.
- Historical and forecast record classification.
- Data freshness, completeness and missing-value monitoring.

### Full-Stack Web Application

- Environmental overview with key pollution and weather metrics.
- Interactive PM2.5, PM10, nitrogen dioxide and ozone charts.
- Daily and weekly pollution analytics.
- Historical data completeness indicators.
- Weather trends and forecast filtering.
- Searchable and sortable environmental records.
- Pagination and CSV export.
- Responsive interface.
- Loading, error and empty-data states.

### Software Engineering

- Modular Python and React architecture.
- Parameterized SQL queries.
- REST API with interactive OpenAPI documentation.
- Automated Python and JavaScript tests.
- Isolated PostgreSQL integration testing.
- Continuous integration for backend and frontend changes.
- Route-level frontend code splitting.
- Dedicated read-only production API credentials.
- Environment-based secret management.

## Application Screenshots

### Pollution Analytics

Daily and weekly pollution summaries, highest pollution
days and historical data completeness.

![Pollution Analytics](docs/screenshots/analytics.png)

### Weather Conditions

Temperature, humidity and precipitation trends, including
historical estimates and forecasts.

![Weather Conditions](docs/screenshots/weather.png)

### Data Explorer

Search, filter, sort and export environmental records.

![Data Explorer](docs/screenshots/data-explorer.png)

## System Architecture

```mermaid
flowchart TD
    A[Open-Meteo Air Quality API] --> C[Python ETL Pipeline]
    B[Open-Meteo Weather API] --> C

    G[GitHub Actions Scheduler] -.-> C

    C --> D[Data Cleaning and Validation]
    D --> E[(Neon PostgreSQL)]
    E --> F[Data Quality Monitoring]

    E --> H[FastAPI REST API - Render]
    H --> I[React Frontend - Cloudflare Pages]
    I --> J[Web Application Users]

    E --> K[Alternative Streamlit Dashboard]

    L[Backend CI] -.-> C
    L -.-> H
    M[Frontend CI] -.-> I
```

The architecture separates data ingestion, persistence,
API services and presentation. This allows individual
components to be tested, maintained and deployed independently.

## Technology Stack

| Layer | Technologies |
|---|---|
| Data ingestion | Python, Requests |
| Data processing | Pandas |
| Database | PostgreSQL, Neon |
| Database driver | Psycopg2 |
| Backend | FastAPI, Uvicorn |
| Frontend | React, JavaScript, Vite |
| Visualization | Recharts |
| Interface icons | Lucide React |
| Alternative dashboard | Streamlit, Altair |
| Backend testing | unittest, unittest.mock, FastAPI TestClient |
| Frontend testing | Node.js test runner |
| Automation | GitHub Actions |
| Backend hosting | Render |
| Frontend hosting | Cloudflare Pages |
| Version control | Git, GitHub |

## Repository Structure

```text
kampala-air-quality-pipeline/
├── .github/
│   └── workflows/
│       ├── ci.yml
│       ├── frontend-ci.yml
│       └── pipeline.yml
├── src/
│   ├── ingest.py
│   ├── clean.py
│   ├── load.py
│   ├── checks.py
│   └── api.py
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── App.css
│   ├── tests/
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── dashboard/
│   └── app.py
├── sql/
├── tests/
├── docs/
│   └── screenshots/
├── .env.example
├── .gitignore
├── requirements.txt
└── README.md
```

## Data Sources

Environmental data is obtained from the following
Open-Meteo services:

- [Air Quality API](https://open-meteo.com/en/docs/air-quality-api)
- [Weather Forecast API](https://open-meteo.com/en/docs)

The application retrieves hourly environmental estimates
for Kampala, Uganda.

| Configuration | Value |
|---|---|
| Latitude | 0.3476 |
| Longitude | 32.5825 |
| Timezone | Africa/Kampala |
| Collection frequency | Every three hours, subject to scheduler availability |

### Environmental Variables

| Variable | Unit |
|---|---|
| PM2.5 | µg/m³ |
| PM10 | µg/m³ |
| Nitrogen dioxide | µg/m³ |
| Ozone | µg/m³ |
| Temperature at 2 metres | °C |
| Relative humidity | % |
| Precipitation | mm |

## Data Engineering Design

### Ingestion

The ingestion module retrieves hourly air quality and
weather estimates using separate API requests.

Responses are validated for required fields, valid
timestamps and duplicate records before being merged.

Retry handling improves resilience against temporary
network and API failures.

### Cleaning and Validation

The cleaning module checks:

- Required environmental columns.
- Timestamp validity.
- Duplicate hourly records.
- Numeric measurement types.
- Invalid negative pollutant concentrations.
- Relative humidity boundaries.
- Infinite values.
- Forecast flag validity.

Missing measurements are preserved rather than
automatically replaced with zero.

### Database Loading

Records are stored in PostgreSQL using timestamp-based
upserts.

The primary timestamp key prevents duplicate hourly
records and allows previously collected estimates to
be updated when the upstream models provide new values.

### Data Quality Monitoring

The pipeline evaluates four quality dimensions:

| Check | Purpose |
|---|---|
| Freshness | Detect outdated historical records |
| Completeness | Identify missing expected hourly timestamps |
| Null share | Detect excessive missing measurements |
| Value ranges | Identify implausible environmental values |

These checks are executed after each ingestion workflow.

Failed quality checks produce a non-zero exit status,
allowing GitHub Actions to report unsuccessful runs.

The configured value ranges are engineering plausibility
checks, not medical or regulatory safety thresholds.

## REST API

The backend provides seven read-only endpoints.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API metadata |
| GET | `/health` | Database connectivity |
| GET | `/air-quality/latest` | Latest historical estimate |
| GET | `/air-quality/hourly` | Recent hourly records |
| GET | `/air-quality/daily` | Daily environmental summaries |
| GET | `/air-quality/weekly` | Weekly environmental summaries |
| GET | `/air-quality/worst-days` | Highest daily PM2.5 averages |

### Example Requests

Retrieve the latest environmental estimate:

```bash
curl https://kampala-airwatch-api.onrender.com/air-quality/latest
```

Retrieve 72 hourly records, including forecasts:

```bash
curl "https://kampala-airwatch-api.onrender.com/air-quality/hourly?limit=72&include_forecast=true"
```

Retrieve daily summaries:

```bash
curl "https://kampala-airwatch-api.onrender.com/air-quality/daily?limit=30"
```

The API validates request parameters and returns
appropriate HTTP error responses.

Interactive API documentation is available at:

https://kampala-airwatch-api.onrender.com/docs

## Local Development

### Prerequisites

- Python 3.13
- Node.js 24
- npm
- Git
- PostgreSQL or a Neon database account

### 1. Clone the Repository

```bash
git clone https://github.com/andrinawatsemba/kampala-air-quality-pipeline.git
cd kampala-air-quality-pipeline
```

### 2. Create a Python Virtual Environment

Windows:

```cmd
python -m venv .venv
.venv\Scripts\activate.bat
```

Linux or macOS:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Install Python dependencies:

```bash
python -m pip install -r requirements.txt
```

### 3. Configure Environment Variables

Create a private `.env` file using `.env.example`
as a reference.

```env
DATABASE_URL=your_postgresql_connection_string
TEST_DATABASE_URL=your_isolated_test_database_connection_string
```

The testing database is only required for optional
integration testing.

Initialize the database schema and views using the
SQL scripts provided in the `sql/` directory.

Never commit actual database connection strings
or credentials to the repository.

### 4. Run the Data Pipeline

```bash
python src/load.py
```

Execute the data quality checks:

```bash
python src/checks.py
```

### 5. Start the Backend

From the repository root:

```bash
python -m uvicorn api:app --app-dir src --reload
```

The API will be available at:

http://127.0.0.1:8000

### 6. Start the React Frontend

Open a separate terminal:

```bash
cd frontend
npm ci
npm run dev
```

The React application will be available at:

http://localhost:5173

The Vite development proxy forwards API requests
to the local FastAPI server.

Keep both servers running while developing
the application.

### Alternative Streamlit Dashboard

The original Streamlit analytics interface is
retained in the repository.

```bash
python -m streamlit run dashboard/app.py
```

## Automated Testing

The project contains 138 automated test cases across
Python and JavaScript.

| Test Category | Tests |
|---|---:|
| Data ingestion | 12 |
| Data cleaning | 14 |
| Database loading | 7 |
| Data quality monitoring | 18 |
| REST API | 14 |
| CORS configuration | 5 |
| PostgreSQL integration | 9 |
| Frontend formatting | 18 |
| Data explorer utilities | 23 |
| Frontend API client | 18 |
| **Total** | **138** |

### Python Unit Tests

```bash
python -m unittest discover -s tests -v
```

The standard test command runs 70 Python unit tests
and skips nine opt-in PostgreSQL integration tests.

Mocked external services allow unit tests to run
without requiring an internet connection or database.

### PostgreSQL Integration Tests

Integration tests verify actual database operations,
including insertion, idempotency, upserts, null
handling, transaction rollback and API connectivity.

Configure a separate `TEST_DATABASE_URL` before
enabling integration testing.

Windows CMD:

```cmd
set "RUN_INTEGRATION_TESTS=1"
python -m unittest discover -s tests -p "test_integration.py" -v
set "RUN_INTEGRATION_TESTS="
```

Linux or macOS:

```bash
RUN_INTEGRATION_TESTS=1 python -m unittest discover -s tests -p "test_integration.py" -v
```

Never execute integration tests against the
production database.

### Frontend Tests

```bash
cd frontend
npm test
```

The 59 JavaScript tests cover:

- Measurement formatting.
- Kampala timezone handling.
- Data filtering and sorting.
- Missing-value handling.
- CSV generation.
- Spreadsheet formula injection protection.
- API request construction.
- Network and HTTP error handling.
- Request cancellation.

### Production Build

```bash
cd frontend
npm run build
```

Frontend tests currently cover utility and API
client logic rather than automated browser-level
end-to-end interactions.

## Continuous Integration and Automation

Three GitHub Actions workflows support the project.

### Backend Continuous Integration

- Installs Python dependencies.
- Checks Python source compilation.
- Runs automated backend tests.

### Frontend Continuous Integration

- Installs locked npm dependencies.
- Runs JavaScript tests.
- Verifies the production React build.

### Environmental Data Pipeline

- Runs on a three-hour cron schedule.
- Supports manual execution.
- Retrieves environmental data.
- Validates and loads records into PostgreSQL.
- Runs data quality checks.
- Uses encrypted repository secrets.

Scheduled GitHub Actions runs may occasionally
be delayed by platform availability.

## Deployment

The application is deployed using free-tier
cloud infrastructure.

| Service | Responsibility |
|---|---|
| Cloudflare Pages | React frontend |
| Render | FastAPI backend |
| Neon | PostgreSQL database |
| GitHub Actions | CI and automated ingestion |

Production deployments are connected to the
GitHub repository.

The frontend communicates with the backend over
HTTPS and does not receive database credentials.

## Security

The project implements several security practices:

- Environment-based credential management.
- GitHub Actions encrypted secrets.
- Separate production and testing databases.
- Dedicated read-only database credentials for
  the publicly accessible API.
- Parameterized SQL queries.
- Read-only API database transactions.
- Restricted production CORS origins.
- API request parameter validation.
- CSV formula injection protection.

The ingestion pipeline retains the write permissions
required to store environmental data, while the
public API uses restricted database credentials.

## Key Engineering Decisions

| Decision | Reason |
|---|---|
| Neon PostgreSQL | Reduce local infrastructure requirements and support cloud deployment |
| Timestamp-based upserts | Avoid duplicate hourly records |
| FastAPI | Provide a reusable, documented API layer |
| React | Support a modular and customizable web interface |
| GitHub Actions | Automate testing and environmental data ingestion |
| Separate testing database | Protect production data during integration tests |
| Read-only API role | Apply the principle of least privilege |
| Preserve missing values | Avoid introducing misleading environmental measurements |
| Lazy-loaded frontend pages | Reduce unnecessary initial application code loading |

## Known Limitations

- Air quality values are model-derived estimates,
  not direct measurements from local monitoring stations.
- The application currently focuses on a single
  geographic location in Kampala.
- Forecast estimates may change as upstream
  environmental models are updated.
- Scheduled data ingestion may experience delays.
- A complete day indicates 24 hourly records,
  not necessarily 24 valid values for every measurement.
- Free-tier backend hosting introduces cold-start delays.
- The public API does not currently implement
  application-level rate limiting.
- Automated browser-level testing is not yet implemented.

The application is intended for environmental
information and educational purposes, not medical
diagnosis or regulatory compliance decisions.

## Future Improvements

Potential extensions include:

- Coverage of additional cities in Uganda.
- Integration of verified ground-station measurements.
- More comprehensive data quality observability.
- Automated browser testing.
- Environmental alerts and notifications.
- Explainable AI-assisted environmental analysis.

## Author

**Andrina Watsemba**

Data Science and Analytics student with interests in
software engineering, data engineering, machine learning
and technology for sustainable development.

GitHub: https://github.com/andrinawatsemba

## Acknowledgements

- Open-Meteo and its upstream environmental data providers.
- Neon for cloud PostgreSQL infrastructure.
- Cloudflare Pages and Render for application hosting.
- The open-source Python and JavaScript communities.
- ChatGPT (OpenAI) for AI-assisted development,
  debugging, testing and documentation support.
