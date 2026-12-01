const USER_ID = 'reader-local-1';

async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': USER_ID,
      ...(options.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export function fetchArticles({ category = 'All', page = 1, limit = 7, offset = 0, search = '', tab = 'for-you' }) {
  const params = new URLSearchParams({
    category,
    page: String(page),
    limit: String(limit),
    offset: String(offset),
    search,
    tab,
  });
  return request(`/api/articles?${params.toString()}`);
}

export function fetchUserState() {
  return request('/api/user-state');
}

export function toggleBookmark(article, isBookmarked) {
  return request('/api/user-state/bookmark', {
    method: 'POST',
    body: JSON.stringify({ article, isBookmarked }),
  });
}

export function addToHistory(article, inHistory = true) {
  return request('/api/user-state/history', {
    method: 'POST',
    body: JSON.stringify({ article, inHistory }),
  });
}

export function clearHistory() {
  return request('/api/user-state/history', { method: 'DELETE' });
}

export function summarizeArticle(article) {
  return request('/api/ai/summarize', {
    method: 'POST',
    body: JSON.stringify({
      title: article.title,
      description: article.description,
      content: article.content,
      sourceName: article.sourceName,
      category: article.category,
    }),
  });
}

export function askArticleAI(article, question) {
  return request('/api/ai/ask', {
    method: 'POST',
    body: JSON.stringify({ article, question }),
  });
}

export function fetchDailyBriefing(articles, category) {
  return request('/api/ai/briefing', {
    method: 'POST',
    body: JSON.stringify({ articles, category }),
  });
}

export function fetchHealth() {
  return request('/api/health');
}
