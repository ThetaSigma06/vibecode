import React, { useEffect, useState } from 'react';
import {
  X,
  Bookmark,
  History,
  ExternalLink,
  MessageSquareText,
  Send,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { askArticleAI } from '../api.js';

export default function ReadingModal({
  article,
  isBookmarked,
  inHistory,
  onClose,
  onToggleBookmark,
  onAddToHistory,
}) {
  const [askOpen, setAskOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [isAsking, setIsAsking] = useState(false);

  useEffect(() => {
    setMessages([]);
    setQuestion('');
    setAskOpen(false);
  }, [article?.id]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!article) return null;

  async function submitQuestion(text) {
    const trimmed = text.trim();
    if (!trimmed || isAsking) return;

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuestion('');
    setIsAsking(true);

    try {
      const res = await askArticleAI(article, trimmed);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          followUps: res.suggestedFollowUps || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: err.message || 'Unable to answer right now.' },
      ]);
    } finally {
      setIsAsking(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={article.title}>
      <div className="reading-modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <div className="modal-meta-pills">
            <span className="category-badge static">{article.category}</span>
            <span className="source-tag">{article.sourceName}</span>
            <span className="provider-tag">{article.provider}</span>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close reading mode">
            <X size={20} />
          </button>
        </header>

        <div className="modal-scroll">
          <h1 className="modal-title">{article.title}</h1>
          <div className="modal-byline">
            <span>By {article.author || 'Editorial Desk'}</span>
            <span>•</span>
            <span>{new Date(article.publishedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
            <span>•</span>
            <span>{article.readTimeMinutes || 3} min read</span>
          </div>

          {article.imageUrl && (
            <div className="modal-hero">
              <img src={article.imageUrl} alt={article.title} />
            </div>
          )}

          <div className="modal-prose">
            {article.description && <p className="prose-lead">{article.description}</p>}
            {String(article.content || '')
              .split(/\n{2,}/)
              .filter(Boolean)
              .map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
          </div>

          {/* Extra Feature 1: Contextual Ask AI Drawer */}
          <section className="ask-ai-section">
            <button
              type="button"
              className="ask-ai-toggle"
              onClick={() => setAskOpen((prev) => !prev)}
            >
              <MessageSquareText size={16} />
              <span>Ask AI About This Article</span>
              <span className="ask-ai-chip">Contextual Assistant</span>
            </button>

            {askOpen && (
              <div className="ask-ai-drawer">
                <div className="quick-prompts">
                  {['What are the key takeaways?', 'Why does this impact the sector?', 'Who is behind this report?'].map(
                    (prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="quick-prompt-btn"
                        onClick={() => submitQuestion(prompt)}
                      >
                        <Sparkles size={12} /> {prompt}
                      </button>
                    )
                  )}
                </div>

                {messages.length > 0 && (
                  <div className="chat-thread">
                    {messages.map((msg, i) => (
                      <div key={i} className={`chat-bubble chat-${msg.role}`}>
                        <p>{msg.text}</p>
                      </div>
                    ))}
                    {isAsking && <div className="chat-bubble chat-assistant">Thinking…</div>}
                  </div>
                )}

                <form
                  className="ask-ai-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitQuestion(question);
                  }}
                >
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask a follow-up question about this story…"
                  />
                  <button type="submit" disabled={isAsking || !question.trim()} aria-label="Send question">
                    <Send size={15} />
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>

        <footer className="modal-footer">
          <div className="modal-footer-actions">
            <button
              type="button"
              className={`btn-secondary ${inHistory ? 'active-state' : ''}`}
              onClick={() => onAddToHistory(article, !inHistory)}
            >
              {inHistory ? <CheckCircle2 size={16} /> : <History size={16} />}
              <span>{inHistory ? 'Added to History' : 'Add to History'}</span>
            </button>

            <button
              type="button"
              className={`btn-primary ${isBookmarked ? 'active-state' : ''}`}
              onClick={() => onToggleBookmark(article, !isBookmarked)}
            >
              <Bookmark size={16} fill={isBookmarked ? 'currentColor' : 'none'} />
              <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
            </button>
          </div>

          {article.url && (
            <a
              href={article.url}
              target="_blank"
              rel="noreferrer"
              className="external-link"
            >
              Original Source <ExternalLink size={14} />
            </a>
          )}
        </footer>
      </div>
    </div>
  );
}
