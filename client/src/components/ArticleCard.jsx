import React, { useState } from 'react';
import { Bookmark, Sparkles, CheckCircle2, ChevronUp } from 'lucide-react';
import { summarizeArticle } from '../api.js';

function formatRelativeTime(isoString) {
  const date = new Date(isoString);
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.max(1, Math.floor(diffMs / 60000));
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function ArticleCard({
  article,
  isBookmarked,
  inHistory,
  onOpenReadingMode,
  onToggleBookmark,
}) {
  const [summaryBullets, setSummaryBullets] = useState(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [summaryError, setSummaryError] = useState('');

  async function handleSummarizeClick(e) {
    e.stopPropagation();

    if (summaryBullets) {
      setIsExpanded((prev) => !prev);
      return;
    }

    setIsSummarizing(true);
    setSummaryError('');
    try {
      const data = await summarizeArticle(article);
      setSummaryBullets(data.bullets || []);
      setIsExpanded(true);
    } catch (err) {
      setSummaryError(err.message || 'Could not summarize article.');
    } finally {
      setIsSummarizing(false);
    }
  }

  function handleBookmarkClick(e) {
    e.stopPropagation();
    onToggleBookmark(article, !isBookmarked);
  }

  return (
    <article
      className={`article-card ${isExpanded ? 'is-expanded' : ''}`}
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
      <div className="card-media">
        <img
          src={article.imageUrl}
          alt={article.title}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src =
              'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=900&q=80';
          }}
        />
        <span className="provider-float">{article.provider}</span>
        {inHistory && (
          <span className="read-badge" title="In Reading History">
            <CheckCircle2 size={12} /> Read
          </span>
        )}
      </div>

      <div className="card-body">
        <h2 className="card-title">{article.title}</h2>

        <div className="card-author-line">
          <span className="author-dot">{(article.author || article.sourceName || 'P').charAt(0)}</span>
          <span className="author-name">{article.author || article.sourceName}</span>
          <span className="dot-sep">•</span>
          <span className="cat-label">{article.category}</span>
          <span className="timestamp-inline">{formatRelativeTime(article.publishedAt)}</span>
        </div>

        {isExpanded && summaryBullets ? (
          <div className="summary-box" onClick={(e) => e.stopPropagation()}>
            <div className="summary-header">
              <span className="summary-label">
                <Sparkles size={13} /> 3-Point Summary
              </span>
            </div>
            <ul className="summary-list">
              {summaryBullets.map((bullet, idx) => (
                <li key={idx}>{bullet}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="card-excerpt">{article.description}</p>
        )}

        {summaryError && <p className="inline-error">{summaryError}</p>}

        <div className="card-footer">
          <span className="source-meta">{article.sourceName}</span>

          <div className="card-actions">
            <button
              type="button"
              className={`btn-summarize ${isExpanded ? 'active' : ''}`}
              onClick={handleSummarizeClick}
              disabled={isSummarizing}
              aria-expanded={isExpanded}
            >
              {isSummarizing ? (
                <>
                  <span className="spinner-dot" /> Summarizing…
                </>
              ) : isExpanded ? (
                <>
                  <ChevronUp size={13} /> Preview
                </>
              ) : (
                <>
                  <Sparkles size={13} /> Summarize
                </>
              )}
            </button>

            <button
              type="button"
              className={`btn-icon-sm ${isBookmarked ? 'bookmarked' : ''}`}
              onClick={handleBookmarkClick}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark article'}
              title={isBookmarked ? 'Bookmarked' : 'Bookmark'}
            >
              <Bookmark size={14} fill={isBookmarked ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
