import Testimonial from '../models/testimonial.model.js';

const SEED_TESTIMONIALS = [
  {
    name: 'Sarah Johnson',
    role: 'Senior Developer',
    content:
      'This platform has transformed how I showcase my work. The portfolio feature is incredible and the team is responsive.',
    rating: 5,
    order: 0,
  },
  {
    name: 'Michael Chen',
    role: 'Product Designer',
    content:
      'The community app is amazing for sharing ideas and getting feedback. Love the interaction features and clean UI.',
    rating: 5,
    order: 1,
  },
  {
    name: 'Emily Rodriguez',
    role: 'Project Manager',
    content:
      'Management tools are comprehensive and easy to use. Perfect for team collaboration and tracking progress.',
    rating: 5,
    order: 2,
  },
];

/**
 * Get all approved testimonials (public, no auth).
 * Seeds default testimonials if collection is empty.
 */
export const getTestimonials = async (req, res) => {
  try {
    const count = await Testimonial.countDocuments({ isApproved: true });
    if (count === 0) {
      await Testimonial.insertMany(SEED_TESTIMONIALS);
    }

    const testimonials = await Testimonial.find({ isApproved: true })
      .sort({ order: 1, createdAt: 1 })
      .lean();

    res.status(200).json({
      success: true,
      data: testimonials,
    });
  } catch (error) {
    console.error('Error fetching testimonials:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching testimonials',
    });
  }
};

