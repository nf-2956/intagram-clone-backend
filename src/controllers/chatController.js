const chat = require("../utils/chatService")

// GET /chats  - my conversations, newest first
const getConversations = async (req, res) => {
    res.json({ conversations: await chat.listConversations(req.userId) })
}

// POST /chats  { userId }  - finds or creates a conversation
const createConversation = async (req, res) => {
    res.json({ conversation: await chat.openConversation(req.userId, req.body?.userId) })
}

// GET /chats/unread-count  - all unread messages addressed to me
const getUnreadCount = async (req, res) => {
    res.json({ count: await chat.totalUnread(req.userId) })
}

// GET /chats/:id/messages?before=<ISO date>&limit=30  - oldest first
const getMessages = async (req, res) => {
    res.json(await chat.getMessages(req.params.id, req.userId, req.query))
}

// POST /chats/:id/messages  { text }  - same as socket "message:send"
const sendMessage = async (req, res) => {
    const message = await chat.sendMessage(req.params.id, req.userId, req.body?.text)
    res.status(201).json({ message })
}

// PATCH /chats/:id/read
const markRead = async (req, res) => {
    await chat.markRead(req.params.id, req.userId)
    res.json({ ok: true })
}

module.exports = { getConversations, createConversation, getUnreadCount, getMessages, sendMessage, markRead }
