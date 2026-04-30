import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const testimonialSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    role: {
      type: String,
      required: true,
      trim: true,
    },
    content: {
      type: String,
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      default: 5,
    },
    image: {
      type: String,
      default: null,
    },
    company: {
      type: String,
      trim: true,
      default: null,
    },
    isApproved: {
      type: Boolean,
      default: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Index for public listing (approved, order)
testimonialSchema.index({ isApproved: 1, order: 1 });

const dbConnection = getConnection();
const Testimonial =
  dbConnection.models.Testimonial ||
  dbConnection.model('Testimonial', testimonialSchema);

export default Testimonial;

