import Post from '../models/post.model.js';
import Comment from '../models/comment.model.js';
import Bookmark from '../models/bookmark.model.js';
import { ROLES } from '../../../constants/index.js';
import { getUserCurrentTheme } from '../../../shared/utils/theme.helper.js';

/**
 * Get all posts with pagination and filtering
 */
export const getAllPosts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      category,
      author,
      search,
      sort = 'recent', // recent, trending, popular
    } = req.query;

    const query = { isDeleted: false, isArchived: { $ne: true } };

    if (category) query.category = category;
    if (author) query.author = author;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    let sortOption = { createdAt: -1 };

    if (sort === 'trending') {
      // Trending: combination of likes, views, and recency
      sortOption = { likes: -1, views: -1, createdAt: -1 };
    } else if (sort === 'popular') {
      sortOption = { likes: -1, createdAt: -1 };
    }

    const [posts, total] = await Promise.all([
      Post.find(query)
        .populate('author', 'name email profileImg themeKey themeCustomizations')
        .sort(sortOption)
        .skip(skip)
        .limit(parseInt(limit)),
      Post.countDocuments(query),
    ]);
    
    // Add author's current theme to each post
    const postsWithAuthorTheme = posts.map(post => {
      const postObj = post.toObject();
      if (postObj.author) {
        const { currentThemeName, currentThemeMode } = getUserCurrentTheme(postObj.author);
        postObj.author = {
          ...postObj.author,
          currentThemeName,
          currentThemeMode,
        };
      }
      return postObj;
    });

    // Fetch user's bookmarks for isBookmarked
    let bookmarkedPostIds = new Set();
    if (req.user) {
      const postIds = posts.map(p => p._id);
      const bookmarks = await Bookmark.find({
        user: req.user.userId,
        post: { $in: postIds },
      }).select('post');
      bookmarkedPostIds = new Set(bookmarks.map(b => String(b.post)));
    }

    // Add like status, isBookmarked, uniqueViewsCount, and commentsCount for authenticated users
    const postsWithLikeStatus = await Promise.all(
      postsWithAuthorTheme.map(async (post) => {
        const postObj = post;
        if (req.user) {
          // Find original post to check likes
          const originalPost = posts.find(p => String(p._id) === String(postObj._id));
          if (originalPost) {
            postObj.isLiked = originalPost.likes.some(like => String(like) === String(req.user.userId));
          }
          postObj.isBookmarked = bookmarkedPostIds.has(String(postObj._id));
        }
        // Add uniqueViewsCount (length of uniqueViews array)
        const originalPost = posts.find(p => String(p._id) === String(postObj._id));
        if (originalPost) {
          postObj.uniqueViewsCount = originalPost.uniqueViews ? originalPost.uniqueViews.length : 0;
        }
        // Get comments count
        const commentsCount = await Comment.countDocuments({ post: postObj._id, isDeleted: false });
        postObj.commentsCount = commentsCount;
        return postObj;
      })
    );

    res.json({
      success: true,
      data: {
        posts: postsWithLikeStatus,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Error fetching posts:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching posts',
      error: error.message,
    });
  }
};

/**
 * Get post by ID with unique view tracking
 */
export const getPostById = async (req, res) => {
  try {
    const { id } = req.params;

    const post = await Post.findById(id)
      .populate('author', 'name email profileImg themeKey themeCustomizations')
      .populate('likes', 'name');

    if (!post || post.isDeleted) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    // Track unique view if user is authenticated
    if (req.user) {
      const hasViewed = post.uniqueViews.some(
        view => String(view.user) === String(req.user.userId)
      );

      if (!hasViewed) {
        post.uniqueViews.push({
          user: req.user.userId,
          viewedAt: new Date(),
        });
        post.views += 1;
        await post.save();
      }
    } else {
      // For unauthenticated users, just increment view count
      post.views += 1;
      await post.save();
    }

    const postObj = post.toObject();
    postObj.isLiked = req.user
      ? post.likes.some(like => String(like) === String(req.user.userId))
      : false;
    if (req.user) {
      const bookmark = await Bookmark.findOne({
        user: req.user.userId,
        post: id,
      });
      postObj.isBookmarked = !!bookmark;
    } else {
      postObj.isBookmarked = false;
    }
    postObj.uniqueViewsCount = post.uniqueViews.length;

    // Add author's current theme (from customizations or fallback)
    if (postObj.author) {
      const { currentThemeName, currentThemeMode } = getUserCurrentTheme(postObj.author);
      postObj.author.currentThemeName = currentThemeName;
      postObj.author.currentThemeMode = currentThemeMode;
    }

    // Get comments count
    const commentsCount = await Comment.countDocuments({ post: id, isDeleted: false });

    res.json({
      success: true,
      data: {
        ...postObj,
        commentsCount: commentsCount,
      },
    });
  } catch (error) {
    console.error('Error fetching post:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching post',
      error: error.message,
    });
  }
};

/**
 * Create a new post
 */
export const createPost = async (req, res) => {
  try {
    const { title, content, category, tags, image, themeName, themeMode } = req.body;

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        message: 'Title and content are required',
      });
    }

    const post = new Post({
      title,
      content,
      category,
      tags: tags ? (Array.isArray(tags) ? tags : tags.split(',').map(tag => tag.trim())) : [],
      image: image && image.trim() ? image : undefined, // Only set image if it's a non-empty string
      author: req.user.userId,
      themeName: themeName || undefined,
      themeMode: themeMode || undefined,
    });

    await post.save();
    await post.populate('author', 'name email profileImg themeKey themeCustomizations');

    // Add author's current theme to response
    const postObj = post.toObject();
    if (postObj.author) {
      const { currentThemeName, currentThemeMode } = getUserCurrentTheme(postObj.author);
      postObj.author.currentThemeName = currentThemeName;
      postObj.author.currentThemeMode = currentThemeMode;
    }

    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      data: postObj,
    });
  } catch (error) {
    console.error('Error creating post:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating post',
      error: error.message,
    });
  }
};

/**
 * Update post
 */
export const updatePost = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, category, tags, image, themeName, themeMode } = req.body;

    const post = await Post.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    // Check if user is the author or admin
    if (String(post.author) !== String(req.user.userId) && req.user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own posts',
      });
    }

    if (title) post.title = title;
    if (content) post.content = content;
    if (category) post.category = category;
    if (tags) post.tags = Array.isArray(tags) ? tags : tags.split(',').map(tag => tag.trim());
    if (image !== undefined) post.image = image && image.trim() ? image : undefined;
    if (themeName !== undefined) post.themeName = themeName || null;
    if (themeMode !== undefined) post.themeMode = themeMode || null;

    await post.save();
    await post.populate('author', 'name email profileImg themeKey themeCustomizations');

    // Add author's current theme to response
    const postObj = post.toObject();
    if (postObj.author) {
      const { currentThemeName, currentThemeMode } = getUserCurrentTheme(postObj.author);
      postObj.author.currentThemeName = currentThemeName;
      postObj.author.currentThemeMode = currentThemeMode;
    }

    res.json({
      success: true,
      message: 'Post updated successfully',
      data: postObj,
    });
  } catch (error) {
    console.error('Error updating post:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating post',
      error: error.message,
    });
  }
};

/**
 * Archive post (hide from feed, owner can still view)
 */
export const archivePost = async (req, res) => {
  try {
    const { id } = req.params;

    const post = await Post.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    // Check if user is the author or admin
    if (String(post.author) !== String(req.user.userId) && req.user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'You can only archive your own posts',
      });
    }

    post.isArchived = true;
    await post.save();

    res.json({
      success: true,
      message: 'Post archived successfully',
    });
  } catch (error) {
    console.error('Error archiving post:', error);
    res.status(500).json({
      success: false,
      message: 'Error archiving post',
      error: error.message,
    });
  }
};

/**
 * Delete post (soft delete)
 */
export const deletePost = async (req, res) => {
  try {
    const { id } = req.params;

    const post = await Post.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    // Check if user is the author or admin
    if (String(post.author) !== String(req.user.userId) && req.user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own posts',
      });
    }

    post.isDeleted = true;
    await post.save();

    res.json({
      success: true,
      message: 'Post deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting post:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting post',
      error: error.message,
    });
  }
};

/**
 * Like/Unlike a post
 */
export const toggleLikePost = async (req, res) => {
  try {
    const { id } = req.params;

    const post = await Post.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    const userId = req.user.userId;
    const likeIndex = post.likes.findIndex(like => String(like) === String(userId));

    if (likeIndex > -1) {
      // Unlike
      post.likes.splice(likeIndex, 1);
    } else {
      // Like
      post.likes.push(userId);
    }

    await post.save();

    res.json({
      success: true,
      message: likeIndex > -1 ? 'Post unliked' : 'Post liked',
      data: {
        isLiked: likeIndex === -1,
        likesCount: post.likes.length,
      },
    });
  } catch (error) {
    console.error('Error toggling like:', error);
    res.status(500).json({
      success: false,
      message: 'Error toggling like',
      error: error.message,
    });
  }
};

/**
 * Bookmark/Unbookmark a post
 */
export const toggleBookmarkPost = async (req, res) => {
  try {
    const { id } = req.params;

    const post = await Post.findById(id);

    if (!post || post.isDeleted) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    const userId = req.user.userId;
    const existing = await Bookmark.findOne({ user: userId, post: id });

    if (existing) {
      await Bookmark.deleteOne({ _id: existing._id });
      return res.json({
        success: true,
        message: 'Post removed from bookmarks',
        data: { isBookmarked: false },
      });
    }

    await Bookmark.create({ user: userId, post: id });
    return res.json({
      success: true,
      message: 'Post bookmarked',
      data: { isBookmarked: true },
    });
  } catch (error) {
    console.error('Error toggling bookmark:', error);
    res.status(500).json({
      success: false,
      message: 'Error toggling bookmark',
      error: error.message,
    });
  }
};

/**
 * Get bookmarked posts for the authenticated user
 */
export const getBookmarkedPosts = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { page = 1, limit = 20 } = req.query;

    const bookmarks = await Bookmark.find({ user: userId })
      .sort({ createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit))
      .populate({
        path: 'post',
        match: { isDeleted: false, isArchived: { $ne: true } },
        populate: { path: 'author', select: 'name email profileImg themeKey themeCustomizations' },
      });

    const postsWithComments = await Promise.all(
      bookmarks
        .map(b => b.post)
        .filter(Boolean)
        .map(async (post) => {
          const postObj = post.toObject();
          postObj.isBookmarked = true;
          postObj.isLiked = post.likes.some(like => String(like) === String(userId));
          postObj.uniqueViewsCount = post.uniqueViews ? post.uniqueViews.length : 0;
          postObj.commentsCount = await Comment.countDocuments({ post: post._id, isDeleted: false });
          if (postObj.author) {
            const { currentThemeName, currentThemeMode } = getUserCurrentTheme(postObj.author);
            postObj.author.currentThemeName = currentThemeName;
            postObj.author.currentThemeMode = currentThemeMode;
          }
          return postObj;
        })
    );
    const posts = postsWithComments;

    const total = await Bookmark.countDocuments({ user: userId });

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
    console.error('Error fetching bookmarked posts:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching bookmarked posts',
      error: error.message,
    });
  }
};

/**
 * Get trending posts
 */
export const getTrendingPosts = async (req, res) => {
  try {
    const { timeframe = 'week', limit = 20 } = req.query;

    let dateFilter = {};
    const now = new Date();

    if (timeframe === 'day') {
      dateFilter = { createdAt: { $gte: new Date(now.setHours(0, 0, 0, 0)) } };
    } else if (timeframe === 'week') {
      const weekAgo = new Date(now);
      weekAgo.setDate(weekAgo.getDate() - 7);
      dateFilter = { createdAt: { $gte: weekAgo } };
    } else if (timeframe === 'month') {
      const monthAgo = new Date(now);
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      dateFilter = { createdAt: { $gte: monthAgo } };
    }

    const posts = await Post.find({
      isDeleted: false,
      isArchived: { $ne: true },
      ...dateFilter,
    })
      .populate('author', 'name email profileImg')
      .sort({ likes: -1, views: -1, createdAt: -1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      data: posts,
    });
  } catch (error) {
    console.error('Error fetching trending posts:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching trending posts',
      error: error.message,
    });
  }
};

