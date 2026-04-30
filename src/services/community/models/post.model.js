import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const postSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    content: {
      type: String,
      required: true,
    },
    image: {
      type: String,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: {
      type: String,
      enum: [
        'Technology',
        'Science',
        'Business',
        'Health',
        'Education',
        'Entertainment',
        'Lifestyle',
        'News',
        'Other',
      ],
    },
    tags: [{
      type: String,
      trim: true,
    }],
    likes: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    }],
    comments: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Comment',
    }],
    views: {
      type: Number,
      default: 0,
    },
    uniqueViews: [{
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
      viewedAt: {
        type: Date,
        default: Date.now,
      },
    }],
    shares: {
      type: Number,
      default: 0,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    // White-labeling: Post owner's theme preference
    themeName: {
      type: String,
      enum: ['default', 'ocean', 'sunset', 'forest', 'teal', 'orange', 'emerald', 'purple', 'cyan'],
    },
    themeMode: {
      type: String,
      enum: ['light', 'dark', 'system'],
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for performance
postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ category: 1, createdAt: -1 });
postSchema.index({ tags: 1 });
postSchema.index({ likes: 1 });
postSchema.index({ createdAt: -1 });
postSchema.index({ views: -1 });
postSchema.index({ 'uniqueViews.user': 1 });

// Compound index for trending
postSchema.index({ likes: 1, views: 1, createdAt: -1 });

const dbConnection = getConnection();
const Post = dbConnection.models.Post || dbConnection.model('Post', postSchema);

export default Post;

