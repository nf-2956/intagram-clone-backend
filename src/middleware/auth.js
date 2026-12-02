const jwt = require("jsonwebtoken")
const userModel = require("../model/userModel")

// Returns the user id from a JWT, throws if the token is invalid or expired
const verifyToken = (token) => jwt.verify(token, process.env.JWT_SECRET).id

// Requires header: Authorization: Bearer <token>
// Puts the logged-in user's id into req.userId
const auth = async (req, res, next) => {
    const header = req.headers.authorization || ""
    const token = header.startsWith("Bearer ") ? header.slice(7) : null

    if (!token) {
        return res.status(401).json({ message: "token kerak, avval login qiling" })
    }

    let userId
    try {
        userId = verifyToken(token)
    } catch {
        return res.status(401).json({ message: "token yaroqsiz yoki muddati tugagan" })
    }

    // A valid token can outlive its account (e.g. users were deleted): treat it as logged out
    if (!(await userModel.exists({ _id: userId }))) {
        return res.status(401).json({ message: "akkaunt topilmadi, qaytadan login qiling" })
    }

    req.userId = userId
    next()
}

auth.verifyToken = verifyToken // reused by Socket.IO (src/socket.js)

module.exports = auth
