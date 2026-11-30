const mongoose = require("mongoose")

const DAY = 24 * 60 * 60 * 1000

const storyModel = new mongoose.Schema({
    author: { type: mongoose.Schema.Types.ObjectId, ref: "InstaUser", required: true },
    // "image" - own photo, "video" - own short video, "repost" - someone else's post shared to story,
    // "reel" - a reel shared to story
    type: { type: String, enum: ["image", "video", "repost", "reel"], required: true },
    // "/images/<id>" (for repost: the post's image); only for image / repost
    image: { type: String, required: function () { return this.type === "image" || this.type === "repost" } },
    video: { type: mongoose.Schema.Types.ObjectId, default: null }, // GridFS file id (bucket "stories"), type "video"
    contentType: { type: String }, // video mime type, type "video"
    size: { type: Number }, // video size in bytes, type "video"
    duration: { type: Number, default: null }, // seconds, optional
    post: { type: mongoose.Schema.Types.ObjectId, ref: "InstaPost", default: null },
    reel: { type: mongoose.Schema.Types.ObjectId, ref: "InstaReel", default: null },
    viewers: [{ type: mongoose.Schema.Types.ObjectId, ref: "InstaUser" }],
    // After this time the story leaves the feed but stays in the owner's archive
    expiresAt: { type: Date, default: () => new Date(Date.now() + DAY), index: true },
}, { timestamps: true })

module.exports = mongoose.model("InstaStory", storyModel)
