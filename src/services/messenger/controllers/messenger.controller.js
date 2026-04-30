import { User } from '../../../shared/models/index.js';
import Chat from '../models/chat.model.js';
import ChatConnection, { CONNECTION_STATUS } from '../models/chatConnection.model.js';
import { ROLES } from '../../../shared/utils/constants.js';
import mongoose from 'mongoose';

/**
 * Check if two users can message each other (scope rules):
 * - Internal (company/employee): only same company.
 * - Outer (user, no company): only other outer users via accepted connection.
 */
export const checkCanMessage = async (userId, otherUserId) => {
  const [user, otherUser] = await Promise.all([
    User.findById(userId).select('company role'),
    User.findById(otherUserId).select('company role'),
  ]);
  if (!user || !otherUser) return false;

  const userCompanyId = user.company?.toString?.();
  const otherCompanyId = otherUser.company?.toString?.();
  const userIsInternal = user.role && [ROLES.COMPANY, ROLES.EMPLOYEE].includes(user.role) && userCompanyId;
  const otherIsInternal = otherUser.role && [ROLES.COMPANY, ROLES.EMPLOYEE].includes(otherUser.role) && otherCompanyId;

  if (userIsInternal) {
    return otherIsInternal && userCompanyId === otherCompanyId;
  }
  if (otherIsInternal) {
    return false;
  }
  const userObjId = new mongoose.Types.ObjectId(userId);
  const otherObjId = new mongoose.Types.ObjectId(otherUserId);
  const connection = await ChatConnection.findOne({
    $or: [
      { requester: userObjId, receiver: otherObjId },
      { requester: otherObjId, receiver: userObjId },
    ],
    status: CONNECTION_STATUS.ACCEPTED,
  });
  return !!connection;
};

/**
 * Get messenger contacts - organization only OR global (org + connections + chat partners)
 */
export const getMessengerContacts = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const organizationOnly = req.query.organizationOnly === 'true';
    const limit = Math.min(parseInt(req.query.limit) || 500, 1000);

    const currentUser = await User.findById(userId).select('company role').lean();
    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const isInternal = [ROLES.COMPANY, ROLES.EMPLOYEE].includes(currentUser.role) && currentUser.company;

    let userQuery = { _id: { $ne: userId } };
    if (req.user.role !== ROLES.SUPERADMIN) {
      userQuery.role = { $ne: ROLES.SUPERADMIN };
    }

    if (organizationOnly) {
      if (!currentUser.company) {
        const connectionRequests = await getConnectionRequestsForUser(userId);
        return res.json({
          success: true,
          data: { contacts: [], connectionRequests },
        });
      }
      userQuery.company = currentUser.company;
    } else {
      const allAllowedIds = new Set();

      if (isInternal) {
        // Internal: only same-company users (no outer users in contact list)
        if (currentUser.company) {
          const orgUsers = await User.find({ company: currentUser.company }).select('_id').lean();
          orgUsers.forEach((u) => allAllowedIds.add(String(u._id)));
        }
      } else {
        // Outer: only accepted connection partners who are also outer (no company)
        const userObjectId = new mongoose.Types.ObjectId(userId);
        const connections = await ChatConnection.find({
          $or: [{ requester: userObjectId }, { receiver: userObjectId }],
          status: CONNECTION_STATUS.ACCEPTED,
        }).lean();
        const partnerIds = new Set();
        connections.forEach((c) => {
          const id = String(c.requester) === userId ? String(c.receiver) : String(c.requester);
          partnerIds.add(id);
        });
        const outerPartners = await User.find({
          _id: { $in: Array.from(partnerIds).map((id) => new mongoose.Types.ObjectId(id)) },
          $or: [{ company: null }, { company: { $exists: false } }],
        })
          .select('_id')
          .lean();
        outerPartners.forEach((u) => allAllowedIds.add(String(u._id)));
      }

      allAllowedIds.delete(userId);

      userQuery = {
        _id: { $in: Array.from(allAllowedIds).map((id) => new mongoose.Types.ObjectId(id)) },
        ...(req.user.role !== ROLES.SUPERADMIN ? { role: { $ne: ROLES.SUPERADMIN } } : {}),
      };
    }

    const contacts = await User.find(userQuery)
      .populate('company', 'name')
      .select('-password -refreshToken')
      .limit(limit)
      .sort({ name: 1 })
      .lean();

    const connectionRequests = await getConnectionRequestsForUser(userId);

    res.json({
      success: true,
      data: {
        contacts,
        connectionRequests,
      },
    });
  } catch (error) {
    console.error('Get messenger contacts error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching messenger contacts',
      error: error.message,
    });
  }
};

async function getConnectionRequestsForUser(userId) {
  const userObjId = new mongoose.Types.ObjectId(userId);
  const [incoming, outgoing] = await Promise.all([
    ChatConnection.find({ receiver: userObjId, status: CONNECTION_STATUS.PENDING })
      .populate('requester', 'name email firstName lastName')
      .sort({ createdAt: -1 })
      .lean(),
    ChatConnection.find({ requester: userObjId, status: CONNECTION_STATUS.PENDING })
      .populate('receiver', 'name email firstName lastName')
      .sort({ createdAt: -1 })
      .lean(),
  ]);
  return { incoming, outgoing };
}

/**
 * Escape special regex characters in search term
 */
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Search user by email (scoped by role):
 * - Company/employee: can only find users in the same company (internal).
 * - Outer user (role user, no company): can only find other outer users.
 */
export const searchUserByEmail = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const searchTerm = (req.query.email || '').trim();

    if (!searchTerm || searchTerm.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least 2 characters to search',
      });
    }

    const currentUser = await User.findById(userId).select('company role').lean();
    if (!currentUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isInternal = [ROLES.COMPANY, ROLES.EMPLOYEE].includes(currentUser.role) && currentUser.company;
    const currentCompanyId = currentUser.company?.toString?.() || currentUser.company;

    const emailRegex = new RegExp(escapeRegex(searchTerm), 'i');
    let user = await User.findOne({ email: emailRegex })
      .populate('company', 'name')
      .select('-password -refreshToken')
      .sort({ email: 1 })
      .lean();

    if (!user) {
      return res.json({
        success: true,
        data: { user: null, canMessage: false, connectionStatus: null },
      });
    }

    if (String(user._id) === userId) {
      return res.json({
        success: true,
        data: { user: null, canMessage: false, connectionStatus: 'self' },
      });
    }

    const foundCompanyId = user.company?._id?.toString?.() || user.company?.toString?.() || user.company;
    const foundIsInternal = user.role && [ROLES.COMPANY, ROLES.EMPLOYEE].includes(user.role) && foundCompanyId;

    if (isInternal) {
      if (!foundIsInternal || foundCompanyId !== currentCompanyId) {
        return res.json({
          success: true,
          data: { user: null, canMessage: false, connectionStatus: null, scopeRestriction: 'internal_only' },
        });
      }
    } else {
      if (foundIsInternal) {
        return res.json({
          success: true,
          data: { user: null, canMessage: false, connectionStatus: null, scopeRestriction: 'outer_only' },
        });
      }
    }

    const canMessage = await checkCanMessage(userId, user._id);

    let connectionStatus = null;
    const userObjId = new mongoose.Types.ObjectId(userId);
    const connection = await ChatConnection.findOne({
      $or: [
        { requester: userObjId, receiver: user._id },
        { requester: user._id, receiver: userObjId },
      ],
    });
    if (connection) {
      if (connection.status === CONNECTION_STATUS.PENDING) {
        connectionStatus = connection.requester.toString() === userId ? 'pending_sent' : 'pending_received';
      } else if (connection.status === CONNECTION_STATUS.ACCEPTED) {
        connectionStatus = 'accepted';
      }
    }

    res.json({
      success: true,
      data: {
        user,
        canMessage,
        connectionStatus,
      },
    });
  } catch (error) {
    console.error('Search user by email error:', error);
    res.status(500).json({
      success: false,
      message: 'Error searching user',
      error: error.message,
    });
  }
};

/**
 * Send connection request
 */
export const sendConnectionRequest = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { receiverId } = req.body;

    if (!receiverId) {
      return res.status(400).json({
        success: false,
        message: 'receiverId is required',
      });
    }

    if (receiverId === userId) {
      return res.status(400).json({
        success: false,
        message: 'Cannot send request to yourself',
      });
    }

    const receiver = await User.findById(receiverId).select('_id company role').lean();
    if (!receiver) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const currentUser = await User.findById(userId).select('company role').lean();
    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: 'Current user not found',
      });
    }

    const requesterInternal = [ROLES.COMPANY, ROLES.EMPLOYEE].includes(currentUser.role) && currentUser.company;
    const receiverInternal = [ROLES.COMPANY, ROLES.EMPLOYEE].includes(receiver.role) && receiver.company;
    if (requesterInternal && !receiverInternal) {
      return res.status(403).json({
        success: false,
        message: 'You can only send connection requests to users in your organization',
      });
    }
    if (!requesterInternal && receiverInternal) {
      return res.status(403).json({
        success: false,
        message: 'You cannot send connection requests to organization users',
      });
    }
    if (requesterInternal && receiverInternal && currentUser.company?.toString() !== receiver.company?.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only send connection requests to users in your organization',
      });
    }

    const canAlreadyMessage = await checkCanMessage(userId, receiverId);
    if (canAlreadyMessage) {
      return res.status(400).json({
        success: false,
        message: 'You can already message this user',
      });
    }

    const userObjId = new mongoose.Types.ObjectId(userId);
    const receiverObjId = new mongoose.Types.ObjectId(receiverId);

    const existing = await ChatConnection.findOne({
      $or: [
        { requester: userObjId, receiver: receiverObjId },
        { requester: receiverObjId, receiver: userObjId },
      ],
    });

    if (existing) {
      if (existing.status === CONNECTION_STATUS.PENDING) {
        if (existing.requester.toString() === userId) {
          return res.status(400).json({
            success: false,
            message: 'Request already sent',
          });
        }
        return res.status(400).json({
          success: false,
          message: 'They have already sent you a request - check incoming requests',
        });
      }
      if (existing.status === CONNECTION_STATUS.ACCEPTED) {
        return res.status(400).json({
          success: false,
          message: 'You are already connected',
        });
      }
    }

    const connection = await ChatConnection.findOneAndUpdate(
      { requester: receiverObjId, receiver: userObjId, status: CONNECTION_STATUS.PENDING },
      { $set: { requester: userObjId, receiver: receiverObjId, status: CONNECTION_STATUS.ACCEPTED } },
      { new: true }
    );

    if (connection) {
      return res.json({
        success: true,
        message: 'Connection accepted automatically (they had sent you a request)',
        data: { connection, autoAccepted: true },
      });
    }

    const newConnection = await ChatConnection.create({
      requester: userId,
      receiver: receiverId,
      status: CONNECTION_STATUS.PENDING,
    });

    res.status(201).json({
      success: true,
      message: 'Connection request sent',
      data: { connection: newConnection },
    });
  } catch (error) {
    console.error('Send connection request error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending connection request',
      error: error.message,
    });
  }
};

/**
 * Accept connection request
 */
export const acceptConnectionRequest = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { requestId } = req.params;

    const userObjId = new mongoose.Types.ObjectId(userId);
    const connection = await ChatConnection.findOne({
      _id: requestId,
      receiver: userObjId,
      status: CONNECTION_STATUS.PENDING,
    });

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: 'Request not found or already processed',
      });
    }

    connection.status = CONNECTION_STATUS.ACCEPTED;
    await connection.save();

    res.json({
      success: true,
      message: 'Connection request accepted',
      data: { connection },
    });
  } catch (error) {
    console.error('Accept connection request error:', error);
    res.status(500).json({
      success: false,
      message: 'Error accepting connection request',
      error: error.message,
    });
  }
};

/**
 * Reject connection request
 */
export const rejectConnectionRequest = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { requestId } = req.params;

    const userObjId = new mongoose.Types.ObjectId(userId);
    const connection = await ChatConnection.findOneAndUpdate(
      { _id: requestId, receiver: userObjId, status: CONNECTION_STATUS.PENDING },
      { status: CONNECTION_STATUS.REJECTED },
      { new: true }
    );

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: 'Request not found or already processed',
      });
    }

    res.json({
      success: true,
      message: 'Connection request rejected',
    });
  } catch (error) {
    console.error('Reject connection request error:', error);
    res.status(500).json({
      success: false,
      message: 'Error rejecting connection request',
      error: error.message,
    });
  }
};

/**
 * Get connection requests (incoming and outgoing)
 */
export const getConnectionRequests = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const requests = await getConnectionRequestsForUser(userId);
    res.json({
      success: true,
      data: requests,
    });
  } catch (error) {
    console.error('Get connection requests error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching connection requests',
      error: error.message,
    });
  }
};

/**
 * Check if can message a specific user
 */
export const checkCanMessageUser = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { userId: otherUserId } = req.params;

    if (!otherUserId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required',
      });
    }

    const canMessage = await checkCanMessage(userId, otherUserId);

    let connectionStatus = null;
    let requestId = null;
    const userObjId = new mongoose.Types.ObjectId(userId);
    const otherObjId = new mongoose.Types.ObjectId(otherUserId);
    const connection = await ChatConnection.findOne({
      $or: [
        { requester: userObjId, receiver: otherObjId },
        { requester: otherObjId, receiver: userObjId },
      ],
    });
    if (connection) {
      connectionStatus = connection.status;
      if (connection.status === CONNECTION_STATUS.PENDING) {
        connectionStatus = connection.requester.toString() === userId ? 'pending_sent' : 'pending_received';
        if (connectionStatus === 'pending_received') {
          requestId = connection._id.toString();
        }
      }
    }

    res.json({
      success: true,
      data: { canMessage, connectionStatus, requestId },
    });
  } catch (error) {
    console.error('Check can message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking message permission',
      error: error.message,
    });
  }
};

