# Technical Boundaries & Architecture

## Frontend
- **Framework:** Angular (latest stable, Standalone Components only).
- **Language:** TypeScript.
- **Styling:** Tailwind CSS (Dark mode preferred: slate/charcoal background, neon accents).
- **Visualizations:** D3.js and `d3-sankey`.

## Backend
- **Framework:** Spring Boot (Java 21+).
- **Build Tool:** Maven.
- **CSV Parsing:** OpenCSV.
- **AI Integration:** Spring AI.

## Database
- **Primary Datastore:** MongoDB (Local instance).
- **Rationale:** Schema-less NoSQL is required because different bank CSVs have entirely different column structures.

## AI Infrastructure
- **Model Runner:** Ollama (running locally).
- **Primary Model:** Llama 3 (8B) or Mistral.
