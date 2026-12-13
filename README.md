# FINMIND AI — Intelligent Expense Management System


  Turn receipts into structured financial intelligence



  An AI-powered expense management application that extracts receipt information, organizes transactions, analyzes spending patterns, detects potential anomalies, and generates financial reports.



  "https://github.com/KedarchettySandeepo/FINMIND-AI" GitHub Repository

---

## Overview

**FINMIND AI** is an AI-powered expense management system designed to simplify the process of recording and understanding expenses.

Instead of manually entering every transaction, users can upload a receipt image and let AI extract important financial information. The extracted information can be reviewed and corrected before being saved.

The application transforms unstructured receipt images into structured financial records and provides tools to understand spending habits, monitor expenses, and generate reports.

The project was developed as an AI/ML and Generative AI hackathon project.

## Key Features

### 1. AI-Powered Receipt Extraction

- Upload receipt images in JPG, PNG, and WEBP formats.
- Extract merchant name, transaction date, currency, subtotal, tax, and total amount.
- Identify purchased items, quantities, and prices.
- Extract payment method and expense category.
- Use Google Gemini to process receipt images and return structured data.
- Validate extracted information before saving.

### 2. Human-in-the-Loop Review

AI extraction can make mistakes, especially when receipts are unclear.

FINMIND AI uses a two-stage workflow:

1. Upload and analyze the receipt.
2. Review and edit the extracted information.
3. Confirm the details.
4. Save the approved transaction to the database.

This gives users control over the information stored in their expense records.

### 3. Duplicate Receipt Detection

- Generate a SHA-256 hash for uploaded receipt images.
- Compare uploaded images against previously saved receipts.
- Prevent duplicate receipt records.
- Perform a duplicate check again before saving a reviewed receipt.

### 4. Expense Management

- View saved transactions.
- Access individual receipt details.
- Review merchant, date, category, payment method, and amount.
- View purchased items associated with each receipt.

### 5. Multi-Currency Support

- Store original transaction amounts and currency codes.
- Retrieve exchange rates through the ExchangeRate-API.
- Convert supported currencies into INR.
- Cache exchange rates for 24 hours.
- Use INR-normalized amounts for spending analytics.

### 6. Expense Analytics

The analytics module provides:

- Total expenses.
- Total receipts.
- Average expense.
- Total tax.
- Spending by category.
- Monthly spending trends.
- Top merchants.
- Recent transactions.
- INR-normalized expense summaries.

### 7. Expense Anomaly Detection

FINMIND AI includes a rule-based anomaly detection engine to identify transactions that may need attention.

It checks for:

- Unusually high expenses compared with historical category spending.
- Potential duplicate transactions.
- Repeated transactions with the same merchant on the same day.
- Differences between receipt totals and subtotal plus tax.
- Differences between item totals and receipt subtotal.

Anomaly detection provides warnings for human review. It does not establish fraud or guarantee that a transaction is incorrect.

### 8. Financial Report Generation

Generate downloadable financial reports:

- PDF expense reports.
- CSV expense reports.
- Structured transaction information for further analysis.

### 9. Application Settings and Health Checks

- Manage application preferences stored in the browser.
- Check application API availability.
- Check anomaly detection service availability.
- Check analytics API availability.

---

## Application Architecture

```text
                    FINMIND AI
                         |
             +-----------+-----------+
             |                       |
         Frontend                 Backend
             |                       |
      HTML / CSS / JS            Flask API
             |                       |
             |          +------------+------------+
             |          |            |            |
             |      Receipt      Analytics    Anomaly
             |      Processing     Engine     Detection
             |          |
             |     Gemini AI
             |          |
             |     Extraction
             |          |
             |     Validation
             |          |
             |     User Review
             |          |
             |     Confirmation
             |          |
             |      MySQL DB
             |          |
             +----------+-------------------------+
                        |
               Reports: PDF / CSV
```

### Receipt Processing Workflow

```text
Receipt Image
     |
     v
Image Validation
     |
     v
Duplicate Detection
     |
     v
Gemini AI Extraction
     |
     v
Structured Receipt Data
     |
     v
User Review and Correction
     |
     v
Data Validation
     |
     v
Currency Conversion
     |
     v
MySQL Database
     |
     v
Analytics and Reports
```

---

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Python, Flask |
| Frontend | HTML, CSS, JavaScript |
| AI / Generative AI | Google Gemini |
| AI SDK | Google GenAI SDK |
| Database | MySQL |
| Database Connector | PyMySQL |
| Data Validation | Pydantic |
| Image Processing | Pillow |
| Currency Conversion | ExchangeRate-API |
| PDF Generation | ReportLab |
| Environment Configuration | python-dotenv |
| Version Control | Git and GitHub |

---

## Project Structure

```text
FINMIND-AI/
│
├── app.py
├── config.py
├── requirements.txt
├── README.md
├── .env.example
├── .gitignore
│
├── backend/
│   ├── models/
│   │   ├── expense.py
│   │   ├── receipt.py
│   │   └── user.py
│   │
│   ├── routes/
│   │   ├── analytics_routes.py
│   │   ├── anomaly_routes.py
│   │   ├── chat_routes.py
│   │   ├── expense_routes.py
│   │   ├── receipt_routes.py
│   │   └── report_routes.py
│   │
│   ├── services/
│   │   ├── anomaly_service.py
│   │   ├── categorization_service.py
│   │   ├── currency_service.py
│   │   ├── duplicate_service.py
│   │   ├── gemini_service.py
│   │   ├── ocr_service.py
│   │   ├── receipt_service.py
│   │   ├── report_service.py
│   │   └── validation_service.py
│   │
│   └── utils/
│       ├── file_handler.py
│       ├── response.py
│       └── validators.py
│
├── database/
│   ├── db.py
│   └── schema.sql
│
├── frontend/
│   ├── templates/
│   │   ├── base.html
│   │   ├── index.html
│   │   ├── upload.html
│   │   ├── expenses.html
│   │   ├── receipt_detail.html
│   │   ├── analytics.html
│   │   ├── anomalies.html
│   │   ├── reports.html
│   │   └── settings.html
│   │
│   └── static/
│       ├── css/
│       └── js/
│
├── scripts/
│   └── backfill_currency.py
│
└── tests/
    ├── test_api.py
    ├── test_currency.py
    ├── test_database.py
    ├── test_date_validation.py
    ├── test_duplicate_database.py
    ├── test_duplicates.py
    ├── test_gemini.py
    └── test_receipts.py
```

---

## Installation and Setup

Follow these steps to run FINMIND AI locally.

### Prerequisites

Install the following:

- Python 3.11 or later.
- MySQL Server 8.0 or later.
- Git.
- A Google Gemini API key.

### 1. Clone the Repository

```bash
git clone https://github.com/KedarchettySandeepo/FINMIND-AI.git
```

Navigate into the project:

```bash
cd FINMIND-AI
```

### 2. Create a Virtual Environment

Windows PowerShell:

```powershell
python -m venv .venv
```

Activate it:

```powershell
.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, use:

```powershell
.venv\Scripts\activate.bat
```

### 3. Install Dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Configure Environment Variables

Create a `.env` file in the project root.

Add the following configuration:

```env
# Google Gemini
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite

# MySQL Database
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=finmind_db
DB_PORT=3306
```

Replace the placeholder values with your own credentials.

**Important:** Never upload your `.env` file or API keys to GitHub.

The repository should contain `.env.example` with placeholders only.

### 5. Create the MySQL Database

Start your MySQL server.

Open MySQL Workbench or the MySQL command line and execute:

```sql
CREATE DATABASE IF NOT EXISTS finmind_db;
```

Then execute the SQL statements in:

```text
database/schema.sql
```

The application also uses currency conversion fields. If your database was created using the current schema file, execute this migration once:

```sql
USE finmind_db;

ALTER TABLE receipts
ADD COLUMN exchange_rate DECIMAL(18,8) NULL,
ADD COLUMN total_amount_inr DECIMAL(12,2) NULL,
ADD COLUMN conversion_updated_at TIMESTAMP NULL;
```

If these columns already exist in your database, do not run the migration again.

### 6. Run the Application

From the project root:

```bash
python app.py
```

The application will start locally at:

```text
http://127.0.0.1:5000/
```

---

## Application Pages

| Page | Route | Purpose |
|---|---|---|
| Dashboard | `/` | Main application dashboard |
| Upload Receipt | `/upload` | Upload and review receipt images |
| Expenses | `/expenses` | View saved expenses |
| Receipt Details | `/receipt/<receipt_id>` | View an individual receipt |
| Analytics | `/analytics` | Spending analytics |
| Anomalies | `/anomalies` | Expense anomaly detection |
| Reports | `/reports` | PDF and CSV reports |
| Settings | `/settings` | Preferences and service checks |

---

## API Endpoints

### Application

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Application health check |
| GET | `/api` | API information |

### Receipt Processing

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/receipts/analyze` | Analyze an uploaded receipt |
| POST | `/api/receipts/confirm` | Confirm reviewed receipt data |
| GET | `/receipt-images/<receipt_id>` | Retrieve a saved receipt image |

Receipt analysis and confirmation are separate operations. The receipt is saved only after confirmation.

### Analytics

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/analytics` | Retrieve expense analytics |

### Anomaly Detection

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/anomalies` | Analyze expenses for anomalies |
| GET | `/api/anomalies/health` | Check anomaly service availability |

### Reports

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/reports/pdf` | Download PDF expense report |
| GET | `/api/reports/csv` | Download CSV expense report |

---

## Database Design

FINMIND AI uses MySQL to store receipt information and purchased items.

### Receipts Table

Stores:

- Receipt ID.
- Image hash.
- Merchant name.
- Transaction date.
- Currency.
- Subtotal.
- Tax amount.
- Total amount.
- Expense category.
- Payment method.
- Currency conversion information.
- Creation timestamp.

### Receipt Items Table

Stores:

- Receipt ID.
- Item name.
- Quantity.
- Item price.

The `receipt_items` table references the `receipts` table using the receipt ID. Deleting a receipt cascades to its associated items.

---

## Testing

The project contains tests for important application components.

Test files include:

```text
tests/
├── test_api.py
├── test_currency.py
├── test_database.py
├── test_date_validation.py
├── test_duplicate_database.py
├── test_duplicates.py
├── test_gemini.py
└── test_receipts.py
```

Run the test suite using:

```bash
python -m pytest
```

Run an individual test:

```bash
python -m pytest tests/test_duplicates.py -v
```

Some tests require a working MySQL database or valid Gemini API credentials.

---

## Security and Data Handling

FINMIND AI includes several basic safeguards:

- API keys and database credentials are configured through environment variables.
- `.env`, virtual environments, uploaded receipts, and generated reports are excluded from Git.
- Receipt uploads are restricted to JPG, PNG, and WEBP.
- Uploaded images are limited to 10 MB.
- Images are checked for valid image formats.
- Receipt data is validated before database insertion.
- SQL queries use parameterized values.
- Duplicate receipts are checked before saving.
- Receipt review tokens expire after 30 minutes.

### Current Limitations

This repository is a local development and hackathon project, not a production-ready financial platform.

Before public deployment, additional safeguards are required, including:

- User authentication and authorization.
- Session-bound receipt confirmation tokens.
- CSRF protection.
- API rate limiting.
- Secure production secret management.
- HTTPS and secure cookie configuration.
- More robust temporary-file cleanup.
- Production error handling and monitoring.
- Backup and recovery procedures.
- Privacy controls for financial and receipt data.

Do not use the current development server configuration as a production deployment setup.

---

## Future Improvements

Planned areas for improvement include:

- User authentication and individual expense accounts.
- More advanced AI-based expense categorization.
- Better receipt OCR for low-quality images.
- Budget planning and spending limits.
- Recurring expense tracking.
- Financial forecasting.
- More advanced anomaly detection.
- Improved security and production deployment.
- Cloud storage and scalable infrastructure.
- Automated report scheduling.

---

## Contributing

Contributions, suggestions, and feedback are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test your changes.
5. Submit a pull request.

---

## Disclaimer

FINMIND AI is an educational and hackathon project. Its AI-generated receipt data and anomaly findings may contain errors. Always review extracted financial information before relying on it.

Currency conversion values depend on the external exchange-rate service and should not be treated as official accounting or financial records without independent verification.

---

## Author

**FINMIND AI**

Developed as an AI/ML and Generative AI project.

GitHub: https://github.com/KedarchettySandeepo

Repository: https://github.com/KedarchettySandeepo/FINMIND-AI

---

<p align="center">
  <strong>FINMIND AI</strong><br>
  Transforming receipts into financial intelligence.
</p>