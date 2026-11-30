const express = require("express")
const router = express.Router()
const auth = require("../middleware/auth")
const storyUpload = require("../middleware/storyUpload")
const c = require("../controllers/storyController")

// public, so it works in <video src="..."> (also for archived stories)
router.get("/:id/video", c.streamStoryVideo)

router.use(auth)

router.get("/", c.getStoriesFeed)
router.post("/", storyUpload, c.createStory)
router.post("/repost/:postId", c.repostToStory)
router.post("/repost-reel/:reelId", c.repostReelToStory)

// archive and highlights - keep before "/:id" routes
router.get("/archive", c.getArchive)
router.get("/archive/:id/image", c.getArchiveImage)
router.get("/highlights", c.getHighlights)
router.post("/highlights", c.createHighlight)
router.post("/highlights/:id/stories", c.addHighlightStories)
router.delete("/highlights/:id", c.deleteHighlight)

router.get("/user/:userId", c.getUserStories)
router.post("/:id/view", c.viewStory)
router.get("/:id/viewers", c.getViewers)
router.delete("/:id", c.deleteStory)

module.exports = router
