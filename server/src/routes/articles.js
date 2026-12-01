import express from 'express';
import { getAggregatedFeed } from '../services/aggregator.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { category = 'All', page = '1', limit = '6', offset, search = '', tab = 'for-you' } = req.query;
    const result = await getAggregatedFeed({ category, page, limit, offset, search, tab });
    res.json(result);
  } catch (err) {
    console.error('[Articles Route Error]', err);
    res.status(500).json({ error: 'Failed to aggregate news feed.' });
  }
});

export default router;
