import { isMongoConnected, readFallbackRecords, writeFallbackRecords } from '../config/db.js';
import { UserArticleState } from '../models/UserArticleState.js';

export async function getUserStates(userId) {
  if (isMongoConnected()) {
    return UserArticleState.find({ userId }).sort({ updatedAt: -1 }).lean();
  }
  const records = await readFallbackRecords();
  return records
    .filter((r) => r.userId === userId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function upsertUserArticleState({ userId, article, isBookmarked, inHistory }) {
  const now = new Date();

  if (isMongoConnected()) {
    const existing = await UserArticleState.findOne({ userId, articleId: article.id });
    const nextBookmarked = typeof isBookmarked === 'boolean' ? isBookmarked : existing?.isBookmarked ?? false;
    const nextHistory = typeof inHistory === 'boolean' ? inHistory : existing?.inHistory ?? false;

    const updated = await UserArticleState.findOneAndUpdate(
      { userId, articleId: article.id },
      {
        $set: {
          userId,
          articleId: article.id,
          article,
          isBookmarked: nextBookmarked,
          inHistory: nextHistory,
          bookmarkedAt: nextBookmarked ? existing?.bookmarkedAt || now : null,
          readAt: nextHistory ? now : existing?.readAt || null,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    return updated;
  }

  const records = await readFallbackRecords();
  const idx = records.findIndex((r) => r.userId === userId && r.articleId === article.id);
  const existing = idx >= 0 ? records[idx] : null;

  const nextBookmarked = typeof isBookmarked === 'boolean' ? isBookmarked : existing?.isBookmarked ?? false;
  const nextHistory = typeof inHistory === 'boolean' ? inHistory : existing?.inHistory ?? false;

  const nextRecord = {
    userId,
    articleId: article.id,
    article,
    isBookmarked: nextBookmarked,
    inHistory: nextHistory,
    bookmarkedAt: nextBookmarked ? existing?.bookmarkedAt || now.toISOString() : null,
    readAt: nextHistory ? now.toISOString() : existing?.readAt || null,
    updatedAt: now.toISOString(),
  };

  if (idx >= 0) {
    records[idx] = nextRecord;
  } else {
    records.push(nextRecord);
  }

  await writeFallbackRecords(records);
  return nextRecord;
}

export async function clearUserHistory(userId) {
  if (isMongoConnected()) {
    await UserArticleState.updateMany({ userId }, { $set: { inHistory: false, readAt: null } });
    return;
  }
  const records = await readFallbackRecords();
  const updated = records.map((r) =>
    r.userId === userId ? { ...r, inHistory: false, readAt: null, updatedAt: new Date().toISOString() } : r
  );
  await writeFallbackRecords(updated);
}
