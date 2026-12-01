# Briefly — Intelligent News Aggregator

\<p align="center">   \<strong>Good stories. Zero noise.\</strong>   \<br />   A personalized, distraction-free news reading experience. \</p>

\<p align="center">   \<img src="[https://img.shields.io/badge/Next.js-16.4.6-black?logo=next.js](https://img.shields.io/badge/Next.js-16.4.6-black?logo=next.js)" alt="Next.js" />   \<img src="[https://img.shields.io/badge/React-19-blue?logo=react](https://img.shields.io/badge/React-19-blue?logo=react)" alt="React" />   \<img src="[https://img.shields.io/badge/TypeScript-5-blue?logo=typescript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)" alt="TypeScript" />   \<img src="[https://img.shields.io/badge/MongoDB-Atlas-green?logo=mongodb](https://img.shields.io/badge/MongoDB-Atlas-green?logo=mongodb)" alt="MongoDB" />   \<img src="[https://img.shields.io/badge/News-GNews-orange](https://img.shields.io/badge/News-GNews-orange)" alt="GNews" /> \</p>

---

## Overview

**Briefly** is a full-stack news aggregation platform designed to make staying informed simpler and more intentional.

It consolidates news from an external news provider into a unified reading experience, allowing users to explore topics, discover relevant stories, save articles, maintain reading history and interact with lightweight assistant capabilities.

The application combines a responsive editorial-style interface with server-side API integration and persistent data storage.

**Project repository:**
[https://github.com/sharu1234-coder/briefly-news-aggregator](https://github.com/sharu1234-coder/briefly-news-aggregator)

## Key Features

### 1. Personalized News Discovery

- Aggregated news through the GNews API.
- Unified article normalization across provider responses.
- Category-based navigation:
  - For You
  - Technology
  - Finance
  - Global
  - Sports
- Keyword-based news search.
- Infinite scrolling with automatic pagination.
- Article thumbnails, headlines, source names and publication timestamps.
- Duplicate article filtering.

### 2. Distraction-Free Reading Experience

- Clean article cards with an editorial-style layout.
- Interactive article reading modal.
- Article descriptions and available content previews.
- Direct links to original publishers.
- Responsive reading interface.

### 3. Smart Bookmarks and Reading History

- Save interesting articles for later.
- Remove previously saved bookmarks.
- Add articles to reading history.
- Retrieve saved articles across page refreshes.
- Guest-session-based data separation.
- MongoDB persistence with browser-storage fallback.

### 4. Three-Point Summarization Engine

Users can select **Summarize** to generate a compact three-point representation of an article.

The backend processes the available article text and returns exactly three summary entries for display within the article card.

The current implementation uses deterministic text-condensation logic to simulate an AI summarization request. It does not call an external LLM.

### 5. Conversational News Discovery

Users can describe the news they want in natural language.

Example:

> Show me technology news in India.

The assistant cleans the request, constructs a news search query, calls the GNews search endpoint and displays matching stories.

Results can be opened directly from the assistant interface.

### 6. Ask This Article

Users can ask questions about an opened article.

Example questions:

- What is the main point of this article?
- Explain the key takeaway.
- What happened in this story?
- What information does the article provide?

The current implementation uses extractive text processing and keyword-based sentence selection. Broad questions are answered using available article sentences.

The assistant explicitly indicates when the publisher's preview does not contain enough information.

> The two assistant capabilities are currently simulated implementations rather than live LLM-powered features.

---

## Technology Stack

| Layer                   | Technologies               |
| ----------------------- | -------------------------- |
| Frontend framework      | Next.js App Router         |
| UI library              | React                      |
| Programming language    | TypeScript                 |
| Styling                 | Tailwind CSS 4, Custom CSS |
| Icons                   | Lucide React               |
| News provider           | GNews API                  |
| Backend                 | Next.js Route Handlers     |
| Database                | MongoDB Atlas              |
| Database driver         | MongoDB Node.js Driver     |
| Validation              | Zod                        |
| Browser persistence     | localStorage               |
| Development environment | Visual Studio Code         |

### Why this architecture?

Briefly uses a unified Next.js application for its frontend and backend.

This keeps API integrations server-side, simplifies deployment and avoids maintaining separate frontend and backend services.

The news provider response is normalized before it reaches the UI, while database access is isolated in reusable backend utilities.

---

## System Architecture

```text
                 USER
                  |
                  v
       NEXT.JS / REACT FRONTEND
                  |
       +----------+-----------+
       |          |           |
       v          v           v
   NEWS FEED   READER      ASSISTANT
       |          |           |
       +----------+-----------+
                  |
                  v
          NEXT.JS API ROUTES
                  |
      +-----------+------------+
      |           |            |
      v           v            v
   NEWS API   SUMMARIZER   ASSISTANT API
      |           |            |
      v           v            v
    GNEWS      TEXT-BASED    GNEWS SEARCH
                LOGIC         / TEXT LOGIC

                  |
                  v
          PERSISTENCE LAYER
                  |
           +------+------+
           |             |
           v             v
        MONGODB       LOCAL STORAGE
       (Optional)       (Fallback)
```

## Project Structure

```text
briefly-news-aggregator/
│
├── public/
│
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── assistant/
│   │   │   │   └── route.ts
│   │   │   ├── bookmarks/
│   │   │   │   └── route.ts
│   │   │   ├── history/
│   │   │   │   └── route.ts
│   │   │   ├── news/
│   │   │   │   └── route.ts
│   │   │   └── summarize/
│   │   │       └── route.ts
│   │   │
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   │
│   ├── lib/
│   │   ├── article-schema.ts
│   │   ├── db.ts
│   │   └── session.ts
│   │
│   └── types/
│       └── article.ts
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
└── tsconfig.json
```

## Getting Started

### Prerequisites

Install the following:

- Node.js 20.9 or newer
- npm
- Git
- A GNews API account
- MongoDB Atlas account (optional for browser-storage fallback)

### 1. Clone the repository

```bash
git clone https://github.com/sharu1234-coder/briefly-news-aggregator.git

cd briefly-news-aggregator
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root.

```env
GNEWS_API_KEY=your_gnews_api_key

MONGODB_URI=your_mongodb_connection_string

MONGODB_DB=news_aggregator
```

**Environment variable reference**

| Variable        | Description                          |
| --------------- | ------------------------------------ |
| `GNEWS_API_KEY` | API credential used to retrieve news |
| `MONGODB_URI`   | MongoDB Atlas connection string      |
| `MONGODB_DB`    | MongoDB database name                |

The MongoDB URI is optional for local development. Without it, bookmarks and history use browser localStorage.

Never commit `.env.local` or expose API credentials in frontend code.

### 4. Run the development server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

The application is now available locally.

---

## Backend API Reference

All API routes are implemented using Next.js Route Handlers.

| Method | Endpoint         | Description                                 |
| ------ | ---------------- | ------------------------------------------- |
| GET    | `/api/news`      | Retrieve normalized news articles           |
| GET    | `/api/bookmarks` | Retrieve saved articles                     |
| POST   | `/api/bookmarks` | Save a bookmark                             |
| DELETE | `/api/bookmarks` | Remove a bookmark                           |
| GET    | `/api/history`   | Retrieve reading history                    |
| POST   | `/api/history`   | Add an article to history                   |
| POST   | `/api/summarize` | Generate a three-point summary              |
| POST   | `/api/assistant` | Handle article questions and news discovery |

### News API

Example:

```http
GET /api/news?category=Tech&page=1
```

Search example:

```http
GET /api/news?q=artificial%20intelligence&page=1
```

The backend retrieves articles, normalizes their fields and returns a common article model.

### Summarization API

Example request:

```json
{
  "title": "Example news headline",
  "articleText": "Available article content..."
}
```

Example response structure:

```json
{
  "summary": [
    "First key point.",
    "Second key point.",
    "Third key point."
  ],
  "mode": "simulated"
}
```

### Assistant API

Article question request:

```json
{
  "mode": "ask",
  "question": "What is the main point of this article?",
  "article": {
    "title": "Example headline",
    "description": "Article description",
    "content": "Available article text",
    "url": "https://example.com/article",
    "id": "https://example.com/article",
    "image": "",
    "publishedAt": "",
    "sourceName": "Example News",
    "sourceUrl": "https://example.com"
  }
}
```

News discovery request:

```json
{
  "mode": "discover",
  "question": "Show me technology news in India"
}
```

---

## Database Design

MongoDB stores user-specific article snapshots rather than depending exclusively on live news-provider responses.

### Collections

**bookmarks**

| Field        | Purpose                              |
| ------------ | ------------------------------------ |
| `userId`     | Guest session identifier             |
| `articleUrl` | Unique article reference per session |
| `article`    | Stored article snapshot              |
| `savedAt`    | Bookmark timestamp                   |
| `createdAt`  | Initial record creation timestamp    |

**reading_history**

| Field        | Purpose                              |
| ------------ | ------------------------------------ |
| `userId`     | Guest session identifier             |
| `articleUrl` | Unique article reference per session |
| `article`    | Stored article snapshot              |
| `openedAt`   | Most recent history timestamp        |
| `readCount`  | Number of recorded visits            |
| `createdAt`  | Initial record creation timestamp    |

The backend creates compound indexes using `userId` and `articleUrl` to avoid duplicate records for the same guest session.

### Guest Session Management

Briefly generates a guest session identifier and stores it in an HTTP-only cookie with a 90-day lifetime.

MongoDB queries use this identifier to separate guest data.

This is a lightweight guest-session mechanism, not a full authentication system. Data is not synchronized across devices or browsers.

### Fallback Storage

When MongoDB is not configured, the application uses browser localStorage for bookmarks and history.

---

## Quality Checks

Run ESLint:

```bash
npm run lint
```

Run the production build:

```bash
npm run build
```

Start the production server after a successful build:

```bash
npm run start
```

### Manual Verification Checklist

- [ ] News feed displays articles.
- [ ] Category tabs load the corresponding news.
- [ ] Search returns matching articles.
- [ ] Infinite scrolling loads additional articles.
- [ ] Article cards open the reading modal.
- [ ] Original publisher links work.
- [ ] Bookmarks can be saved and removed.
- [ ] Reading history records articles.
- [ ] Three summary points are returned.
- [ ] Conversational news discovery returns results.
- [ ] Ask This Article returns text-based answers.
- [ ] Browser-storage fallback works.
- [ ] MongoDB persistence works when configured.
- [ ] Responsive layouts work on mobile and desktop.
- [ ] ESLint and production build pass.

---

## Limitations and Future Improvements

The current implementation provides the core news aggregation and reading workflows. The following capabilities are potential future improvements:

1. Integrate a real LLM provider for abstractive summarization and conversational article Q&A.
2. Introduce authenticated user accounts and cross-device synchronization.
3. Add additional news providers with provider failover.
4. Improve search relevance and semantic retrieval.
5. Add automated unit, integration and end-to-end tests.
6. Introduce richer personalization and reading preferences.
7. Add production monitoring, structured logging and API rate limiting.

### Content Availability

Article content depends on the news provider's response and subscription plan. The reading experience therefore displays available previews and provides a link to the original publisher for complete coverage.

Briefly does not claim that a provider preview represents the complete article.

---

## Security Considerations

- Keep API credentials in server-side environment variables.
- Exclude `.env.local` from version control.
- Validate API request inputs using Zod.
- Use HTTP-only guest-session cookies.
- Scope database operations to the guest session identifier.
- Configure MongoDB Atlas IP access appropriately.
- Do not expose the MongoDB connection string to the browser.

---

## Project Information

**Project:** Briefly — Intelligent News Aggregator
**Category:** Full-stack Web Application
**Frontend:** Next.js, React, TypeScript
**Backend:** Next.js Route Handlers
**Database:** MongoDB Atlas
**External API:** GNews

**GitHub Repository:**
[https://github.com/sharu1234-coder/briefly-news-aggregator](https://github.com/sharu1234-coder/briefly-news-aggregator)

---

\<p align="center">   \<strong>BRIEFLY.\</strong>   \<br />   Stay informed. Stay intentional.   \<br />\<br />   Built with Next.js, TypeScript, MongoDB and GNews. \</p>
