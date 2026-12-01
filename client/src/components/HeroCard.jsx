import React, { useState } from 'react';
import { Bookmark, Sparkles, ChevronUp } from 'lucide-react';
import { summarizeArticle } from '../api.js';

export default function HeroCard({
  article,
  isBookmarked,
  onOpenReadingMode,
  onToggleBookmark,
}) {
  const [summaryBullets, setSummaryBullets] = useState(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  if (!article) return null;

  async function handleSummarize(e) {
    e.stopPropagation();
    if (summaryBullets) {
      setIsExpanded((prev) => !prev);
      return;
    }
    setIsSummarizing(true);
    try {
      const res = await summarizeArticle(article);
      setSummaryBullets(res.bullets || []);
      setIsExpanded(true);
    } finally {
      setIsSummarizing(false);
    }
  }

  return (
    <section
      className="hero-card"
      onClick={() => onOpenReadingMode(article)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenReadingMode(article);
        }
      }}
    >
      <img
        src={article.imageUrl}
        alt={article.title}
        className="hero-bg"
        onError={(e) => {
          e.currentTarget.src =
            'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80';
        }}
      />
      <div className="hero-scrim" />

      <div className="hero-top-actions">
        <span className="hero-category-pill">{article.category}</span>
        <div className="hero-action-btns">
          <button
            type="button"
            className={`hero-btn ${isExpanded ? 'active' : ''}`}
            onClick={handleSummarize}
            disabled={isSummarizing}
          >
            {isSummarizing ? 'Summarizing…' : isExpanded ? <><ChevronUp size={14} /> Preview</> : <><Sparkles size={14} /> Summarize</>}
          </button>
          <button
            type="button"
            className={`hero-icon-btn ${isBookmarked ? 'bookmarked' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleBookmark(article, !isBookmarked);
            }}
            aria-label="Bookmark featured article"
          >
            <Bookmark size={15} fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      <div className="hero-content">
        <h1 className="hero-title">{article.title}</h1>
        <div className="hero-author-row">
          <span className="author-avatar">{(article.author || article.sourceName || 'P').charAt(0)}</span>
          <span>{article.author || article.sourceName}</span>
          <span>•</span>
          <span>{article.sourceName}</span>
          <span>•</span>
          <span>{article.readTimeMinutes || 3} min read</span>
        </div>

        {isExpanded && summaryBullets ? (
          <ul className="hero-summary-list" onClick={(e) => e.stopPropagation()}>
            {summaryBullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        ) : (
          <p className="hero-excerpt">{article.description}</p>
        )}
      </div>
    </section>
  );
}
