Product Vision & Business Requirements Document (BRD)
Project Name: FinOptiq (formerly OmniFlow AI)
Document Version: 1.0
Product Type: Privacy-First Personal Finance & Reconciliation Engine

1. Executive Summary
FinOptiq is a local-first, AI-powered personal finance application designed to autonomously ingest, map, and analyze disparate financial data streams (CSV statements). By utilizing on-device Large Language Models (LLMs), FinOptiq provides enterprise-grade data reconciliation, deep-tagging categorization, and cash flow visualization without compromising user privacy.

2. Problem Statement
Managing personal finances across multiple institutions relies on fragmented, unstructured CSV data. Current market solutions suffer from three critical flaws:

The Double-Counting Anomaly (Reconciliation Failure): When users transfer funds between owned accounts (e.g., paying a credit card from a checking account), legacy systems log two independent transactions (a debit and a credit). This artificially inflates both apparent income and expenses, breaking the user's cash flow reality.

Data Privacy Risks: Existing tools require cloud APIs and Plaid integrations, exposing sensitive financial history to third-party servers and LLM training pipelines.

Shallow Categorization: Traditional rule-based engines fail to understand user behavior, offering generic tags (e.g., "Food") rather than actionable insights.

3. The Solution (Product Vision)
FinOptiq acts as an intelligent, stateless processing engine residing entirely on the user's local machine.

It solves the double-counting anomaly through an autonomous time-series matching algorithm and LLM-based text evaluation. It normalizes unstructured bank data into a unified ledger, identifies internal money movement, and renders a perfectly balanced view of the user's financial health via dynamic Sankey visualizations.

4. Core Business Logic & Rules
This section defines the strict computational rules the system must follow to ensure perfect ledger accuracy.

4.1 Data Ingestion & Normalization Logic
Rule 1 - Dynamic Schema Mapping: Financial institutions use varying headers (Txn Date, Value Date, Transaction Date). The system must use a semantic matching layer to map any uploaded CSV to a unified standard schema: [Transaction_ID (UUID), Date, Description, Amount, Type (Debit/Credit), Source_Account].

Rule 2 - Idempotency: If the same CSV is uploaded twice, the system must detect duplicate hashes and reject the duplicate to prevent ledger corruption.

4.2 The Reconciliation Engine (Duplicate Transfer Resolution)
To solve the double-counting anomaly, the system must execute the following heuristic matching logic:

Time-Window Boundary: The system scans for DEBIT and CREDIT events across different accounts that occur within a rolling 48-hour window.

Value Matching: The absolute value of the DEBIT must exactly equal the absolute value of the CREDIT.

Semantic Verification: The local LLM evaluates the transaction descriptions of the matched pair (e.g., "HDFC CC BILL" and "CREDIT CARD PAYMENT THANK YOU"). If the LLM confidence score is >85% that these represent the same event, the pair is flagged.

Ledger Mutation: Flagged pairs are hidden from "Income" and "Expense" totals and merged into a single, neutral INTERNAL_TRANSFER entity.

4.3 Behavioral Deep-Tagging Logic
Multi-Dimensional Tagging: The LLM does not just assign a category; it generates a structured JSON object for each transaction.

Structure:

Macro-Category: (e.g., Housing, Transportation, Lifestyle)

Micro-Category: (e.g., Rent, Fuel, Coffee Shops)

Behavioral Flag: Boolean flag for recurring habits (e.g., is_subscription: true, is_impulse_buy: true).

4.4 Cash Flow Calculation & Visualization
Equation: Total Income - (Total Expenses + Asset Investments) = Net Liquidity.

Visualization Rule: The Sankey diagram must dynamically render the origin of every rupee. Nodes must represent Income Sources on the left, routing through Fixed Expenses, Variable Expenses, and Investments on the right. INTERNAL_TRANSFER entities must be excluded from this specific flow to prevent visual inflation.