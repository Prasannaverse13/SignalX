# 🚀 SignalX — AI-Powered Market Intelligence Engine

**Ask the market. Get intelligence.**

SignalX is a real-time, AI-driven market intelligence platform that combines **live financial data, macroeconomic indicators, and prediction market sentiment** to generate actionable insights.

Built for speed, clarity, and decision-making — SignalX transforms raw data into intelligent signals.

---

# 🌐 Live System

* 🔗 API Endpoint:
  `https://ai-decision-intelligence.hub.zerve.cloud`

* 🔗 Example:

```bash
curl -X POST "https://ai-decision-intelligence.hub.zerve.cloud/predict" \
-H "Content-Type: application/json" \
-d "{\"symbol\":\"tesla\"}"
```

---

# ⚡ Core Capabilities

## 🧠 AI Decision Intelligence

* Combines **market + macro + sentiment**
* Generates:

  * Prediction (growth / decline / neutral)
  * Confidence score
  * Summary insight

---

## 📊 Real-Time Market Data

* Live stock prices via **Stooq API (no rate limits)**
* Supports:

  * Company names → auto-converted to ticker
  * Direct ticker input

---

## 🌍 Macro Intelligence

* Uses **FRED (Federal Reserve Data)**
* Tracks:

  * Interest rates (FEDFUNDS)
* Integrates macro impact into predictions

---

## 🔮 Prediction Market Signals

* Aggregates sentiment from **Polymarket**
* Extracts probabilistic signals from real-world events

---

## 🔄 Universal Input Engine

Supports:

* `tesla` → TSLA
* `apple` → AAPL
* `microsoft` → MSFT
* `nvidia` → NVDA

👉 Works for **any global stock input**

---

# 🏗 Architecture

```mermaid
graph TD
    User --> Frontend[React UI]
    Frontend --> API[FastAPI Backend]

    API --> SymbolResolver
    API --> StockAPI[Stooq Market Data]
    API --> MacroAPI[FRED]
    API --> SentimentAPI[Polymarket]

    SymbolResolver --> API
    StockAPI --> API
    MacroAPI --> API
    SentimentAPI --> API

    API --> DecisionEngine[AI Logic Layer]
    DecisionEngine --> Response[JSON Output]
    Response --> Frontend
```

Your README is already good — just needs a **clear explicit section explaining APIs used in `main.py` (Zerve backend)**.

👉 I’ve added a clean **“🔌 APIs Used” section** that you can directly insert into your README.

---

# ✅ ADD THIS SECTION TO YOUR README

(Place it after **Tech Stack** or **Architecture**)

---

## 🔌 APIs Used (Backend - Zerve Deployment)

SignalX integrates multiple external data sources inside the FastAPI backend (`main.py`) deployed on Zerve.

### 1. 📊 Stooq API — Market Data

* **Purpose:** Fetch real-time stock prices
* **Endpoint:**

```text
https://stooq.com/q/l/?s={symbol}.us&f=sd2t2ohlcv&h&e=csv
```

* **Usage:**

  * Primary source for stock prices
  * Example: TSLA, MSFT, AAPL, NVDA
* **Advantages:**

  * No API key required
  * No rate limits
  * Stable in cloud deployments

---

### 2. 🌍 FRED API — Macroeconomic Data

* **Purpose:** Fetch interest rate data (Federal Funds Rate)
* **Endpoint:**

```text
https://api.stlouisfed.org/fred/series/observations
```

* **Parameters:**

  * `series_id = FEDFUNDS`
  * `api_key = your_key`
* **Usage:**

  * Provides macroeconomic signal for decision engine

---

### 3. 🔮 Polymarket API — Sentiment Data

* **Purpose:** Extract prediction market sentiment
* **Endpoint:**

```text
https://gamma-api.polymarket.com/markets
```

* **Usage:**

  * Aggregates probabilities from active markets
  * Converts them into sentiment score

---

### 4. 🧠 Internal Logic (Not External API)

* **Symbol Resolver**

  * Converts natural language → ticker
  * Example:

    * `tesla → TSLA`
    * `microsoft → MSFT`

* **Decision Engine**

  * Combines:

    * Stock price
    * Interest rate
    * Market sentiment
  * Outputs prediction (growth / decline / neutral)

---

---

# 🧠 Decision Engine Logic

SignalX uses a hybrid intelligence model:

### Inputs:

* Stock Price
* Interest Rate
* Market Sentiment

### Logic:

```text
IF price low + sentiment low → decline  
IF sentiment high → growth  
ELSE → neutral
```

### Output:

* Prediction
* Confidence
* AI summary

---

# 🛠 Tech Stack

## Backend

* FastAPI
* Python 3.11
* Requests

## Frontend

* React + TypeScript
* Tailwind CSS
* Framer Motion

## Data Sources

* Stooq (Market Data)
* FRED (Macro Data)
* Polymarket (Sentiment)

## Deployment

* Zerve Cloud (AI deployment infra)

---

# ⚙️ API Reference

## POST `/predict`

### Request

```json
{
  "symbol": "tesla"
}
```

### Response

```json
{
  "input": "tesla",
  "symbol": "TSLA",
  "live_data": {
    "stock_price": 427.92,
    "interest_rate": 3.64,
    "polymarket_sentiment": 0.3
  },
  "prediction": "neutral",
  "confidence": 0.65,
  "summary": "AI analysis for TSLA based on macro + market + sentiment signals."
}
```

---

# 🔥 Key Innovations

### 1. Multi-Source Intelligence Fusion

Combines:

* Financial markets
* Macroeconomics
* Prediction markets

---

### 2. No API Limit Architecture

* Eliminates dependency on unstable APIs
* Uses **Stooq (unlimited, cloud-safe)**

---

### 3. Smart Symbol Resolution

* Converts natural language → ticker
* Works without manual mapping for most cases

---

### 4. Fail-Safe Design

* No crashes
* Graceful fallback handling
* Production-ready API behavior

---

# 🚀 Getting Started (Local)

## 1. Clone Repo

```bash
git clone https://github.com/your-username/signalx.git
cd signalx
```

## 2. Install Dependencies

```bash
pip install fastapi uvicorn requests
```

## 3. Run Server

```bash
uvicorn main:app --host 0.0.0.0 --port 8080
```

## 4. Test

```bash
curl -X POST "http://localhost:8080/predict" \
-H "Content-Type: application/json" \
-d "{\"symbol\":\"apple\"}"
```

---

# 🌍 Deployment

SignalX is deployed using:

* **Zerve AI Hub**
* Containerized FastAPI app
* Port: `8080`

---

# 🧪 Example Use Cases

* 📈 Stock analysis dashboards
* 🤖 AI trading assistants
* 📊 Macro-aware investing tools
* 🧠 Decision support systems
* 📰 Financial intelligence platforms

---

# ⚠️ Limitations

* Not financial advice
* Sentiment is probabilistic (not deterministic)
* Real-time data depends on external APIs

---

# ⚖️ Disclaimer

SignalX provides AI-generated insights for educational and informational purposes only.
It does not constitute financial advice. Always conduct your own research before making investment decisions.

---

# 💡 Future Enhancements

* 📉 Live charts (TradingView integration)
* 🔍 Autocomplete stock search
* ⏱ Real-time streaming updates
* 🧠 Advanced ML models
* 📊 Portfolio analytics

---

# 🧑‍💻 Author

Built by **Prasannaram**
AI Infrastructure • DevOps • AIOps

---

# ⭐ Tagline

**SignalX — Where data meets decision.**

---

