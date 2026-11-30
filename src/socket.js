const { Server } = require("socket.io")
const { verifyToken } = require("./middleware/auth")
const chat = require("./utils/chatService")
const presence = require("./utils/presence")
const userModel = require("./model/userModel")

let io = null

// Socket.IO for real-time chat. Client: io(API_URL, { auth: { token } })
const initSocket = (server) => {
    io = new Server(server, { cors: { origin: "*" } })

    // same JWT check as the REST auth middleware
    io.use((socket, next) => {
        const token = socket.handshake.auth?.token
        if (!token) return next(new Error("token kerak, avval login qiling"))
        try {
            socket.userId = String(verifyToken(token))
            next()
        } catch {
            next(new Error("token yaroqsiz yoki muddati tugagan"))
        }
    })

    io.on("connection", (socket) => {
        socket.join(chat.room(socket.userId))

        // online / offline: broadcast only when the first tab opens or the last one closes
        if (presence.connect(socket.userId)) {
            io.emit("presence", { userId: socket.userId, online: true, lastSeen: null })
        }
        socket.on("disconnect", async () => {
            if (!presence.disconnect(socket.userId)) return
            const lastSeen = new Date()
            io.emit("presence", { userId: socket.userId, online: false, lastSeen })
            await userModel.updateOne({ _id: socket.userId }, { lastSeen }).catch(() => {})
        })

        // { conversationId, text }, ack -> { message } | { error }
        socket.on("message:send", async (data, ack) => {
            const reply = typeof ack === "function" ? ack : () => {}
            try {
                const message = await chat.sendMessage(data?.conversationId, socket.userId, data?.text)
                reply({ message })
            } catch (err) {
                reply({ error: err.status ? err.message : "server xatosi" })
            }
        })

        // { conversationId }
        socket.on("typing", async (data) => {
            try {
                await chat.typing(data?.conversationId, socket.userId)
            } catch {
                // ignore bad typing events
            }
        })
    })

    return io
}

const getIO = () => io

module.exports = { initSocket, getIO }
