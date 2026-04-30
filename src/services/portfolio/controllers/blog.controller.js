import BlogPost from '../models/blog.model.js';

/**
 * Get all blog posts with filtering and pagination
 */
export const getAllBlogs = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      category,
      tag,
      featured,
      search,
      published,
    } = req.query;

    const query = {};

    // Filter by published status
    if (published !== undefined) {
      query.isPublished = published === 'true';
    } else {
      query.isPublished = true; // Default to published only
    }

    // Filter by category
    if (category) {
      query.category = category;
    }

    // Filter by tag
    if (tag) {
      query.tags = { $in: [tag] };
    }

    // Filter by featured
    if (featured !== undefined) {
      query.featured = featured === 'true';
    }

    // Search functionality
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { excerpt: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [posts, total] = await Promise.all([
      BlogPost.find(query)
        .populate('author', 'name email')
        .sort({ publishedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .select('-content'), // Don't return full content in list
      BlogPost.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        posts,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get all blogs error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching blog posts',
      error: error.message,
    });
  }
};

/**
 * Get blog post by ID
 */
export const getBlogById = async (req, res) => {
  try {
    const { id } = req.params;

    const post = await BlogPost.findById(id).populate('author', 'name email');

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found',
      });
    }

    // Increment views
    post.views += 1;
    await post.save();

    res.json({
      success: true,
      data: post,
    });
  } catch (error) {
    console.error('Get blog by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching blog post',
      error: error.message,
    });
  }
};

/**
 * Get blog post by slug
 */
export const getBlogBySlug = async (req, res) => {
  try {
    const { slug } = req.params;

    const post = await BlogPost.findOne({ slug }).populate('author', 'name email');

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found',
      });
    }

    // Increment views
    post.views += 1;
    await post.save();

    res.json({
      success: true,
      data: post,
    });
  } catch (error) {
    console.error('Get blog by slug error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching blog post',
      error: error.message,
    });
  }
};

/**
 * Create new blog post
 */
export const createBlog = async (req, res) => {
  try {
    const postData = {
      ...req.body,
      author: req.user?.userId, // Set author from authenticated user
    };

    // Generate slug if not provided
    if (!postData.slug && postData.title) {
      postData.slug = postData.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    }

    const post = await BlogPost.create(postData);

    res.status(201).json({
      success: true,
      message: 'Blog post created successfully',
      data: post,
    });
  } catch (error) {
    console.error('Create blog error:', error);
    res.status(400).json({
      success: false,
      message: 'Error creating blog post',
      error: error.message,
    });
  }
};

/**
 * Update blog post
 */
export const updateBlog = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Regenerate slug if title changed
    if (updateData.title && !updateData.slug) {
      updateData.slug = updateData.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    }

    const post = await BlogPost.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    }).populate('author', 'name email');

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found',
      });
    }

    res.json({
      success: true,
      message: 'Blog post updated successfully',
      data: post,
    });
  } catch (error) {
    console.error('Update blog error:', error);
    res.status(400).json({
      success: false,
      message: 'Error updating blog post',
      error: error.message,
    });
  }
};

/**
 * Delete blog post
 */
export const deleteBlog = async (req, res) => {
  try {
    const { id } = req.params;

    const post = await BlogPost.findByIdAndDelete(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found',
      });
    }

    res.json({
      success: true,
      message: 'Blog post deleted successfully',
    });
  } catch (error) {
    console.error('Delete blog error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting blog post',
      error: error.message,
    });
  }
};

/**
 * Like a blog post
 */
export const likeBlog = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.body?.userId || req.user?.userId || req.ip;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User identifier is required',
      });
    }

    // Only increment if this user hasn't liked before
    const post = await BlogPost.findOneAndUpdate(
      { _id: id, likedBy: { $ne: userId } },
      { $inc: { likes: 1 }, $addToSet: { likedBy: userId } },
      { new: true }
    );

    if (!post) {
      // Either post not found or already liked by this user
      const existing = await BlogPost.findById(id);
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: 'Blog post not found',
        });
      }
      return res.json({
        success: true,
        message: 'Post already liked',
        data: existing,
      });
    }

    res.json({
      success: true,
      message: 'Post liked successfully',
      data: post,
    });
  } catch (error) {
    console.error('Like blog error:', error);
    res.status(500).json({
      success: false,
      message: 'Error liking blog post',
      error: error.message,
    });
  }
};

/**
 * Get blog categories
 */
export const getCategories = async (req, res) => {
  try {
    const categories = await BlogPost.distinct('category', { isPublished: true });
    res.json({
      success: true,
      data: categories,
    });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching categories',
      error: error.message,
    });
  }
};

/**
 * Get blog tags
 */
export const getTags = async (req, res) => {
  try {
    const posts = await BlogPost.find({ isPublished: true }).select('tags');
    const allTags = [...new Set(posts.flatMap((post) => post.tags))];
    res.json({
      success: true,
      data: allTags,
    });
  } catch (error) {
    console.error('Get tags error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching tags',
      error: error.message,
    });
  }
};

