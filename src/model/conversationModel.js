const mongoose = require("mongoose")

// One-to-one chat between exactly two users
const conversationModel = new mongoose.Schema({
    participants: {
        type: [{ type: mongoose.Schema.Types.ObjectId, ref: "InstaUser" }],
        validate: { validator: (v) => v.length === 2, message: "suhbatda aynan 2 ta ishtirokchi bo'ladi" },
        required: true,
    },
    // sorted "<idA>_<idB>" - guarantees one conversation per pair of users
    pairKey: { type: String, required: true, unique: true },
    // copy of the newest message, for the chat list
    lastMessage: {
        type: new mongoose.Schema({
            text: String,
            sender: { type: mongoose.Schema.Types.ObjectId, ref: "InstaUser" },
            createdAt: Date,
        }, { _id: false }),
        default: null,
    },
}, { timestamps: true })

// "my chats, newest first"
conversationModel.index({ participants: 1, updatedAt: -1 })

module.exports = mongoose.model("InstaConversation", conversationModel)
