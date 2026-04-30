import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const bookmarkSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

bookmarkSchema.index({ user: 1, post: 1 }, { unique: true });

const dbConnection = getConnection();
const Bookmark =
  dbConnection.models.Bookmark || dbConnection.model('Bookmark', bookmarkSchema);

export default Bookmark;
