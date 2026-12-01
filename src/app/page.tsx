"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Clock3,
  ExternalLink,
  Globe2,
  LoaderCircle,
  MessageSquareText,
  Newspaper,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import type { Article } from "@/types/article";

const CATEGORIES = ["For You", "Tech", "Finance", "Global", "Sports"] as const;
type Category = (typeof CATEGORIES)[number];
type Section = "discover" | "saved" | "history";
type AssistantMessage = {
  role: "assistant" | "user";
  text: string;
  articles?: Article[];
};

const BOOKMARK_KEY = "briefly.bookmarks.v1";
const HISTORY_KEY = "briefly.history.v1";

function readStoredArticles(key: string): Article[] {
  try {
    const value = window.localStorage.getItem(key);
    const parsed: unknown = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? (parsed as Article[]) : [];
  } catch {
    return [];
  }
}

function formatTime(value: string): string {
  if (!value) return "Recently published";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently published";

  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export default function Home() {
  const [section, setSection] = useState<Section>("discover");
  const [category, setCategory] = useState<Category>("For You");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [articles, setArticles] = useState<Article[]>([]);
  const [bookmarks, setBookmarks] = useState<Article[]>([]);
  const [history, setHistory] = useState<Article[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [summaries, setSummaries] = useState<Record<string, string[]>>({});
  const [summaryLoading, setSummaryLoading] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [notice, setNotice] = useState("");
  const [totalArticles, setTotalArticles] = useState(0);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantMode, setAssistantMode] = useState<"ask" | "discover">("discover");
  const [assistantInput, setAssistantInput] = useState("");
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>([
    {
      role: "assistant",
      text: "Hello! I'm your Briefly news companion. Discover stories using natural language, or ask questions about an article you're reading.",
    },
  ]);

  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setBookmarks(readStoredArticles(BOOKMARK_KEY));
    setHistory(readStoredArticles(HISTORY_KEY));
    setStorageReady(true);
  }, []);

  // Load server-persisted records when MongoDB has been configured.
  // Browser storage remains the fallback when MongoDB is not available.
  useEffect(() => {
    if (!storageReady) return;

    let active = true;

    async function loadRemoteRecords() {
      try {
        const [bookmarkResponse, historyResponse] = await Promise.all([
          fetch("/api/bookmarks", { cache: "no-store" }),
          fetch("/api/history", { cache: "no-store" }),
        ]);

        const [bookmarkData, historyData] = await Promise.all([
          bookmarkResponse.json(),
          historyResponse.json(),
        ]);

        if (!active) return;

        if (
          bookmarkResponse.ok &&
          bookmarkData.storage === "mongodb" &&
          Array.isArray(bookmarkData.items)
        ) {
          setBookmarks(bookmarkData.items as Article[]);
        }

        if (
          historyResponse.ok &&
          historyData.storage === "mongodb" &&
          Array.isArray(historyData.items)
        ) {
          setHistory(historyData.items as Article[]);
        }
      } catch (error) {
        console.warn("Remote storage sync unavailable; browser storage remains active.", error);
      }
    }

    void loadRemoteRecords();

    return () => {
      active = false;
    };
  }, [storageReady]);

  useEffect(() => {
    if (!storageReady) return;
    window.localStorage.setItem(BOOKMARK_KEY, JSON.stringify(bookmarks));
  }, [bookmarks, storageReady]);

  useEffect(() => {
    if (!storageReady) return;
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }, [history, storageReady]);

  const notify = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  };

  const loadNews = useCallback(
    async (requestedPage: number, replace: boolean, signal?: AbortSignal) => {
      if (replace) {
        setLoading(true);
        setError("");
        setArticles([]);
      } else {
        setLoadingMore(true);
      }

      try {
        const params = new URLSearchParams({
          category,
          page: String(requestedPage),
        });

        if (query) params.set("q", query);

        const response = await fetch(`/api/news?${params.toString()}`, {
          cache: "no-store",
          signal,
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to fetch news.");
        }

        const received = Array.isArray(data.articles) ? (data.articles as Article[]) : [];

        setArticles((current) => {
          if (replace) return received;

          const existing = new Set(current.map((article) => article.url));
          return [...current, ...received.filter((article) => !existing.has(article.url))];
        });

        const total = Number(data.totalArticles || 0);
        setTotalArticles(total);
        setPage(requestedPage);
        setHasMore(
          received.length > 0 &&
            (total > 0 ? requestedPage * 10 < total : received.length === 10)
        );
      } catch (caught) {
        if (signal?.aborted) return;

        const message =
          caught instanceof Error ? caught.message : "Something went wrong while loading news.";

        setError(message);
        if (replace) setArticles([]);
        setHasMore(false);
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [category, query]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadNews(1, true, controller.signal);
    return () => controller.abort();
  }, [loadNews]);

  useEffect(() => {
    const target = sentinelRef.current;

    if (!target || !hasMore || loading || loadingMore || section !== "discover") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadNews(page + 1, false);
        }
      },
      { rootMargin: "650px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, page, section, loadNews]);

  const visibleArticles = useMemo(() => {
    if (section === "saved") return bookmarks;
    if (section === "history") return history;
    return articles;
  }, [section, bookmarks, history, articles]);

  const heading =
    section === "saved"
      ? "Your saved stories"
      : section === "history"
        ? "Your reading history"
        : query
          ? `Results for â€œ${query}â€`
          : "Good stories. Zero noise.";

  const subheading =
    section === "saved"
      ? "The stories you want to come back to."
      : section === "history"
        ? "Pick up where you left off."
        : "A thoughtful view of what matters today.";

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSection("discover");
    setQuery(searchInput.trim());
  }

  function addToHistory(article: Article) {
    setHistory((current) => [
      article,
      ...current.filter((item) => item.url !== article.url),
    ]);

    void fetch("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ article }),
    }).then((response) => {
      if (!response.ok) {
        console.warn("History remains saved in browser storage; MongoDB sync failed.");
      }
    }).catch((error) => {
      console.warn("History sync failed:", error);
    });

    notify("Added to your reading history");
  }

  function toggleBookmark(article: Article) {
    const exists = bookmarks.some((item) => item.url === article.url);

    setBookmarks((current) =>
      exists
        ? current.filter((item) => item.url !== article.url)
        : [article, ...current]
    );

    void fetch("/api/bookmarks", {
      method: exists ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        exists ? { url: article.url } : { article }
      ),
    }).then((response) => {
      if (!response.ok) {
        console.warn("Bookmark remains saved in browser storage; MongoDB sync failed.");
      }
    }).catch((error) => {
      console.warn("Bookmark sync failed:", error);
    });

    notify(exists ? "Removed from saved stories" : "Story saved for later");
  }

  async function summarize(article: Article) {
    const id = article.url;

    if (summaries[id]) {
      setSummaries((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      return;
    }

    setSummaryLoading(id);

    try {
      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: article.title,
          articleText: article.content || article.description || article.title,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to summarize this article.");
      }

      if (!Array.isArray(data.summary) || data.summary.length !== 3) {
        throw new Error("The summarization service did not return exactly three points.");
      }

      setSummaries((current) => ({ ...current, [id]: data.summary }));
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : "Summary generation failed.");
    } finally {
      setSummaryLoading(null);
    }
  }

  function openArticle(article: Article) {
    setSelectedArticle(article);
  }

  function chooseSection(next: Section) {
    setSection(next);
    if (next === "discover") setQuery("");
    setSearchInput("");
  }

  async function handleAssistantSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const question = assistantInput.trim();

    if (!question || assistantLoading) return;

    if (assistantMode === "ask" && !selectedArticle) {
      notify("Open an article first to use Ask This Article.");
      return;
    }

    setAssistantMessages((current) => [
      ...current,
      { role: "user", text: question },
    ]);

    setAssistantInput("");
    setAssistantLoading(true);

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: assistantMode,
          question,
          ...(assistantMode === "ask" && selectedArticle
            ? { article: selectedArticle }
            : {}),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Assistant request failed.");
      }

      setAssistantMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: data.answer || "No answer was returned.",
          articles:
            assistantMode === "discover" && Array.isArray(data.articles)
              ? data.articles
              : undefined,
        },
      ]);
    } catch (error) {
      setAssistantMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: error instanceof Error ? error.message : "Assistant request failed.",
        },
      ]);
    } finally {
      setAssistantLoading(false);
    }
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="Briefly home">
          <span className="brand-mark"><Newspaper size={21} strokeWidth={2.2} /></span>
          <span>briefly<span className="brand-period">.</span></span>
        </Link>

        <div className="sidebar-label">YOUR SPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          <button className={`side-nav-item ${section === "discover" ? "active" : ""}`} onClick={() => chooseSection("discover")}>
            <Globe2 size={18} />
            <span>Discover</span>
          </button>
          <button className={`side-nav-item ${section === "saved" ? "active" : ""}`} onClick={() => chooseSection("saved")}>
            <Bookmark size={18} />
            <span>Saved stories</span>
            <span className="nav-count">{bookmarks.length}</span>
          </button>
          <button className={`side-nav-item ${section === "history" ? "active" : ""}`} onClick={() => chooseSection("history")}>
            <Clock3 size={18} />
            <span>Reading history</span>
            <span className="nav-count">{history.length}</span>
          </button>
          <button
            className={`side-nav-item ${assistantOpen ? "active" : ""}`}
            onClick={() => {
              setAssistantMode("discover");
              setAssistantOpen(true);
            }}
          >
            <MessageSquareText size={18} />
            <span>AI assistant</span>
            <span className="assistant-nav-indicator">AI</span>
          </button>        </nav>

        <div className="sidebar-rule" />
        <div className="sidebar-label">YOUR BRIEFING</div>
        <div className="sidebar-note">
          <div className="sidebar-note-icon"><Sparkles size={17} /></div>
          <p>Less noise. More perspective.</p>
          <span>Your daily reading space, thoughtfully organized.</span>
        </div>

        <div className="sidebar-bottom">
          <span className="sidebar-bottom-dot" />
          <span>Personal reading space</span>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-caption">
            <span className="topbar-overline">THE DAILY BRIEF</span>
            <span className="topbar-live"><span /> Curated for curious minds</span>
          </div>

          <form className="search-form" onSubmit={submitSearch}>
            <Search size={17} />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search stories, topics, sources..."
              aria-label="Search news"
              maxLength={200}
            />
            {searchInput && (
              <button type="button" className="search-clear" onClick={() => setSearchInput("")} aria-label="Clear search">
                <X size={15} />
              </button>
            )}
            <button className="search-submit" type="submit">Search</button>
          </form>
        </header>

        <div className="content-wrap">
          <section className="page-intro">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> A CLEARER VIEW OF THE WORLD</div>
              <h1>{heading}</h1>
              <p>{subheading}</p>
            </div>
            {section === "discover" && (
              <button className="refresh-button" onClick={() => void loadNews(1, true)} disabled={loading} title="Refresh stories">
                <RefreshCw size={16} className={loading ? "spin" : ""} />
                <span>Refresh</span>
              </button>
            )}
          </section>

          {section === "discover" && (
            <div className="category-row">
              <div className="category-tabs" role="tablist" aria-label="News categories">
                {CATEGORIES.map((item) => (
                  <button
                    key={item}
                    role="tab"
                    aria-selected={category === item}
                    className={`category-tab ${category === item ? "selected" : ""}`}
                    onClick={() => {
                      setCategory(item);
                      setSection("discover");
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <span className="result-count">
                {totalArticles > 0 ? `${totalArticles.toLocaleString()} stories` : "Latest stories"}
              </span>
            </div>
          )}

          {error && (
            <div className="error-panel">
              <div className="error-icon">!</div>
              <div>
                <strong>We couldn&apos;t load the news feed.</strong>
                <p>{error}</p>
              </div>
              <button onClick={() => void loadNews(1, true)}>Try again</button>
            </div>
          )}

          {loading && section === "discover" && (
            <div className="article-grid">
              {Array.from({ length: 6 }).map((_, index) => (
                <div className="skeleton-card" key={index}>
                  <div className="skeleton-image shimmer" />
                  <div className="skeleton-line short shimmer" />
                  <div className="skeleton-line shimmer" />
                  <div className="skeleton-line medium shimmer" />
                </div>
              ))}
            </div>
          )}

          {!loading && visibleArticles.length > 0 && (
            <div className="article-grid">
              {visibleArticles.map((article, index) => {
                const isBookmarked = bookmarks.some((item) => item.url === article.url);
                const summary = summaries[article.url];

                return (
                  <article className={`article-card ${index === 0 && section === "discover" ? "featured-card" : ""}`} key={article.url}>
                    <button className="article-image-button" onClick={() => openArticle(article)} aria-label={`Read ${article.title}`}>
                      {article.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="article-image" src={article.image} alt="" loading={index < 3 ? "eager" : "lazy"} />
                      ) : (
                        <span className="article-image-fallback"><Newspaper size={34} /></span>
                      )}
                      <span className="image-source-tag">{article.sourceName}</span>
                      <span className="image-open"><ArrowUpRight size={17} /></span>
                    </button>

                    <div className="article-card-body">
                      <div className="article-meta">
                        <span className="article-category">{category}</span>
                        <span className="meta-dot">Â·</span>
                        <span>{formatTime(article.publishedAt)}</span>
                      </div>

                      <button className="article-title-button" onClick={() => openArticle(article)}>
                        {article.title}
                      </button>

                      <p className="article-description">
                        {article.description || "Open this story to view the available article details."}
                      </p>

                      {summary && (
                        <div className="summary-panel">
                          <div className="summary-heading"><Sparkles size={15} /> THREE-POINT SUMMARY</div>
                          <ul>
                            {summary.map((point, pointIndex) => <li key={pointIndex}>{point}</li>)}
                          </ul>
                        </div>
                      )}

                      <div className="article-card-footer">
                        <button
                          className={`card-action summarize-action ${summary ? "active" : ""}`}
                          onClick={() => void summarize(article)}
                          disabled={summaryLoading === article.url}
                        >
                          {summaryLoading === article.url ? <LoaderCircle size={15} className="spin" /> : <Sparkles size={15} />}
                          {summary ? "Hide summary" : "Summarize"}
                        </button>
                        <div className="card-secondary-actions">
                          <button
                            className={`icon-action ${isBookmarked ? "bookmarked" : ""}`}
                            onClick={() => toggleBookmark(article)}
                            aria-label={isBookmarked ? "Remove bookmark" : "Bookmark article"}
                            title={isBookmarked ? "Remove bookmark" : "Save story"}
                          >
                            {isBookmarked ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                          </button>
                          <button className="read-link" onClick={() => openArticle(article)}>
                            Read story <ArrowUpRight size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {!loading && !error && visibleArticles.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon">{section === "saved" ? <Bookmark size={25} /> : <Newspaper size={25} />}</div>
              <h2>
                {section === "saved"
                  ? "No saved stories yet"
                  : section === "history"
                    ? "Your reading history is empty"
                    : "No stories found"}
              </h2>
              <p>
                {section === "saved"
                  ? "Bookmark an article and it will appear here."
                  : section === "history"
                    ? "Open an article and add it to your history."
                    : "Try another category or a different search."}
              </p>
              {section !== "discover" && <button className="primary-button" onClick={() => chooseSection("discover")}>Explore the news</button>}
            </div>
          )}

          {section === "discover" && (
            <div className="load-more-area" ref={sentinelRef}>
              {loadingMore && <><LoaderCircle size={18} className="spin" /> Loading more stories...</>}
              {!loading && !loadingMore && !hasMore && articles.length > 0 && <span>You&apos;ve reached the end of this feed.</span>}
            </div>
          )}

          <footer className="page-footer">
            <span>BRIEFLY<span className="brand-period">.</span></span>
            <span>Stay informed. Stay intentional.</span>
            <span>News provided by GNews</span>
          </footer>
        </div>
      </main>

      {assistantOpen && (
        <aside
          className="assistant-shell"
          aria-label="Briefly news assistant"
          style={{
            position: "fixed",
            right: 20,
            bottom: 20,
            zIndex: 2147483000,
            width: "min(440px, calc(100vw - 32px))",
            height: "min(700px, calc(100vh - 40px))",
            display: "block",
            overflow: "hidden",
            background: "#ffffff",
            color: "#203128",
            border: "1px solid #dce7de",
            borderRadius: 16,
            boxShadow: "0 24px 90px rgba(15,35,24,.28)"
          }}
        >
          <style>{`
            /* BRIEFLY_DRAWER_INLINE_REPAIR */
            .assistant-panel {
              display:flex !important;
              flex-direction:column !important;
              height:100% !important;
              background:#fff !important;
              font-family:Arial,Helvetica,sans-serif !important;
            }
            .assistant-header {
              display:flex !important;
              flex-shrink:0 !important;
              align-items:center !important;
              justify-content:space-between !important;
              min-height:70px !important;
              padding:14px 17px !important;
              border-bottom:1px solid #edf1ed !important;
              background:#fff !important;
            }
            .assistant-title-group {
              display:flex !important;
              align-items:center !important;
              gap:11px !important;
            }
            .assistant-brand-icon {
              display:grid !important;
              width:39px !important;
              height:39px !important;
              place-items:center !important;
              border-radius:12px !important;
              background:#e9f2ed !important;
              color:#1b6a50 !important;
            }
            .assistant-title-group strong {
              display:block !important;
              color:#20372a !important;
              font-size:14px !important;
            }
            .assistant-title-group span {
              display:block !important;
              margin-top:4px !important;
              color:#89968d !important;
              font-size:10px !important;
            }
            .assistant-close {
              display:grid !important;
              width:34px !important;
              height:34px !important;
              place-items:center !important;
              border:0 !important;
              border-radius:8px !important;
              background:#f1f4f1 !important;
              color:#526258 !important;
            }
            .assistant-mode-tabs {
              display:flex !important;
              flex-shrink:0 !important;
              gap:8px !important;
              padding:12px 15px !important;
              border-bottom:1px solid #edf1ed !important;
              background:#fff !important;
            }
            .assistant-mode-tabs button {
              display:inline-flex !important;
              align-items:center !important;
              justify-content:center !important;
              gap:7px !important;
              min-height:36px !important;
              padding:0 11px !important;
              border:1px solid #e3eae4 !important;
              border-radius:8px !important;
              background:#fff !important;
              color:#65756a !important;
              font-size:11px !important;
              font-weight:700 !important;
            }
            .assistant-mode-tabs button.selected {
              border-color:#cfe2d3 !important;
              background:#edf5ef !important;
              color:#256346 !important;
            }
            .assistant-context {
              display:grid !important;
              flex-shrink:0 !important;
              gap:5px !important;
              margin:11px 14px 0 !important;
              padding:11px !important;
              border:1px solid #e5ece5 !important;
              border-radius:9px !important;
              background:#f7faf7 !important;
            }
            .assistant-context span {
              color:#88968d !important;
              font-size:9px !important;
              font-weight:800 !important;
              letter-spacing:1px !important;
            }
            .assistant-context strong {
              color:#43564a !important;
              font-family:Georgia,serif !important;
              font-size:12px !important;
              line-height:1.5 !important;
            }
            .assistant-messages {
              display:flex !important;
              min-height:0 !important;
              flex:1 1 auto !important;
              flex-direction:column !important;
              gap:12px !important;
              overflow-y:auto !important;
              padding:15px !important;
              background:#f8faf8 !important;
            }
            .assistant-message {
              display:block !important;
              width:fit-content !important;
              max-width:94% !important;
              padding:12px !important;
              border:1px solid #e6ece6 !important;
              border-radius:11px !important;
              background:#fff !important;
            }
            .assistant-message.user {
              align-self:flex-end !important;
              border-color:#d7e7da !important;
              background:#edf5ef !important;
            }
            .assistant-message-label {
              margin-bottom:7px !important;
              color:#849288 !important;
              font-size:9px !important;
              font-weight:800 !important;
              letter-spacing:1px !important;
            }
            .assistant-message p {
              margin:0 !important;
              color:#4d5e53 !important;
              font-size:12px !important;
              line-height:1.7 !important;
              white-space:pre-line !important;
              overflow-wrap:anywhere !important;
            }
            .assistant-results {
              display:grid !important;
              gap:8px !important;
              margin-top:12px !important;
            }
            .assistant-result {
              display:grid !important;
              width:100% !important;
              gap:6px !important;
              margin-top:8px !important;
              padding:11px !important;
              border:1px solid #e3eae4 !important;
              border-radius:8px !important;
              background:#fff !important;
              text-align:left !important;
            }
            .assistant-result > span:first-child {
              color:#61836d !important;
              font-size:9px !important;
            }
            .assistant-result strong {
              color:#34453a !important;
              font-family:Georgia,serif !important;
              font-size:13px !important;
              line-height:1.45 !important;
            }
            .assistant-result-open {
              display:flex !important;
              align-items:center !important;
              gap:5px !important;
              color:#47745a !important;
              font-size:10px !important;
            }
            .assistant-typing {
              display:flex !important;
              align-items:center !important;
              gap:8px !important;
              color:#75867a !important;
              font-size:11px !important;
            }
            .assistant-composer-area {
              display:block !important;
              flex-shrink:0 !important;
              padding:13px 14px !important;
              border-top:1px solid #e8ede8 !important;
              background:#fff !important;
            }
            .assistant-suggestion {
              margin-bottom:8px !important;
              color:#89978e !important;
              font-size:10px !important;
            }
            .assistant-composer {
              display:flex !important;
              align-items:center !important;
              gap:8px !important;
              min-height:46px !important;
              padding:5px 6px 5px 12px !important;
              border:1px solid #dfe7df !important;
              border-radius:9px !important;
              background:#fafcfa !important;
            }
            .assistant-composer input {
              flex:1 !important;
              min-width:0 !important;
              border:0 !important;
              outline:0 !important;
              background:transparent !important;
              color:#34443a !important;
              font-size:12px !important;
            }
            .assistant-composer button {
              display:grid !important;
              width:35px !important;
              height:35px !important;
              flex-shrink:0 !important;
              place-items:center !important;
              border:0 !important;
              border-radius:8px !important;
              background:#1b6a50 !important;
              color:white !important;
            }
            .assistant-disclaimer {
              margin:8px 0 0 !important;
              color:#98a39a !important;
              font-size:9px !important;
              line-height:1.5 !important;
            }
            @media(max-width:650px) {
              .assistant-shell {
                top:8px !important;
                right:8px !important;
                bottom:8px !important;
                left:8px !important;
                width:auto !important;
                height:auto !important;
              }
            }
          `}</style>
          <section className="assistant-panel">
            <header className="assistant-header">
              <div className="assistant-title-group">
                <div className="assistant-brand-icon"><Sparkles size={18} /></div>
                <div>
                  <strong>Briefly assistant</strong>
                  <span>Your news companion</span>
                </div>
              </div>

              <button
                className="assistant-close"
                onClick={() => setAssistantOpen(false)}
                aria-label="Close assistant"
              >
                <X size={19} />
              </button>
            </header>

            <div className="assistant-mode-tabs">
              <button
                className={assistantMode === "discover" ? "selected" : ""}
                onClick={() => setAssistantMode("discover")}
              >
                <Search size={14} /> Discover news
              </button>

              <button
                className={assistantMode === "ask" ? "selected" : ""}
                disabled={!selectedArticle}
                onClick={() => setAssistantMode("ask")}
              >
                <MessageSquareText size={14} /> Ask this article
              </button>
            </div>

            {assistantMode === "ask" && selectedArticle && (
              <div className="assistant-context">
                <span>READING CONTEXT</span>
                <strong>{selectedArticle.title}</strong>
              </div>
            )}

            <div className="assistant-messages" aria-live="polite">
              {assistantMessages.map((message, index) => (
                <div
                  className={`assistant-message ${message.role}`}
                  key={`${message.role}-${index}`}
                >
                  <div className="assistant-message-label">
                    {message.role === "assistant" ? "BRIEFLY" : "YOU"}
                  </div>

                  <p>{message.text}</p>

                  {message.articles && message.articles.length > 0 && (
                    <div className="assistant-results">
                      {message.articles.map((article) => (
                        <button
                          className="assistant-result"
                          key={article.url}
                          onClick={() => {
                            setSelectedArticle(article);
                            setAssistantOpen(false);
                          }}
                        >
                          <span>{article.sourceName}</span>
                          <strong>{article.title}</strong>
                          <span className="assistant-result-open">
                            Open story <ArrowUpRight size={13} />
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {assistantLoading && (
                <div className="assistant-typing">
                  <LoaderCircle size={15} className="spin" />
                  {assistantMode === "discover" ? "Searching news..." : "Reviewing article..."}
                </div>
              )}
            </div>

            <div className="assistant-composer-area">
              <div className="assistant-suggestion">
                {assistantMode === "discover"
                  ? "Try: Show me AI startup news in India"
                  : "Try: What is the main point of this article?"}
              </div>

              <form className="assistant-composer" onSubmit={handleAssistantSubmit}>
                <input
                  value={assistantInput}
                  onChange={(event) => setAssistantInput(event.target.value)}
                  placeholder={
                    assistantMode === "discover"
                      ? "Describe the news you're looking for..."
                      : "Ask a question about this article..."
                  }
                  aria-label="Ask Briefly assistant"
                  maxLength={500}
                  disabled={assistantLoading}
                />

                <button
                  type="submit"
                  disabled={assistantLoading || assistantInput.trim().length < 2}
                  aria-label="Send message"
                >
                  <ArrowUpRight size={18} />
                </button>
              </form>

              <p className="assistant-disclaimer">
                {assistantMode === "discover"
                  ? "News discovery uses GNews search."
                  : "Answers are grounded in the available article text."}
                {" "}Assistant responses are simulated.
              </p>
            </div>
          </section>
        </aside>
      )}
      {selectedArticle && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedArticle(null);
        }}>
          <section className="reader-modal" role="dialog" aria-modal="true" aria-labelledby="reader-title">
            <div className="reader-toolbar">
              <span className="reader-brand"><Newspaper size={17} /> BRIEFLY READER</span>
              <button className="modal-close" onClick={() => setSelectedArticle(null)} aria-label="Close reader"><X size={20} /></button>
            </div>

            {selectedArticle.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="reader-image" src={selectedArticle.image} alt="" />
            )}

            <div className="reader-content">
              <div className="reader-meta">
                <span>{selectedArticle.sourceName}</span>
                <span>Â·</span>
                <span>{formatTime(selectedArticle.publishedAt)}</span>
              </div>
              <h2 id="reader-title">{selectedArticle.title}</h2>
              {selectedArticle.description && <p className="reader-lead">{selectedArticle.description}</p>}

              <div className="reader-divider" />

              {summaries[selectedArticle.url] ? (
                <div className="reader-summary">
                  <div className="summary-heading"><Sparkles size={16} /> THREE-POINT SUMMARY</div>
                  <ul>
                    {summaries[selectedArticle.url].map((point, index) => <li key={index}>{point}</li>)}
                  </ul>
                </div>
              ) : (
                <div className="reader-copy">
                  {selectedArticle.content || selectedArticle.description || "The publisher has not supplied article text."}
                </div>
              )}

              <div className="preview-note">
                Article text availability depends on the news provider and publisher. For the complete story, visit the original publisher.
              </div>

              <div className="reader-actions">
                <button className="primary-button" onClick={() => addToHistory(selectedArticle)}>
                  <Clock3 size={16} /> Add to history
                </button>
                <button className="secondary-button" onClick={() => toggleBookmark(selectedArticle)}>
                  {bookmarks.some((item) => item.url === selectedArticle.url) ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                  {bookmarks.some((item) => item.url === selectedArticle.url) ? "Saved" : "Bookmark"}
                </button>
                <button
                  className="secondary-button"
                  onClick={() => {
                    setAssistantMode("ask");
                    setAssistantOpen(true);
                  }}
                >
                  <MessageSquareText size={16} /> Ask this article
                </button>                <a className="secondary-button original-link" href={selectedArticle.url} target="_blank" rel="noopener noreferrer">
                  Read original <ExternalLink size={15} />
                </a>
              </div>
            </div>
          </section>
        </div>
      )}

      {notice && <div className="toast-message">{notice}</div>}
    </div>
  );
}



