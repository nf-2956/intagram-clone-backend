require("dotenv").config();
const http = require("http")
const express = require("express")
const cors = require("cors")
const ConnectDb = require("./config/db")
const errorHandler = require("./middleware/errorHandler")
const { initSocket } = require("./socket")
const PORT = process.env.PORT || 8000
const app = express()

if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    console.log(".env da MONGO_URI va JWT_SECRET bo'lishi shart (.env.example ga qarang)");
    process.exit(1);
}

app.use(express.json())
app.use(cors())

ConnectDb()

app.get("/health", (req, res) => res.json({ ok: true }))

app.use("/user", require("./router/userRouter"))
app.use("/posts", require("./router/postRouter"))
app.use("/stories", require("./router/storyRouter"))
app.use("/notifications", require("./router/notificationRouter"))
app.use("/images", require("./router/imageRouter"))
app.use("/reels", require("./router/reelRouter"))
app.use("/chats", require("./router/chatRouter"))

app.use((req, res) => res.status(404).json({ message: "bunday yo'l yo'q" }))
app.use(errorHandler)

// one HTTP server for Express and Socket.IO (real-time chat)
const server = http.createServer(app)
initSocket(server)

server.listen(PORT, () => {
    console.log(`http://localhost:${PORT}`);
})
