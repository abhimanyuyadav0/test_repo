import Comment from '../models/comment.model.js';
import Post from '../models/post.model.js';
import { ROLES } from '../../../constants/index.js';

/**
 * Get comments for a post
 */
export const getPostComments = async (req, res) => {
  try {
    const { postId } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const query = {
      post: postId,
      parent: null, // Only top-level comments
      isDeleted: false,
    };

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const comments = await Comment.find(query)
      .populate('author', 'name email profileImg')
      .populate({
        path: 'replies',
        populate: {
          path: 'author',
          select: 'name email profileImg',
        },
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Add like status for authenticated users
    const commentsWithLikeStatus = comments.map(comment => {
      const commentObj = comment.toObject();
      if (req.user) {
        commentObj.isLiked = comment.likes.some(
          like => String(like) === String(req.user.userId)
        );
      }
      return commentObj;
    });

    res.json({
      success: true,
      data: commentsWithLikeStatus,
    });
  } catch (error) {
    console.error('Error fetching comments:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching comments',
      error: error.message,
    });
  }
};

/**
 * Create a comment
 */
export const createComment = async (req, res) => {
  try {
    const { postId } = req.params;
    const { content, parentId } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Comment content is required',
      });
    }

    // Verify post exists
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    const comment = new Comment({
      content: content.trim(),
      author: req.user.userId,
      post: postId,
      parent: parentId || null,
    });

    await comment.save();

    // Update post comments array
    post.comments.push(comment._id);
    await post.save();

    // If it's a reply, add to parent comment
    if (parentId) {
      const parentComment = await Comment.findById(parentId);
      if (parentComment) {
        parentComment.replies.push(comment._id);
        await parentComment.save();
      }
    }

    await comment.populate('author', 'name email profileImg');

    res.status(201).json({
      success: true,
      message: 'Comment created successfully',
      data: comment,
    });
  } catch (error) {
    console.error('Error creating comment:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating comment',
      error: error.message,
    });
  }
};

/**
 * Like/Unlike a comment
 */
export const toggleLikeComment = async (req, res) => {
  try {
    const { id } = req.params;

    const comment = await Comment.findById(id);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found',
      });
    }

    const userId = req.user.userId;
    const likeIndex = comment.likes.findIndex(like => String(like) === String(userId));

    if (likeIndex > -1) {
      comment.likes.splice(likeIndex, 1);
    } else {
      comment.likes.push(userId);
    }

    await comment.save();

    res.json({
      success: true,
      message: likeIndex > -1 ? 'Comment unliked' : 'Comment liked',
      data: {
        isLiked: likeIndex === -1,
        likesCount: comment.likes.length,
      },
    });
  } catch (error) {
    console.error('Error toggling comment like:', error);
    res.status(500).json({
      success: false,
      message: 'Error toggling comment like',
      error: error.message,
    });
  }
};

/**
 * Update comment
 */
export const updateComment = async (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    const comment = await Comment.findById(id);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found',
      });
    }

    // Check if user is the author or admin
    if (String(comment.author) !== String(req.user.userId) && req.user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own comments',
      });
    }

    comment.content = content.trim();
    await comment.save();
    await comment.populate('author', 'name email profileImg');

    res.json({
      success: true,
      message: 'Comment updated successfully',
      data: comment,
    });
  } catch (error) {
    console.error('Error updating comment:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating comment',
      error: error.message,
    });
  }
};

/**
 * Delete comment (soft delete)
 */
export const deleteComment = async (req, res) => {
  try {
    const { id } = req.params;

    const comment = await Comment.findById(id);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found',
      });
    }

    // Check if user is the author or admin
    if (String(comment.author) !== String(req.user.userId) && req.user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own comments',
      });
    }

    comment.isDeleted = true;
    await comment.save();

    res.json({
      success: true,
      message: 'Comment deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting comment:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting comment',
      error: error.message,
    });
  }
};

