import mongoose from 'mongoose';

const ArticleSnapshotSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    content: { type: String, default: '' },
    url: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    sourceName: { type: String, default: 'Unknown Source' },
    provider: { type: String, default: 'curated' },
    category: { type: String, default: 'Global' },
    author: { type: String, default: 'Editorial Desk' },
    publishedAt: { type: String, required: true },
    readTimeMinutes: { type: Number, default: 3 },
    sentiment: { type: String, default: 'Analytical' },
  },
  { _id: false }
);

const UserArticleStateSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    articleId: { type: String, required: true, index: true },
    isBookmarked: { type: Boolean, default: false },
    inHistory: { type: Boolean, default: false },
    bookmarkedAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
    notes: { type: String, default: '' },
    article: { type: ArticleSnapshotSchema, required: true },
  },
  {
    timestamps: true,
  }
);

UserArticleStateSchema.index({ userId: 1, articleId: 1 }, { unique: true });

export const UserArticleState = mongoose.model('UserArticleState', UserArticleStateSchema);
