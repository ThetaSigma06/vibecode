# PulseFeed — Distraction-Free News Aggregator & Smart Briefing

A full-stack personalized news aggregation platform that normalizes disparate news APIs (**NewsAPI** and **GNews**) into a clean, distraction-free reading feed with smart bookmarking, reading history persistence in **MongoDB**, and an **AI Summarization Engine**.

---

## Key Features

- **Infinite Scroll Feed**: Automatically loads paginated articles as you scroll via `IntersectionObserver`, featuring thumbnails, headlines, source tags, provider badges, read-time estimates, and tone indicators.
- **Sticky Category Tabs**: Horizontal sticky navigation bar for filtering by `All`, `Tech`, `Finance`, `Global`, and `Sports`, plus dedicated `Bookmarks` and `History` views and instant headline search.
- **Distraction-Free Reading Mode**: Clicking any card opens a serif reading modal with **Add to History** and **Bookmark** actions, plus light/dark theme support.
- **AI 3-Bullet Summarization Engine**: Clicking **Summarize** on any article card triggers `POST /api/ai/summarize`, condensing the article into 3 high-signal bullet points and expanding the card inline.
- **Content Aggregation Pipeline**: Normalizes both NewsAPI and GNews schemas into a single unified article card model (`id`, `title`, `description`, `content`, `url`, `imageUrl`, `sourceName`, `provider`, `category`, `publishedAt`, `readTimeMinutes`, `sentiment`). Includes a built-in multi-source fallback dataset when API keys are not configured.
- **MongoDB Persistence (with Automatic Fallback)**: Persists user-specific bookmarks and reading history in MongoDB via Mongoose. If MongoDB is not running, the backend automatically falls back to a local JSON store (`server/data/user-states.json`) so the app runs out of the box.

### Extra AI Capabilities
1. **Ask AI About This Article**: A contextual Q&A drawer inside Reading Mode (`POST /api/ai/ask`) with quick prompts and custom follow-up questions grounded in the article.
2. **AI Daily Briefing**: One-click executive digest (`POST /api/ai/briefing`) summarizing trending themes, tone distribution, and top stories for the active category.

---

## Tech Stack

- **Frontend**: React 19, Vite, Lucide Icons, CSS custom properties (light/dark editorial theme)
- **Backend**: Node.js, Express, Mongoose
- **Database**: MongoDB (Docker Compose included) with local JSON fallback

---

## Quick Start (Runs on Any Machine)

### Prerequisites
- **Node.js 20+** (tested on Node 24)
- **Docker** *(optional, for local MongoDB)*

### 1. Clone & Install Dependencies
```bash
git clone <your-repo-url>
cd pulsefeed-news-aggregator
npm run setup
```
> **Windows PowerShell note:** If `npm.ps1` is blocked by execution policy, use `npm.cmd run setup` and `npm.cmd run dev`.

### 2. Configure Environment Variables
Copy the example environment file:
```bash
cp .env.example .env
```
*(PowerShell: `Copy-Item .env.example .env`)*

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | Backend API port |
| `MONGODB_URI` | No | `mongodb://127.0.0.1:27017/pulsefeed_news` | MongoDB connection string (falls back to local JSON if unreachable) |
| `NEWSAPI_KEY` | No | *(empty)* | Live [NewsAPI](https://newsapi.org) key |
| `GNEWS_API_KEY` | No | *(empty)* | Live [GNews](https://gnews.io) key |

### 3. Start MongoDB *(Optional)*
```bash
docker compose up -d
```

### 4. Run the App
```bash
npm run dev
```
- **Frontend**: `http://localhost:5173`
- **Backend Health**: `http://localhost:5000/api/health`



## Project Structure

```text
├── electron/                # Electron desktop wrapper
│   └── main.cjs
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── ArticleCard.jsx
│   │   │   ├── BriefingPanel.jsx
│   │   │   └── ReadingModal.jsx
│   │   ├── api.js
│   │   ├── App.jsx
│   │   └── index.css
│   └── vite.config.js
├── server/                  # Express + Mongoose backend
│   ├── src/
│   │   ├── config/db.js
│   │   ├── data/fallbackArticles.js
│   │   ├── models/UserArticleState.js
│   │   ├── routes/
│   │   │   ├── ai.js
│   │   │   ├── articles.js
│   │   │   └── userState.js
│   │   ├── services/
│   │   │   ├── aggregator.js
│   │   │   ├── aiEngine.js
│   │   │   └── userStateService.js
│   │   └── index.js
├── docker-compose.yml       # One-command local MongoDB 7
├── .env.example             # Environment template
└── package.json             # Root scripts (setup, dev, build)
```

---

## API Reference

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Server status, active storage (`mongodb` or `local-json-fallback`), and live API status |
| `GET` | `/api/articles?category=All&page=1&limit=6&search=` | Paginated, normalized feed from NewsAPI & GNews |
| `GET` | `/api/user-state` | Fetch persisted bookmarks and reading history (`x-user-id` header) |
| `POST` | `/api/user-state/bookmark` | Toggle bookmark for an article |
| `POST` | `/api/user-state/history` | Add/remove an article in reading history |
| `DELETE` | `/api/user-state/history` | Clear reading history |
| `POST` | `/api/ai/summarize` | Generate 3-bullet AI summary for an article |
| `POST` | `/api/ai/ask` | Ask a contextual question about an article |
| `POST` | `/api/ai/briefing` | Generate executive briefing for the active feed |
