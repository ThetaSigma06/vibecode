const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
  'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'can',
  'this', 'that', 'these', 'those', 'it', 'its', 'they', 'their', 'them', 'we', 'our',
  'into', 'over', 'after', 'before', 'between', 'across', 'amid', 'while', 'than', 'more',
]);

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function splitSentences(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 24);
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

/**
 * Simulates an AI summarization request, returning exactly 3 high-signal bullet points.
 */
export async function summarizeArticle({ title = '', description = '', content = '', sourceName = '', category = '' }) {
  const startedAt = Date.now();
  await delay(520);

  const combinedText = [description, content].filter(Boolean).join(' ');
  const sentences = splitSentences(combinedText);

  if (sentences.length === 0) {
    return {
      bullets: [
        `${title || 'This report'} highlights a notable development in ${category || 'current affairs'}.`,
        `Reported by ${sourceName || 'the editorial desk'} with focus on immediate sector impact.`,
        `Open Reading Mode to inspect the full context and ask follow-up questions.`,
      ],
      model: 'pulse-summarizer-v1',
      latencyMs: Date.now() - startedAt,
    };
  }

  // Score sentences by keyword frequency, presence of numbers/metrics, and position
  const wordFreq = new Map();
  for (const token of tokenize(`${title} ${combinedText}`)) {
    wordFreq.set(token, (wordFreq.get(token) || 0) + 1);
  }

  const scored = sentences.map((sentence, index) => {
    const tokens = tokenize(sentence);
    const freqScore = tokens.reduce((sum, t) => sum + (wordFreq.get(t) || 0), 0) / Math.max(tokens.length, 1);
    const hasMetric = /\d+%|\$\d+|\d+\.\d+|\d{4}/.test(sentence) ? 1.4 : 0;
    const positionBonus = index === 0 ? 1.2 : 0;
    return {
      sentence,
      index,
      score: freqScore + hasMetric + positionBonus,
    };
  });

  const topThree = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.index - b.index)
    .map((item) => item.sentence.replace(/^[-•\s]+/, '').trim());

  while (topThree.length < 3) {
    if (topThree.length === 1) {
      topThree.push(
        `Source context (${sourceName || 'News Wire'}): ${description || title}`
      );
    } else {
      topThree.push(
        `Category lens (${category || 'Global'}): Key stakeholders are monitoring near-term adoption and market impact.`
      );
    }
  }

  return {
    bullets: topThree.slice(0, 3),
    model: 'pulse-summarizer-v1',
    latencyMs: Date.now() - startedAt,
  };
}

/**
 * Extra Feature 1: Contextual "Ask AI" Reading Assistant grounded in the article.
 */
export async function answerArticleQuestion({ article, question }) {
  const startedAt = Date.now();
  await delay(420);

  const q = String(question || '').trim();
  const lowerQ = q.toLowerCase();
  const fullText = `${article?.description || ''} ${article?.content || ''}`.trim();
  const sentences = splitSentences(fullText);
  const qTokens = tokenize(q);

  // Rank sentences by overlap with the user's question
  const ranked = sentences
    .map((s) => {
      const sTokens = new Set(tokenize(s));
      const overlap = qTokens.reduce((acc, t) => acc + (sTokens.has(t) ? 1 : 0), 0);
      return { sentence: s, overlap };
    })
    .sort((a, b) => b.overlap - a.overlap);

  let answer = '';

  if (lowerQ.includes('takeaway') || lowerQ.includes('tldr') || lowerQ.includes('key point')) {
    const summary = await summarizeArticle(article || {});
    answer = `Key takeaways from ${article?.sourceName || 'this report'}:\n• ${summary.bullets.join('\n• ')}`;
  } else if (lowerQ.includes('why') || lowerQ.includes('impact') || lowerQ.includes('matter')) {
    const relevant = ranked.slice(0, 2).map((r) => r.sentence).join(' ');
    answer = `Why this matters in ${article?.category || 'this sector'}: ${relevant || article?.description} Overall tone is ${article?.sentiment || 'Analytical'}, with an estimated ${article?.readTimeMinutes || 3}-minute read.`;
  } else if (lowerQ.includes('who') || lowerQ.includes('source') || lowerQ.includes('author')) {
    answer = `This piece was reported by ${article?.author || 'the editorial desk'} at ${article?.sourceName || 'an aggregated wire'} (${article?.provider || 'curated'} feed). ${ranked[0]?.sentence || ''}`.trim();
  } else if (ranked[0] && ranked[0].overlap > 0) {
    const supporting = ranked.slice(0, 2).map((r) => r.sentence).join(' ');
    answer = `Based on the article: ${supporting}`;
  } else {
    answer = `From "${article?.title}": ${sentences.slice(0, 2).join(' ') || article?.description} (Ask about "key takeaways", "market impact", or specific terms in the headline for a targeted breakdown.)`;
  }

  return {
    answer,
    suggestedFollowUps: [
      'What are the key takeaways?',
      'Why does this impact the sector?',
      'Who is behind this report?',
    ],
    latencyMs: Date.now() - startedAt,
  };
}

/**
 * Extra Feature 2: AI Daily Briefing generator across the active feed slice.
 */
export async function generateFeedBriefing({ articles = [], category = 'All' }) {
  const startedAt = Date.now();
  await delay(460);

  if (!Array.isArray(articles) || articles.length === 0) {
    return {
      headline: `No articles available in ${category} yet`,
      overview: 'Scroll or switch categories to load stories for your AI briefing.',
      themes: [],
      sentimentBreakdown: { Constructive: 0, Analytical: 0, Cautious: 0 },
      latencyMs: Date.now() - startedAt,
    };
  }

  const sentimentBreakdown = { Constructive: 0, Analytical: 0, Cautious: 0 };
  const wordCounts = new Map();

  for (const item of articles) {
    const s = item.sentiment || 'Analytical';
    sentimentBreakdown[s] = (sentimentBreakdown[s] || 0) + 1;
    for (const token of tokenize(item.title)) {
      wordCounts.set(token, (wordCounts.get(token) || 0) + 1);
    }
  }

  const topKeywords = Array.from(wordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([word]) => word.charAt(0).toUpperCase() + word.slice(1));

  const topStories = articles.slice(0, 3).map((a) => ({
    id: a.id,
    title: a.title,
    sourceName: a.sourceName,
    category: a.category,
  }));

  return {
    headline: `${category === 'All' ? 'Cross-Topic' : category} Executive Briefing`,
    overview: `Synthesized ${articles.length} stories across ${new Set(articles.map((a) => a.sourceName)).size} publishers. Dominant themes include ${topKeywords.join(', ') || 'emerging sector shifts'}.`,
    themes: topKeywords,
    topStories,
    sentimentBreakdown,
    latencyMs: Date.now() - startedAt,
  };
}
