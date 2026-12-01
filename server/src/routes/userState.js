import express from 'express';
import { clearUserHistory, getUserStates, upsertUserArticleState } from '../services/userStateService.js';

const router = express.Router();

function resolveUserId(req) {
  return String(req.headers['x-user-id'] || req.query.userId || 'default-reader').trim();
}

router.get('/', async (req, res) => {
  try {
    const userId = resolveUserId(req);
    const states = await getUserStates(userId);
    const bookmarks = states.filter((s) => s.isBookmarked).map((s) => ({ ...s.article, bookmarkedAt: s.bookmarkedAt }));
    const history = states
      .filter((s) => s.inHistory)
      .sort((a, b) => new Date(b.readAt).getTime() - new Date(a.readAt).getTime())
      .map((s) => ({ ...s.article, readAt: s.readAt }));

    res.json({
      userId,
      bookmarks,
      history,
      bookmarkedIds: bookmarks.map((b) => b.id),
      historyIds: history.map((h) => h.id),
    });
  } catch (err) {
    console.error('[UserState GET Error]', err);
    res.status(500).json({ error: 'Failed to load user reading state.' });
  }
});

router.post('/bookmark', async (req, res) => {
  try {
    const userId = resolveUserId(req);
    const { article, isBookmarked } = req.body;
    if (!article?.id || !article?.title) {
      return res.status(400).json({ error: 'Valid article object is required.' });
    }
    const updated = await upsertUserArticleState({ userId, article, isBookmarked });
    res.json({ state: updated });
  } catch (err) {
    console.error('[Bookmark POST Error]', err);
    res.status(500).json({ error: 'Failed to update bookmark.' });
  }
});

router.post('/history', async (req, res) => {
  try {
    const userId = resolveUserId(req);
    const { article, inHistory = true } = req.body;
    if (!article?.id || !article?.title) {
      return res.status(400).json({ error: 'Valid article object is required.' });
    }
    const updated = await upsertUserArticleState({ userId, article, inHistory });
    res.json({ state: updated });
  } catch (err) {
    console.error('[History POST Error]', err);
    res.status(500).json({ error: 'Failed to update reading history.' });
  }
});

router.delete('/history', async (req, res) => {
  try {
    const userId = resolveUserId(req);
    await clearUserHistory(userId);
    res.json({ cleared: true });
  } catch (err) {
    console.error('[History DELETE Error]', err);
    res.status(500).json({ error: 'Failed to clear reading history.' });
  }
});

export default router;
