import ChatModel from "../../models/chat.model.js";

const updateMessagesStatus = async (senderId, receiverId, newStatus) => {
  try {
    const result = await ChatModel.updateMany(
      { senderId, receiverId, status: "sent" },
      { status: newStatus }
    );
    console.log("Updated messages count:", result.nModified);
  } catch (err) {
    console.error("Error updating messages status:", err);
  }
};

export default updateMessagesStatus;

