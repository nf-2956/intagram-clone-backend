const mongoose = require("mongoose")

// GridFS bucket: collections "<name>.files" and "<name>.chunks"
const bucket = (bucketName) => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName })

// Saves an uploaded file (req.file / req.files.x[0]) into a bucket and returns its GridFS id
const saveToBucket = async (bucketName, file, ownerId) => {
    const upload = bucket(bucketName).openUploadStream(file.originalname || bucketName, {
        metadata: { owner: ownerId, contentType: file.mimetype },
    })
    await new Promise((resolve, reject) => {
        upload.once("finish", resolve)
        upload.once("error", reject)
        upload.end(file.buffer)
    })
    return upload.id
}

// Removes a file from a bucket, ignoring "file not found"
const deleteFromBucket = (bucketName, fileId) => bucket(bucketName).delete(fileId).catch(() => {})

// Streams a GridFS file with Range support (seeking in <video>)
const streamFile = (req, res, { bucketName, fileId, size, contentType }) => {
    res.set("Content-Type", contentType)
    res.set("Accept-Ranges", "bytes")
    res.set("Cache-Control", "public, max-age=31536000, immutable")

    let start = 0
    let end = size - 1
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "")
    if (range) {
        if (range[1]) {
            start = Number(range[1])
            if (range[2]) end = Math.min(Number(range[2]), size - 1)
        } else if (range[2]) {
            start = Math.max(0, size - Number(range[2])) // "bytes=-500" = last 500 bytes
        }
        if (start > end || start >= size) {
            res.set("Content-Range", `bytes */${size}`)
            return res.status(416).end()
        }
        res.status(206)
        res.set("Content-Range", `bytes ${start}-${end}/${size}`)
    }
    res.set("Content-Length", String(end - start + 1))

    const stream = bucket(bucketName).openDownloadStream(fileId, { start, end: end + 1 })
    stream.on("error", () => res.destroy())
    stream.pipe(res)
}

module.exports = { bucket, saveToBucket, deleteFromBucket, streamFile }
