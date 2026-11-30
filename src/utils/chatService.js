const mongoose = require("mongoose")
const conversationModel = require("../model/conversationModel")
const messageModel = require("../model/messageModel")
const userModel = require("../model/userModel")
const { httpError, isSame, USER_FIELDS, shortUser } = require("./helpers")
const presence = require("./presence")

// chat also needs lastSeen of the other participant
const CHAT_USER_FIELDS = `${USER_FIELDS} lastSeen`

const MAX_TEXT = 1000

const room = (userId) => `user:${userId}`

// Lazy require: socket.js requires this file too
const emitTo = (userId, event, payload) => {
    const io = require("../socket").getIO()
    if (io) io.to(room(userId)).emit(event, payload)
}

const pairKey = (a, b) => [String(a), String(b)].sort().join("_")

const otherId = (conversation, meId) => {
    const other = conversation.participants.find((p) => !isSame(p._id || p, meId))
    return other._id || other
}

const messageOut = (m) => ({
    _id: m._id,
    conversation: m.conversation,
    sender: String(m.sender),
    text: m.text,
    read: m.read,
    createdAt: m.createdAt,
})

const lastMessageOut = (lm) => lm && lm.text != null
    ? { text: lm.text, sender: lm.sender, createdAt: lm.createdAt }
    : null

// Unread messages addressed to me, per conversation id
const unreadCounts = async (conversationIds, meId) => {
    const rows = await messageModel.aggregate([
        {
            $match: {
                conversation: { $in: conversationIds.map((id) => new mongoose.Types.ObjectId(String(id))) },
                sender: { $ne: new mongoose.Types.ObjectId(String(meId)) },
                read: false,
            },
        },
        { $group: { _id: "$conversation", count: { $sum: 1 } } },
    ])
    return new Map(rows.map((r) => [String(r._id), r.count]))
}

// List-item shape; conversation.participants must be populated with CHAT_USER_FIELDS
const conversationOut = (conversation, meId, unreadCount = 0) => {
    const other = conversation.participants.find((p) => !isSame(p._id, meId))
    return {
        _id: conversation._id,
        user: { ...shortUser(other), online: presence.isOnline(other._id), lastSeen: other.lastSeen || null },
        lastMessage: lastMessageOut(conversation.lastMessage),
        unreadCount,
        updatedAt: conversation.updatedAt,
    }
}

// One conversation as seen by meId (with its unread counter)
const conversationFor = async (conversation, meId) => {
    const counts = await unreadCounts([conversation._id], meId)
    return conversationOut(conversation, meId, counts.get(String(conversation._id)) || 0)
}

// Loads a conversation and checks that meId is in it
const getOwnConversation = async (conversationId, meId) => {
    if (!mongoose.isValidObjectId(conversationId)) throw httpError(400, "noto'g'ri id")
    const conversation = await conversationModel.findById(conversationId).populate("participants", CHAT_USER_FIELDS)
    if (!conversation) throw httpError(404, "suhbat topilmadi")
    if (!conversation.participants.some((p) => isSame(p._id, meId))) throw httpError(403, "bu suhbat sizniki emas")
    if (conversation.participants.length !== 2) throw httpError(404, "suhbatdosh topilmadi")
    return conversation
}

const listConversations = async (meId) => {
    const conversations = await conversationModel
        .find({ participants: meId })
        .sort({ updatedAt: -1 })
        .populate("participants", CHAT_USER_FIELDS)
    const counts = await unreadCounts(conversations.map((c) => c._id), meId)
    return conversations
        // skip chats whose other user was deleted
        .filter((c) => c.participants.length === 2)
        .map((c) => conversationOut(c, meId, counts.get(String(c._id)) || 0))
}

// Finds the chat with userId or creates it
const openConversation = async (meId, userId) => {
    if (!userId || !mongoose.isValidObjectId(userId)) throw httpError(400, "userId noto'g'ri")
    if (isSame(userId, meId)) throw httpError(400, "o'zingiz bilan suhbat ochib bo'lmaydi")
    if (!(await userModel.exists({ _id: userId }))) throw httpError(404, "user topilmadi")

    const conversation = await conversationModel.findOneAndUpdate(
        { pairKey: pairKey(meId, userId) },
        { $setOnInsert: { participants: [meId, userId], lastMessage: null } },
        { upsert: true, returnDocument: "after" },
    ).populate("participants", CHAT_USER_FIELDS)
    return conversationFor(conversation, meId)
}

const totalUnread = async (meId) => {
    const ids = await conversationModel.find({ participants: meId }).distinct("_id")
    if (ids.length === 0) return 0
    return messageModel.countDocuments({ conversation: { $in: ids }, sender: { $ne: meId }, read: false })
}

// Page of history: the `limit` newest messages older than `before`, returned oldest first
const getMessages = async (conversationId, meId, { before, limit }) => {
    await getOwnConversation(conversationId, meId)
    const size = Math.min(100, Math.max(1, parseInt(limit) || 30))
    const filter = { conversation: conversationId }
    if (before) {
        const date = new Date(before)
        if (Number.isNaN(date.getTime())) throw httpError(400, "before noto'g'ri sana")
        filter.createdAt = { $lt: date }
    }
    const rows = await messageModel.find(filter).sort({ createdAt: -1, _id: -1 }).limit(size + 1)
    const hasMore = rows.length > size
    return { messages: rows.slice(0, size).reverse().map(messageOut), hasMore }
}

// Saves a message, updates the chat and emits "message:new" to both participants
const sendMessage = async (conversationId, meId, rawText) => {
    const text = typeof rawText === "string" ? rawText.trim() : ""
    if (!text) throw httpError(400, "xabar bo'sh bo'lmasin")
    if (text.length > MAX_TEXT) throw httpError(400, "xabar 1000 belgidan oshmasin")

    const conversation = await getOwnConversation(conversationId, meId)
    const message = await messageModel.create({ conversation: conversation._id, sender: meId, text })

    conversation.lastMessage = { text, sender: meId, createdAt: message.createdAt }
    conversation.updatedAt = message.createdAt
    await conversation.save()

    const out = messageOut(message)
    const recipientId = otherId(conversation, meId)
    for (const userId of [meId, recipientId]) {
        emitTo(userId, "message:new", {
            conversationId: String(conversation._id),
            message: out,
            conversation: await conversationFor(conversation, userId),
        })
    }
    return out
}

// Marks the other user's messages as read and tells them
const markRead = async (conversationId, meId) => {
    const conversation = await getOwnConversation(conversationId, meId)
    const senderId = otherId(conversation, meId)
    await messageModel.updateMany({ conversation: conversation._id, sender: senderId, read: false }, { read: true })
    emitTo(senderId, "chat:read", { conversationId: String(conversation._id), readerId: String(meId) })
}

// "typing..." goes only to the other participant
const typing = async (conversationId, meId) => {
    const conversation = await getOwnConversation(conversationId, meId)
    emitTo(otherId(conversation, meId), "typing", { conversationId: String(conversation._id), userId: String(meId) })
}

module.exports = {
    room, listConversations, openConversation, totalUnread, getMessages, sendMessage, markRead, typing,
}
