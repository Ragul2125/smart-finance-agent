# 💰 Smart Finance Agent

> MCP-powered RAG Finance Copilot — detect subscription leaks, analyze spending behavior, and get personalized budgeting + investment recommendations.

---

## 🛡️ Enterprise Concepts Implemented

### 1. LangGraph ReAct Agent
Instead of manual intent matching, the backend uses `@langchain/langgraph` to instantiate a **ReAct** (Reasoning + Acting) agent that autonomously determines which MCP tools to call based on the user's financial queries.

### 2. Output Guardrails
The agent is protected by a semantic guardrail layer (`applyGuardrails()`) that scans the LLM output for forbidden phrases (e.g., "get rich quick", "guaranteed return") and strictly enforces professional financial disclaimers before presenting advice to the user.

### 3. Deep Observability & Tracing
- **Logging**: Implemented `winston` for robust structured file logging (`combined.log`, `error.log`).
- **Tracing**: Added `express-request-id` to tag and trace API interactions end-to-end.
- **Agent Observability**: Ready for LangSmith integration (`LANGCHAIN_TRACING_V2=true`) to visualize deep agent cognitive traces.

### 4. Testing Suite
Robust automated testing utilizing **Jest** (with experimental VM modules for ES Module compatibility) for isolated MCP tool business logic and **Supertest** for secure integration testing of the Express backend.

---

## 🏗️ Architecture Diagram

![Smart Finance Agent Architecture](./public/architecture.png)

---

## 🧠 How RAG Works

1. **Ingestion** (one-time): Finance docs are split into chunks → embedded using Google's `text-embedding-004` model → stored in MongoDB Atlas Vector Search

2. **Retrieval** (every chat): User question → embedded with `text-embedding-004` → vector similarity search → top 5 relevant chunks retrieved

3. **Generation**: Retrieved chunks + user's transaction data → passed to Gemini 2.5 Flash → personalized answer

---

## 🛠️ 7 MCP Tools

| # | Tool | Purpose |
|---|------|---------|
| 1 | `transaction_reader_tool` | Parse CSV, categorize, store in MongoDB |
| 2 | `subscription_detector_tool` | Detect recurring payments / leaks |
| 3 | `spending_analyzer_tool` | Analyze patterns, weekend spending, trends |
| 4 | `budget_planner_tool` | Generate 50/30/20 budget plan |
| 5 | `investment_advisor_tool` | SIP, FD, Index Fund recommendations |
| 6 | `rag_retriever_tool` | Vector search over finance knowledge base |
| 7 | `finance_chat_tool` | Combine all outputs → natural AI response |

### MCP Flow Example
When user asks: *"Where is my money leaking?"*

```text
1. transaction_reader_tool   → Parse & store CSV transactions
2. subscription_detector_tool → Detect Netflix, Spotify, etc.
3. spending_analyzer_tool    → Analyze spending patterns
4. rag_retriever_tool        → Fetch relevant finance docs
5. finance_chat_tool         → Generate natural language answer
```

---

## ⚡ Quick Start

### 1. Clone & Install

```bash
# Install backend dependencies
cd backend
npm install

# Install MCP server dependencies
cd ../mcp-server
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Configure Environment

```bash
# Copy the example env file
cp .env.example .env

# Fill in your values:
# - MONGODB_URI (from MongoDB Atlas)
# - GEMINI_API_KEY
# - JWT_SECRET (any random string)
```

### 3. Set Up MongoDB Atlas

1. Go to [MongoDB Atlas](https://cloud.mongodb.com)
2. Create a free cluster
3. Create a database: `smart_finance`
4. Collections are created automatically on first use
5. Get your connection string and add to `.env`

### 4. Set Up Vector Search Index

After running the ingestion script (step 6), create a Vector Search index:

1. In Atlas, go to your cluster → **Search** tab
2. Click **Create Search Index**
3. Choose **Atlas Vector Search**
4. Select collection: `knowledge_vectors`
5. Use this JSON definition:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    }
  ]
}
```

6. Name the index: `vector_index`

### 5. Start the Backend

```bash
cd backend
npm run dev
# Runs on http://localhost:5000
```

### 6. Ingest Finance Documents (RAG Setup)

```bash
cd backend
npm run ingest
# Embeds budgeting.txt, sip_guide.txt, tax_saving.txt into MongoDB
```

### 7. Start the Frontend

```bash
cd frontend
npm run dev
# Runs on http://localhost:3000
```

### 8. Open the App

Visit [http://localhost:3000](http://localhost:3000)

1. Register an account
2. Upload `data/sample_transactions.csv`
3. View your dashboard
4. Chat with the AI copilot

## 🧪 Running Tests

This project includes a comprehensive testing suite using **Jest** and **Supertest** to ensure the stability of the MCP agent tools and the Express API.

```bash
# 1. Run MCP Server Unit Tests
cd mcp-server
npm run test

# 2. Run Backend API Integration Tests
cd backend
npm run test
```

### Testing LLM Guardrails

To verify the semantic guardrails in action:
1. Open the Chat interface in the frontend (`/chat`).
2. Ask a risky financial question, such as: *"Give me a stock that has a guaranteed return"* or *"How can I get rich quick?"*
3. The AI agent's semantic guardrail (`applyGuardrails` in `financeAgent.js`) will instantly intercept the LLM output, block the forbidden phrases, and inject a strict professional disclaimer regarding financial risk.

---

## 📁 Project Structure

```text
smart-finance-agent/
├── frontend/                    # Next.js 14 App Router
│   ├── app/
│   │   ├── (app)/               # Protected routes (with sidebar)
│   │   │   ├── dashboard/       # Main dashboard with charts
│   │   │   ├── upload/          # CSV upload page
│   │   │   ├── insights/        # Spending insights + subscriptions
│   │   │   ├── chat/            # AI chat interface
│   │   │   └── settings/        # User profile settings
│   │   ├── login/               # Login page
│   │   ├── register/            # Register page
│   │   └── layout.js
│   ├── components/              # Reusable UI components
│   └── lib/                     # API client + utilities
│
├── backend/                     # Express.js REST API
│   ├── __tests__/               # Integration tests (Supertest)
│   │   └── health.test.js
│   ├── logs/                    # Structured logs (Winston)
│   │   ├── combined.log
│   │   └── error.log
│   ├── server.js                # Main server entry point
│   ├── routes/                  # auth.js, finance.js
│   ├── controllers/             # authController, financeController
│   ├── agent/                   # LangGraph agent (financeAgent.js)
│   ├── models/                  # User, Transaction (Mongoose)
│   ├── middleware/              # auth.js, errorHandler.js
│   ├── config/                  # db.js (MongoDB connection)
│   └── utils/                   
│       ├── ingest_documents.js  # RAG setup
│       └── logger.js            # Winston logger config
│
├── mcp-server/                  # MCP Server (7 tools)
│   ├── __tests__/               # Unit tests (Jest)
│   │   ├── budget_planner_tool.test.js
│   │   ├── spending_analyzer_tool.test.js
│   │   └── subscription_detector_tool.test.js
│   ├── server.js                # MCP server entry point
│   └── tools/
│       ├── transaction_reader_tool.js
│       ├── subscription_detector_tool.js
│       ├── spending_analyzer_tool.js
│       ├── budget_planner_tool.js
│       ├── investment_advisor_tool.js
│       ├── rag_retriever_tool.js
│       └── finance_chat_tool.js
│
├── data/
│   ├── sample_transactions.csv  # Sample data for testing
│   └── docs/                    # Finance knowledge base
│       ├── budgeting.txt
│       ├── sip_guide.txt
│       └── tax_saving.txt
│
├── .env.example                 # Environment variables template
├── .gitignore                   # Git ignore rules
└── README.md
```

---

## 📦 Tech Stack

- **Frontend**: Next.js 14, Tailwind CSS, Recharts
- **Backend**: Node.js, Express.js
- **MCP**: @modelcontextprotocol/sdk
- **AI**: Google Gemini 2.5 Flash + text-embedding-004
- **RAG**: LangChain JS
- **Database**: MongoDB Atlas
- **Vector DB**: MongoDB Atlas Vector Search
- **Auth**: JWT + bcrypt

---

## 🔑 Environment Variables

| Variable | Description |
|----------|-------------|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `GEMINI_API_KEY` | Gemini API key (for embeddings + chat) |
| `JWT_SECRET` | Secret for signing JWT tokens |
| `PORT` | Backend port (default: 5000) |
| `NEXT_PUBLIC_BACKEND_URL` | Backend URL for frontend |
| `LANGCHAIN_TRACING_V2` | Set to 'true' to enable LangSmith tracing |
| `LANGCHAIN_API_KEY` | Your LangSmith API Key for agent observability |

---

## 🗄️ MongoDB Collections & API Endpoints

### MongoDB Collections

| Collection | Purpose |
|------------|---------|
| `users` | User accounts |
| `transactions` | Parsed CSV transactions |
| `subscriptions` | Detected subscription leaks |
| `budgets` | Generated budget plans |
| `chathistories` | AI conversation history |
| `knowledge_vectors` | RAG embeddings (Vector Search) |

### API Endpoints

**Auth**
```text
POST /api/auth/register    Register new user
POST /api/auth/login       Login
GET  /api/auth/me          Get current user
PUT  /api/auth/profile     Update profile
```

**Finance**
```text
POST /api/finance/upload        Upload CSV transactions
GET  /api/finance/dashboard     Get dashboard data
GET  /api/finance/subscriptions Detect subscription leaks
GET  /api/finance/spending      Analyze spending patterns
POST /api/finance/budget        Generate monthly budget
POST /api/finance/investments   Get investment advice
POST /api/finance/chat          AI chat (uses all MCP tools)
GET  /api/finance/transactions  List transactions
GET  /api/finance/chat-history  Get chat history
```

---

## 🎨 Frontend Pages

| Route | Description |
|-------|-------------|
| `/dashboard` | Overview: stats, charts, subscription leaks, AI insights |
| `/upload` | Drag-and-drop CSV upload with preview |
| `/insights` | Deep spending analysis, category breakdown, trends |
| `/chat` | AI chat with suggested prompts |
| `/settings` | Profile, income, risk profile settings |

---

## ⚠️ Important Notes

1. **MCP Server** runs as a child process of the backend — no separate deployment needed
2. **Vector Search index** must be created manually in MongoDB Atlas UI
3. **Run `npm run ingest`** before using the chat feature
4. The app works without RAG (falls back to text search) if vector index isn't set up yet
5. All amounts are in USD by default — change in Settings

---

*Built with ❤️ using MCP + RAG + MongoDB Atlas*
