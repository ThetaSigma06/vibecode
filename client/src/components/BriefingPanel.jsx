import React from 'react';
import { Sparkles, X, TrendingUp } from 'lucide-react';

export default function BriefingPanel({ briefing, loading, onClose, onSelectArticleById }) {
  if (!briefing && !loading) return null;

  return (
    <section className="briefing-panel" aria-label="AI Daily Briefing">
      <div className="briefing-header">
        <div className="briefing-title-row">
          <Sparkles size={18} className="briefing-icon" />
          <h3>{loading ? 'Synthesizing your AI Briefing…' : briefing.headline}</h3>
        </div>
        <button type="button" className="btn-icon" onClick={onClose} aria-label="Dismiss briefing">
          <X size={16} />
        </button>
      </div>

      {!loading && briefing && (
        <div className="briefing-content">
          <p className="briefing-overview">{briefing.overview}</p>

          <div className="briefing-grid">
            <div className="briefing-themes">
              <span className="briefing-sublabel">
                <TrendingUp size={13} /> Trending Themes
              </span>
              <div className="theme-pills">
                {briefing.themes?.map((theme) => (
                  <span key={theme} className="theme-pill">
                    {theme}
                  </span>
                ))}
              </div>
            </div>

            <div className="briefing-sentiment">
              <span className="briefing-sublabel">Feed Tone</span>
              <div className="sentiment-counts">
                <span>Constructive: {briefing.sentimentBreakdown?.Constructive || 0}</span>
                <span>Analytical: {briefing.sentimentBreakdown?.Analytical || 0}</span>
                <span>Cautious: {briefing.sentimentBreakdown?.Cautious || 0}</span>
              </div>
            </div>
          </div>

          {briefing.topStories?.length > 0 && (
            <div className="briefing-stories">
              {briefing.topStories.map((story) => (
                <button
                  key={story.id}
                  type="button"
                  className="briefing-story-chip"
                  onClick={() => onSelectArticleById(story.id)}
                >
                  <span className="chip-source">{story.sourceName}</span>
                  <span className="chip-title">{story.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
