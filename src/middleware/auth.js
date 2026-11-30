const jwt = require("jsonwebtoken")

// Returns the user id from a JWT, throws if the token is invalid or expired
const verifyToken = (token) => jwt.verify(token, process.env.JWT_SECRET).id

// Requires header: Authorization: Bearer <token>
// Puts the logged-in user's id into req.userId
const auth = (req, res, next) => {
    const header = req.headers.authorization || ""
    const token = header.startsWith("Bearer ") ? header.slice(7) : null

    if (!token) {
        return res.status(401).json({ message: "token kerak, avval login qiling" })
    }

    try {
        req.userId = verifyToken(token)
        next()
    } catch {
        return res.status(401).json({ message: "token yaroqsiz yoki muddati tugagan" })
    }
}

auth.verifyToken = verifyToken // reused by Socket.IO (src/socket.js)

module.exports = auth
