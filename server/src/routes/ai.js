import express from 'express';
import { answerArticleQuestion, generateFeedBriefing, summarizeArticle } from '../services/aiEngine.js';

const router = express.Router();

router.post('/summarize', async (req, res) => {
  try {
    const { title, description, content, sourceName, category } = req.body;
    if (!title && !description && !content) {
      return res.status(400).json({ error: 'Article text is required for summarization.' });
    }
    const result = await summarizeArticle({ title, description, content, sourceName, category });
    res.json(result);
  } catch (err) {
    console.error('[AI Summarize Error]', err);
    res.status(500).json({ error: 'Failed to summarize article.' });
  }
});

router.post('/ask', async (req, res) => {
  try {
    const { article, question } = req.body;
    if (!article || !question) {
      return res.status(400).json({ error: 'Both article and question are required.' });
    }
    const result = await answerArticleQuestion({ article, question });
    res.json(result);
  } catch (err) {
    console.error('[AI Ask Error]', err);
    res.status(500).json({ error: 'Failed to answer question.' });
  }
});

router.post('/briefing', async (req, res) => {
  try {
    const { articles = [], category = 'All' } = req.body;
    const result = await generateFeedBriefing({ articles, category });
    res.json(result);
  } catch (err) {
    console.error('[AI Briefing Error]', err);
    res.status(500).json({ error: 'Failed to generate daily briefing.' });
  }
});

export default router;
