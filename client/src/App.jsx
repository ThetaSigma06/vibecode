import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  History,
  Home,
  FileText,
  Moon,
  Sun,
  Search,
  Sparkles,
  Trash2,
  Newspaper,
  Database,
  MoreHorizontal,
  Loader2,
} from 'lucide-react';
import {
  addToHistory,
  clearHistory,
  fetchArticles,
  fetchDailyBriefing,
  fetchHealth,
  fetchUserState,
  toggleBookmark,
} from './api.js';
import HeroCard from './components/HeroCard.jsx';
import ArticleCard from './components/ArticleCard.jsx';
import ReadingModal from './components/ReadingModal.jsx';
import BriefingPanel from './components/BriefingPanel.jsx';

const CATEGORIES = [
  'All',
  'Tech',
  'Finance',
  'Global',
  'Sports',
  'Politics',
  'Business',
  'Lifestyle',
  'Travel',
  'Entertainment',
  'Science',
  'Health',
];

const FEED_TABS = [
  { id: 'for-you', label: 'Stories for You' },
  { id: 'trending', label: 'Trending' },
  { id: 'topics', label: 'Your Topics' },
];

export default function App() {
  const [navView, setNavView] = useState('dashboard'); // dashboard | articles | bookmarks | history
  const [activeCategory, setActiveCategory] = useState('All');
  const [feedTab, setFeedTab] = useState('for-you');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [darkMode, setDarkMode] = useState(false);

  const [articles, setArticles] = useState([]);
  const [latestNews, setLatestNews] = useState([]);
  const [trendingHashtags, setTrendingHashtags] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState('');

  const [bookmarks, setBookmarks] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedArticle, setSelectedArticle] = useState(null);

  const [briefing, setBriefing] = useState(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [health, setHealth] = useState(null);

  const sentinelRef = useRef(null);
  const articlesRef = useRef([]);
  const loadingLockRef = useRef(false);
  const hasMoreRef = useRef(true);
  const queryRef = useRef({ activeCategory, debouncedSearch, feedTab, isCollectionView: false });

  useEffect(() => {
    articlesRef.current = articles;
  }, [articles]);

  useEffect(() => {
    hasMoreRef.current = hasMore;
  }, [hasMore]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadUserState = useCallback(async () => {
    try {
      const data = await fetchUserState();
      setBookmarks(data.bookmarks || []);
      setHistory(data.history || []);
    } catch (err) {
      console.error('Failed to load user state:', err);
    }
  }, []);

  useEffect(() => {
    loadUserState();
    fetchHealth().then(setHealth).catch(() => {});
  }, [loadUserState]);

  const isCollectionView = navView === 'bookmarks' || navView === 'history';

  useEffect(() => {
    queryRef.current = { activeCategory, debouncedSearch, feedTab, isCollectionView };
  }, [activeCategory, debouncedSearch, feedTab, isCollectionView]);

  const loadNextPage = useCallback(async () => {
    const q = queryRef.current;
    if (loadingLockRef.current || !hasMoreRef.current || q.isCollectionView) return;

    loadingLockRef.current = true;
    setLoadingMore(true);
    try {
      const currentOffset = articlesRef.current.length;
      const nextPage = Math.floor(currentOffset / 6) + 1;
      const res = await fetchArticles({
        category: q.activeCategory,
        page: nextPage,
        offset: currentOffset,
        limit: 6,
        search: q.debouncedSearch,
        tab: q.feedTab,
      });

      // Ignore stale response if user switched tabs/categories mid-flight
      if (
        queryRef.current.activeCategory !== q.activeCategory ||
        queryRef.current.debouncedSearch !== q.debouncedSearch ||
        queryRef.current.feedTab !== q.feedTab
      ) {
        return;
      }

      const incoming = res.articles || [];
      setArticles((prev) => {
        const existingIds = new Set(prev.map((a) => a.id));
        const unique = incoming.filter((a) => !existingIds.has(a.id));
        return [...prev, ...unique];
      });
      setPage(nextPage);
      const more = Boolean(res.pagination?.hasMore) && incoming.length > 0;
      hasMoreRef.current = more;
      setHasMore(more);
    } catch (err) {
      setFeedError(err.message || 'Failed to load more articles.');
    } finally {
      loadingLockRef.current = false;
      setLoadingMore(false);
    }
  }, []);

  // Fetch initial batch when category, feedTab, or search changes
  useEffect(() => {
    if (isCollectionView) return;

    let cancelled = false;
    loadingLockRef.current = true;

    async function loadInitialFeed() {
      setLoadingFeed(true);
      setFeedError('');
      try {
        const res = await fetchArticles({
          category: activeCategory,
          page: 1,
          offset: 0,
          limit: 10,
          search: debouncedSearch,
          tab: feedTab,
        });
        if (cancelled) return;
        const initial = res.articles || [];
        articlesRef.current = initial;
        setArticles(initial);
        setLatestNews(res.sidebar?.latestNews || []);
        setTrendingHashtags(res.sidebar?.trendingHashtags || []);
        setPage(1);
        const more = Boolean(res.pagination?.hasMore);
        hasMoreRef.current = more;
        setHasMore(more);
      } catch (err) {
        if (!cancelled) setFeedError(err.message || 'Failed to load news feed.');
      } finally {
        loadingLockRef.current = false;
        if (!cancelled) setLoadingFeed(false);
      }
    }

    loadInitialFeed();
    return () => {
      cancelled = true;
      loadingLockRef.current = false;
    };
  }, [activeCategory, debouncedSearch, feedTab, isCollectionView]);

  // Continuous Infinite Scroll: IntersectionObserver + window scroll + viewport-fill check
  useEffect(() => {
    if (isCollectionView) return;

    function maybeLoadMore() {
      const node = sentinelRef.current;
      if (!node || loadingLockRef.current || !hasMoreRef.current) return;
      const rect = node.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 480) {
        loadNextPage();
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadNextPage();
        }
      },
      { rootMargin: '480px 0px' }
    );
    if (sentinelRef.current) observer.observe(sentinelRef.current);

    window.addEventListener('scroll', maybeLoadMore, { passive: true });
    window.addEventListener('resize', maybeLoadMore, { passive: true });

    const rafId = requestAnimationFrame(maybeLoadMore);

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', maybeLoadMore);
      window.removeEventListener('resize', maybeLoadMore);
      cancelAnimationFrame(rafId);
    };
  }, [loadNextPage, isCollectionView, articles.length, loadingFeed]);

  const bookmarkedIds = useMemo(() => new Set(bookmarks.map((b) => b.id)), [bookmarks]);
  const historyIds = useMemo(() => new Set(history.map((h) => h.id)), [history]);

  async function handleToggleBookmark(article, nextBookmarked) {
    try {
      await toggleBookmark(article, nextBookmarked);
      await loadUserState();
    } catch (err) {
      console.error('Bookmark error:', err);
    }
  }

  async function handleAddToHistory(article, nextInHistory = true) {
    try {
      await addToHistory(article, nextInHistory);
      await loadUserState();
    } catch (err) {
      console.error('History error:', err);
    }
  }

  async function handleGenerateBriefing() {
    setBriefingLoading(true);
    try {
      const sourceArticles = navView === 'bookmarks' ? bookmarks : navView === 'history' ? history : articles;
      const data = await fetchDailyBriefing(sourceArticles, activeCategory);
      setBriefing(data);
    } catch (err) {
      console.error('Briefing error:', err);
    } finally {
      setBriefingLoading(false);
    }
  }

  async function handleClearHistory() {
    await clearHistory();
    await loadUserState();
  }

  function selectCategory(cat) {
    setActiveCategory(cat);
    if (isCollectionView) setNavView('dashboard');
    setBriefing(null);
  }

  const displayedArticles = useMemo(() => {
    const list = navView === 'bookmarks' ? bookmarks : navView === 'history' ? history : articles;
    if (!isCollectionView || !debouncedSearch.trim()) return list;
    const q = debouncedSearch.trim().toLowerCase();
    return list.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.description?.toLowerCase().includes(q) ||
        a.sourceName?.toLowerCase().includes(q)
    );
  }, [articles, bookmarks, history, navView, isCollectionView, debouncedSearch]);

  const showHero = navView === 'dashboard' && !debouncedSearch.trim() && displayedArticles.length > 0;
  const heroArticle = showHero ? displayedArticles[0] : null;
  const gridArticles = showHero ? displayedArticles.slice(1) : displayedArticles;

  return (
    <div className="dashboard-layout">
      {/* Left Sidebar */}
      <aside className="left-sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Newspaper size={18} />
          </div>
          <span className="brand-name">PulseFeed</span>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <button
            type="button"
            className={`side-nav-item ${navView === 'dashboard' ? 'active' : ''}`}
            onClick={() => setNavView('dashboard')}
          >
            <Home size={16} />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            className={`side-nav-item ${navView === 'articles' ? 'active' : ''}`}
            onClick={() => setNavView('articles')}
          >
            <FileText size={16} />
            <span>Articles</span>
          </button>

          <button
            type="button"
            className={`side-nav-item ${navView === 'bookmarks' ? 'active' : ''}`}
            onClick={() => setNavView('bookmarks')}
          >
            <Bookmark size={16} />
            <span>Bookmarks</span>
            <span className="side-badge">{bookmarks.length}</span>
          </button>

          <button
            type="button"
            className={`side-nav-item ${navView === 'history' ? 'active' : ''}`}
            onClick={() => setNavView('history')}
          >
            <History size={16} />
            <span>History</span>
            <span className="side-badge">{history.length}</span>
          </button>

          <button
            type="button"
            className="side-nav-item accent-item"
            onClick={handleGenerateBriefing}
          >
            <Sparkles size={16} />
            <span>AI Briefing</span>
          </button>
        </nav>

        <div className="sidebar-divider" />

        <div className="sidebar-categories" aria-label="Topics">
          <span className="sidebar-section-label">Topics</span>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`side-cat-item ${!isCollectionView && activeCategory === cat ? 'active' : ''}`}
              onClick={() => selectCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="side-nav-item"
            onClick={() => setDarkMode((d) => !d)}
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
          </button>

          {health && (
            <div className="side-storage-status" title="Persistence backend">
              <Database size={14} />
              <span>{health.storage === 'mongodb' ? 'MongoDB Connected' : 'Local JSON Store'}</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area (Center + Right Sidebar) */}
      <div className="main-wrapper">
        {/* Sticky Top Bar */}
        <header className="sticky-topbar">
          <div className="topbar-row">
            <div className="underline-tabs">
              {isCollectionView ? (
                <div className="collection-heading">
                  <span>{navView === 'bookmarks' ? 'Saved Bookmarks' : 'Reading History'}</span>
                  {navView === 'history' && history.length > 0 && (
                    <button type="button" className="btn-clear-history" onClick={handleClearHistory}>
                      <Trash2 size={13} /> Clear
                    </button>
                  )}
                </div>
              ) : (
                FEED_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`underline-tab ${feedTab === t.id ? 'active' : ''}`}
                    onClick={() => setFeedTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))
              )}
            </div>

            <div className="topbar-actions">
              <div className="search-box">
                <Search size={15} />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search news..."
                  aria-label="Search news"
                />
              </div>
              <button
                type="button"
                className="mobile-theme-btn"
                onClick={() => setDarkMode((d) => !d)}
                aria-label="Toggle theme"
              >
                {darkMode ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </div>

          {/* Sticky Horizontal Category Tabs */}
          <div className="category-strip" role="tablist" aria-label="Category tabs">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={!isCollectionView && activeCategory === cat}
                className={`strip-pill ${!isCollectionView && activeCategory === cat ? 'active' : ''}`}
                onClick={() => selectCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </header>

        <div className="content-columns">
          {/* Center Feed Column */}
          <main className="center-feed">
            <BriefingPanel
              briefing={briefing}
              loading={briefingLoading}
              onClose={() => setBriefing(null)}
              onSelectArticleById={(id) => {
                const match = displayedArticles.find((a) => a.id === id);
                if (match) setSelectedArticle(match);
              }}
            />

            {feedError && <div className="error-banner">{feedError}</div>}

            {loadingFeed ? (
              <div className="cards-grid-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="skeleton-card" />
                ))}
              </div>
            ) : displayedArticles.length === 0 ? (
              <div className="empty-state">
                <Newspaper size={36} />
                <h3>No stories found</h3>
                <p>
                  {navView === 'bookmarks'
                    ? 'Bookmark any story from the feed or Reading Mode to save it here.'
                    : navView === 'history'
                    ? 'Open any article and click "Add to History" to track what you read.'
                    : 'Try another category or clear your search filter.'}
                </p>
              </div>
            ) : (
              <>
                {heroArticle && (
                  <HeroCard
                    article={heroArticle}
                    isBookmarked={bookmarkedIds.has(heroArticle.id)}
                    onOpenReadingMode={setSelectedArticle}
                    onToggleBookmark={handleToggleBookmark}
                  />
                )}

                <div className="cards-grid-3">
                  {gridArticles.map((article) => (
                    <ArticleCard
                      key={article.id}
                      article={article}
                      isBookmarked={bookmarkedIds.has(article.id)}
                      inHistory={historyIds.has(article.id)}
                      onOpenReadingMode={setSelectedArticle}
                      onToggleBookmark={handleToggleBookmark}
                    />
                  ))}
                  {loadingMore &&
                    Array.from({ length: 3 }).map((_, idx) => (
                      <div key={`more-skel-${idx}`} className="skeleton-card" />
                    ))}
                </div>
              </>
            )}

            {!isCollectionView && (
              <div ref={sentinelRef} className="scroll-sentinel">
                {loadingMore ? (
                  <span className="loading-more">
                    <Loader2 size={16} className="spin" /> Loading more stories…
                  </span>
                ) : hasMore ? (
                  <div className="sentinel-controls">
                    <span className="feed-count-hint">Showing {articles.length} stories • Scroll for more</span>
                    <button type="button" className="btn-load-more" onClick={loadNextPage}>
                      Load more stories
                    </button>
                  </div>
                ) : (
                  articles.length > 0 && <span className="end-of-feed">You’re all caught up on {activeCategory}.</span>
                )}
              </div>
            )}
          </main>

          {/* Right Sidebar: Latest News + Trending Hashtags */}
          <aside className="right-sidebar">
            <section className="right-widget">
              <h3 className="widget-title">Latest News</h3>
              <div className="latest-list">
                {latestNews.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="latest-item"
                    onClick={() => setSelectedArticle(item)}
                  >
                    <img src={item.imageUrl} alt={item.title} className="latest-thumb" />
                    <div className="latest-info">
                      <span className="latest-headline">{item.title}</span>
                      <span className="latest-cat">{item.category}</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <div className="right-divider" />

            <section className="right-widget">
              <h3 className="widget-title">Trending Hashtags</h3>
              <div className="hashtag-list">
                {trendingHashtags.map((ht) => (
                  <button
                    key={ht.tag}
                    type="button"
                    className="hashtag-item"
                    onClick={() => selectCategory(ht.category)}
                  >
                    <div className="hashtag-top">
                      <span>{ht.category} • Trending</span>
                      <MoreHorizontal size={14} />
                    </div>
                    <strong className="hashtag-name">{ht.tag}</strong>
                    <span className="hashtag-count">{ht.engagements} Engagement</span>
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>

      <ReadingModal
        article={selectedArticle}
        isBookmarked={selectedArticle ? bookmarkedIds.has(selectedArticle.id) : false}
        inHistory={selectedArticle ? historyIds.has(selectedArticle.id) : false}
        onClose={() => setSelectedArticle(null)}
        onToggleBookmark={handleToggleBookmark}
        onAddToHistory={handleAddToHistory}
      />
    </div>
  );
}
