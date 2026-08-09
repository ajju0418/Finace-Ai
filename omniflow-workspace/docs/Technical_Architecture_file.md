# FinOptiq: Technical Architecture & Stack Definition

**Document Version:** 1.0
**Phase:** System Design & Engineering Blueprint

## 1. Architectural Overview

FinOptiq operates on a **Local-First Microservices Architecture**. To guarantee absolute data privacy (Zero-Cloud policy), the entire application runs locally on the user's machine using containerization. The system is decoupled into three primary nodes: a frontend client, a robust transactional backend, and a dedicated AI processing engine.

## 2. The Technology Stack

| Layer | Technology Choice | Rationale & Purpose |
| --- | --- | --- |
| **Frontend (UI & Client)** | **Angular or React**, HTML, CSS | Provides a highly responsive, component-based user interface. These frameworks excel at state management, which is critical when dynamically filtering transaction lists and re-rendering charts. |
| **Data Visualization** | **D3.js or Chart.js** | Required for rendering the complex, multi-node Sankey diagrams that visualize cash flow from income to expenses. |
| **Backend (Core API)** | **Java with Spring Boot** | Delivers enterprise-grade stability for financial data. Spring Boot’s robust ecosystem is ideal for building RESTful APIs and managing complex transaction logic. |
| **Data Processing** | **Spring Batch** | Handles the heavy lifting of parsing, validating, and mapping large CSV files efficiently without memory leaks. |
| **AI & ML Microservice** | **Python (FastAPI)** | A lightweight Python service dedicated entirely to handling the AI logic and communicating with the local LLM. |
| **Local Gen AI Engine** | **Ollama / HuggingFace** | Runs quantized open-weights generative AI models (e.g., Llama 3 8B or Mistral) entirely on-device to ensure sensitive merchant data never pings an external server. |
| **Database** | **PostgreSQL** | A powerful, structured relational database running locally to maintain ACID compliance for the unified financial ledger. |
| **Deployment** | **Docker & Docker Compose** | Orchestrates the frontend, Java backend, Python AI service, and database into a single, one-click local deployment environment. |

---

## 3. Core System Components & Responsibilities

### A. The Ingestion Engine (Java / Spring Boot)

* **File Upload Controller:** Exposes a REST endpoint to accept multipart CSV file uploads.
* **Dynamic Mapper:** Uses predefined logic (or calls the AI service) to identify column headers and map them to the `Transaction` entity.
* **Hash Validator:** Generates a SHA-256 hash of the incoming file to prevent processing the exact same statement twice.

### B. The AI Engine (Python / FastAPI)

* **Semantic Categorization API:** Receives a batch of transaction descriptions from the backend. Prompts the local LLM with zero-shot or few-shot generative AI techniques to return the structured JSON tags (Macro, Micro, Behavior).
* **Deduplication Evaluator:** When the backend detects two transactions within the 48-hour window with matching amounts, this service uses the LLM to calculate the semantic similarity of the merchant descriptions to confirm if they are a transfer pair.

### C. The Presentation Layer (Angular/React)

* **Dashboard Module:** Renders the Sankey cash flow diagram and high-level liquidity metrics.
* **Ledger Module:** A searchable, filterable data grid displaying the unified transactions, highlighting the autonomous merges (the `INTERNAL_TRANSFER` events).

---

## 4. Execution Data Flow: The Upload Sequence

When a user uploads a new credit card statement, the system must execute operations in a strict order to maintain ledger integrity.

1. **Client Transmission:** UI to Backend.
The user uploads the CSV via the UI. The file is sent to the Spring Boot backend as a multipart form data request.


2. **Ingestion & Normalization:** Spring Batch.
The backend parses the raw CSV, normalizes the dates and headers, and temporarily holds the records in memory.


3. **Temporal Matching:** Core Business Logic.
The system queries the PostgreSQL database for any existing transactions within 48 hours of the new records that have an exact matching absolute value (e.g., matching a new ₹10,000 Credit to a past ₹10,000 Debit).


4. **AI Verification:** Python Microservice.
Potential duplicate pairs, along with raw descriptions, are routed to the Python FastAPI service. The local Gen AI model evaluates the text context and returns a boolean confirmation of duplication.


5. **Ledger Mutation & Deep Tagging:**
Confirmed duplicates are mutated into `INTERNAL_TRANSFER`. Remaining independent transactions are run through the AI for behavioral tagging, then permanently persisted to the PostgreSQL database.


6. **Client Update:** Frontend Rendering.
The backend returns a 200 OK status. The UI fetches the updated ledger and dynamically redraws the Sankey diagram.


---