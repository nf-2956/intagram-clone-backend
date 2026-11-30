const { IMAGE_TYPES, IMAGE_ERROR } = require("./upload")
const multer = require("multer")

const MAX_SIZE = 15 * 1024 * 1024 // 15 MB (videos); images are checked to 5 MB in the controller
const VIDEO_TYPES = { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" }

const badRequest = (message) => {
    const err = new Error(message)
    err.status = 400
    return err
}

// Story upload: field "image" (photo) OR field "video" (mp4/webm/mov)
const storyUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_SIZE },
    fileFilter: (req, file, cb) => {
        if (file.fieldname === "image") {
            if (!IMAGE_TYPES.includes(file.mimetype)) return cb(badRequest(IMAGE_ERROR))
            return cb(null, true)
        }
        // some clients send "application/octet-stream" - then trust the extension
        const ext = (file.originalname || "").split(".").pop().toLowerCase()
        if (file.mimetype === "application/octet-stream" && VIDEO_TYPES[ext]) file.mimetype = VIDEO_TYPES[ext]
        if (!Object.values(VIDEO_TYPES).includes(file.mimetype)) {
            return cb(badRequest("faqat video yuklash mumkin (mp4, webm, mov)"))
        }
        cb(null, true)
    },
}).fields([{ name: "image", maxCount: 1 }, { name: "video", maxCount: 1 }])

module.exports = storyUpload
