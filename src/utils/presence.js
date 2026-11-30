// Who is online right now: user id -> number of open sockets (several tabs = several sockets).
// Lives in memory, so it resets when the server restarts (everyone reconnects anyway).
const sockets = new Map()

// returns true when this is the user's first socket (they just came online)
const connect = (userId) => {
    const count = (sockets.get(userId) || 0) + 1
    sockets.set(userId, count)
    return count === 1
}

// returns true when this was the user's last socket (they just went offline)
const disconnect = (userId) => {
    const count = (sockets.get(userId) || 1) - 1
    if (count <= 0) {
        sockets.delete(userId)
        return true
    }
    sockets.set(userId, count)
    return false
}

const isOnline = (userId) => sockets.has(String(userId))

module.exports = { connect, disconnect, isOnline }
