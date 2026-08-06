# OmniFlow AI: Core Context & Business Logic

## The Vision
OmniFlow AI is a privacy-first, local personal finance intelligence tool. It ingests CSV statements from multiple bank accounts and credit cards, normalizes the data, and uses local AI to categorize spending, identify trends, and eliminate duplicate transactions.

## The Core Business Problem (The "Duplicate Transfer" Issue)
When a user pays their credit card bill (e.g., ₹10,000) from their main bank account, it appears as:
1. A **DEBIT** in the bank CSV (e.g., "UPI/HDFC/CC-BILL").
2. A **CREDIT** in the card CSV (e.g., "CREDIT CARD PAYMENT THANK YOU").
If both are counted, the system artificially inflates expenses by ₹10,000. 
**The Solution:** The system MUST autonomously identify these overlapping transactions within a 48-hour window and merge them into a single `TRANSFER` event.

## Key Deliverables
1. **CSV Ingestion Engine:** Upload multiple raw CSV files; dynamically map columns to a unified schema.
2. **AI Deduplication:** Local LLM matches transfers between accounts.
3. **Behavioral Categorization:** Deep tagging (e.g., `Category: Automotive, Sub-Category: Touring Mods, Habit-Flag: True`).
4. **Cash Flow Visualization:** A Sankey diagram showing exactly how money flows from income to expenses/assets.
