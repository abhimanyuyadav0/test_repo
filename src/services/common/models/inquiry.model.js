import mongoose from 'mongoose';

const inquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    inquiryType: { type: String, trim: true }, // e.g. general, business, support, collaboration
    source: { type: String, default: 'footer', trim: true },
  },
  { timestamps: true }
);

export default mongoose.model('Inquiry', inquirySchema);
