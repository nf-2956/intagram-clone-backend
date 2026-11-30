const mongoose = require("mongoose")

const messageModel = new mongoose.Schema({
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: "InstaConversation", required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "InstaUser", required: true },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 1000 },
    read: { type: Boolean, default: false },
}, { timestamps: true })

// history pages: newest first inside one conversation
messageModel.index({ conversation: 1, createdAt: -1 })
// unread counters
messageModel.index({ conversation: 1, read: 1, sender: 1 })

module.exports = mongoose.model("InstaMessage", messageModel)
