import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const blogPostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    excerpt: { type: String, required: true },
    content: { type: String, required: true },
    category: { type: String, default: 'General' },
    tags: { type: [String], default: [] },
    image: { type: String, default: '' },
    readTime: { type: String, default: '5 min' },
    featured: { type: Boolean, default: false },
    publishedAt: { type: Date, default: Date.now },
    isPublished: { type: Boolean, default: true },
    likes: { type: Number, default: 0 },
    likedBy: { type: [String], default: [] },
    views: { type: Number, default: 0 },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  }
);

// Indexes for performance (slug index comes from unique: true on the field)
blogPostSchema.index({ publishedAt: -1 });
blogPostSchema.index({ isPublished: 1, publishedAt: -1 });
blogPostSchema.index({ category: 1 });
blogPostSchema.index({ tags: 1 });

// Use default database connection
const dbConnection = getConnection();
const BlogPost =
  dbConnection.models.BlogPost || dbConnection.model('BlogPost', blogPostSchema);

export default BlogPost;

