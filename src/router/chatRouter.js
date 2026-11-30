const express = require("express")
const router = express.Router()
const auth = require("../middleware/auth")
const c = require("../controllers/chatController")

router.use(auth)

router.get("/", c.getConversations)
router.post("/", c.createConversation)
router.get("/unread-count", c.getUnreadCount) // keep before "/:id" routes
router.get("/:id/messages", c.getMessages)
router.post("/:id/messages", c.sendMessage)
router.patch("/:id/read", c.markRead)

module.exports = router
