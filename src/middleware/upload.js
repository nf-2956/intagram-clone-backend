const multer = require("multer")

const MAX_SIZE = 5 * 1024 * 1024 // 5 MB
// Only formats every browser can show (iPhone HEIC is not one of them)
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]
const IMAGE_ERROR = "faqat JPG, PNG, WEBP yoki GIF rasm yuklash mumkin (iPhone HEIC brauzerda ochilmaydi)"

// Keeps the file in memory (req.file.buffer); it is then saved into MongoDB
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_SIZE },
    fileFilter: (req, file, cb) => {
        if (!IMAGE_TYPES.includes(file.mimetype)) {
            const err = new Error(IMAGE_ERROR)
            err.status = 400
            return cb(err)
        }
        cb(null, true)
    },
})

module.exports = upload
module.exports.IMAGE_TYPES = IMAGE_TYPES
module.exports.IMAGE_ERROR = IMAGE_ERROR
