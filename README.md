# Instagram clone — backend (nf-2956)

Express 5 + MongoDB (mongoose). Rasmlar MongoDB ichida saqlanadi (`images` kolleksiyasi), shuning uchun deploy'dan keyin ham yo'qolmaydi.

## Ishga tushirish

```bash
npm install
cp .env.example .env   # MONGO_URI va JWT_SECRET ni to'ldiring (ustozdan so'rang)
npm run dev            # http://localhost:8000
```

`.env` git'ga tushmaydi — unga parol yoziladi, hech kimga ko'rsatmang.

## Umumiy qoidalar

- **Token.** `register` va `login` javobida `token` keladi. Boshqa hamma so'rovga sarlavha qo'shiladi:
  `Authorization: Bearer <token>`. Token 7 kun yaroqli. Tokensiz so'rov → `401`.
- **Rasm yuklash** — `multipart/form-data` (`FormData`), JSON emas. Fayl maydoni nomi: post va istoriyada `image`,
  profilda `avatar`. Faqat rasm, 5 MB gacha.
- **Rasm manzili** javobda `"/images/<id>"` ko'rinishida keladi. Ko'rsatish uchun oldiga backend manzilini qo'shing:
  `<img src={"http://localhost:8000" + post.image} />`. Bu yo'l tokensiz ishlaydi.
- **Xato** bo'lsa javob har doim `{ "message": "..." }` — shu matnni foydalanuvchiga ko'rsating.

## Auth va user — `/user`

| Metod | Yo'l | Body | Javob |
|---|---|---|---|
| POST | `/user/register` | `{ username, email, password }` | `{ user, token }` |
| POST | `/user/login` | `{ email, password }` | `{ user, token }` |
| GET | `/user/me` | — | `{ user }` |
| PATCH | `/user/me` | FormData: `fullName`, `bio`, `avatar` (fayl) — hammasi ixtiyoriy | `{ user }` |
| PATCH | `/user/me/note` | `{ text }` — 60 belgigacha, bo'sh matn zametkani olib tashlaydi | `{ user }` (`user.note = { text, expiresAt }`, 24 soat) |
| GET | `/user/search?q=ali` | — | `{ users: [{ _id, username, fullName, avatar, followersCount, isFollowing }] }` |
| GET | `/user/:username` | — | `{ user: { _id, username, fullName, bio, avatar, postsCount, followersCount, followingCount, isFollowing, isMe, note: { text, expiresAt } \| null } }` |
| GET | `/user/:username/posts` | — | `{ posts: [Post] }` |
| GET | `/user/:username/followers` | — | `{ users: [{ _id, username, fullName, avatar }] }` |
| GET | `/user/:username/following` | — | `{ users: [...] }` |
| POST | `/user/:id/follow` | — | `{ isFollowing, followersCount }` (bosilsa kuzatadi, yana bosilsa bekor qiladi) |
| GET | `/user/users` | — | `{ users }` (hamma userlar, tokensiz) |

## Publikatsiya — `/posts`

**Post** ko'rinishi:

```json
{
  "_id": "...",
  "image": "/images/...",
  "caption": "Salom",
  "author": { "_id": "...", "username": "ali", "fullName": "", "avatar": "" },
  "likesCount": 3,
  "isLiked": true,
  "commentsCount": 2,
  "createdAt": "2026-11-25T12:00:00.000Z"
}
```

| Metod | Yo'l | Body | Javob |
|---|---|---|---|
| POST | `/posts` | FormData: `image` (fayl, majburiy), `caption` | `{ post }` |
| GET | `/posts?page=1&limit=10` | — | `{ posts: [Post], page, hasMore }` (lenta, yangisi birinchi) |
| GET | `/posts/:id` | — | `{ post }` |
| DELETE | `/posts/:id` | — | faqat muallif |
| POST | `/posts/:id/like` | — | `{ isLiked, likesCount }` (like / unlike) |
| GET | `/posts/:id/comments` | — | `{ comments: [{ _id, text, author, createdAt }] }` |
| POST | `/posts/:id/comments` | `{ text }` | `{ comment }` |
| DELETE | `/posts/:id/comments/:commentId` | — | izoh yoki post muallifi |

## Istoriya — `/stories`

Istoriya 24 soatdan keyin lentadan yo'qoladi, lekin egasining arxivida qoladi (o'chirilmaguncha). To'rt turi bor:
`image` (o'z rasmi), `video` (o'z videosi), `repost` (boshqaning postini istoriyada reklama qilish — `post.author` o'sha
post egasi) va `reel` (reelni istoriyaga ulashish — `reel.author` reel egasi).

**Story** ko'rinishi: `{ _id, type, mediaType, image, video, duration, post: { _id, author } | null, reel: { _id, author } | null,
viewed, viewersCount, createdAt, expiresAt }` (`viewersCount` faqat o'z istoriyangizda keladi).

- `mediaType`: `"image"` (`image`, `repost`) yoki `"video"` (`video`, `reel`).
- `image` — faqat `image`/`repost` turida; video turlarida yo'q.
- `video` — video yo'li yoki `null`: o'z videosi uchun `"/stories/<storyId>/video"`, reel uchun `"/reels/<reelId>/video"`.
  `<video src={API_URL + story.video}>` (tokensiz).
- `duration` — video uzunligi (soniya) yoki `null`.

| Metod | Yo'l | Body | Javob |
|---|---|---|---|
| GET | `/stories` | — | `{ groups: [{ user, stories: [Story], allViewed }] }` — story bar uchun, o'zingizniki birinchi |
| POST | `/stories` | FormData: `image` (rasm, 5 MB) **yoki** `video` (mp4/webm/mov, 15 MB) + ixtiyoriy `duration` (soniya, 30 dan oshmasin); ixtiyoriy `highlightId` (bor highlight'ga) yoki `highlightName` (yangi highlight) | `{ story, highlight \| null }` — aynan bittasi (`image` yoki `video`) bo'lishi shart, aks holda `400`; `duration > 30` → `400` |
| POST | `/stories/repost/:postId` | — | `{ story }` |
| POST | `/stories/repost-reel/:reelId` | — | `201 { story }` (`type: "reel"`), reel egasiga bildirishnoma |
| GET | `/stories/:id/video` | — | video fayli (tokensiz, `Range` qo'llanadi; arxivdagi istoriya uchun ham ishlaydi) |
| GET | `/stories/user/:userId` | — | `{ stories: [Story] }` |
| POST | `/stories/:id/view` | — | `{ viewed: true }` — istoriya ochilganda chaqiring |
| GET | `/stories/:id/viewers` | — | `{ viewers: [user] }` — faqat egasi |
| DELETE | `/stories/:id` | — | faqat egasi; arxivdan ham, highlight'lardan ham o'chadi (o'z videosi GridFS'dan ham o'chadi) |

### Arxiv va highlight (Aktualniy)

**Highlight** ko'rinishi: `{ _id, name, storyIds: [id], createdAt }`.

| Metod | Yo'l | Body | Javob |
|---|---|---|---|
| GET | `/stories/archive` | — | `{ stories: [Story] }` — o'z istoriyalaringiz, eskilari ham, yangisi birinchi |
| GET | `/stories/archive/:id/image` | — | rasm fayli; token kerak (`fetch` + `blob`). Egasi yoki istoriya highlight'da bo'lsa hamma. Video istoriyada `400` — `story.video` dan foydalaning |
| GET | `/stories/highlights` | `?username=ali` ixtiyoriy | `{ highlights: [Highlight] }` — username bo'lmasa o'zingizniki |
| POST | `/stories/highlights` | `{ name, storyIds }` | `{ highlight }` |
| POST | `/stories/highlights/:id/stories` | `{ storyIds }` | `{ highlight }` — bor highlight'ga qo'shish |
| DELETE | `/stories/highlights/:id` | — | highlight o'chadi, istoriyalar arxivda qoladi |

## Bildirishnoma — `/notifications`

Like, izoh, follow va repost bo'lganda avtomatik yaratiladi (o'zingizning harakatingizga yaratilmaydi). Reel'lar uchun ham:
reel like (faqat like bosilganda), reel izohi, reel'ni profilga repost va reel'ni istoriyaga repost.

| Metod | Yo'l | Javob |
|---|---|---|
| GET | `/notifications` | `{ notifications: [{ _id, type, sender, post: { _id, image } \| null, reel: { _id } \| null, text, read, createdAt }] }` |
| GET | `/notifications/unread-count` | `{ count }` — qizil belgi uchun |
| PATCH | `/notifications/read-all` | hammasini o'qilgan qilish |
| PATCH | `/notifications/:id/read` | bittasini o'qilgan qilish |

`type`: `like` | `comment` (`text` — izoh matni) | `follow` | `repost`.

## Reels — `/reels`

Video MongoDB GridFS'da saqlanadi (`reels.files`, `reels.chunks`). Chegara: **15 MB**, mp4 / webm / mov
(Atlas bepul tarifida jami 512 MB joy bor).

**Reel** ko'rinishi: `{ _id, videoUrl, caption, author, isFollowingAuthor, isMine, likesCount, isLiked, savesCount,
isSaved, repostsCount, isReposted, commentsCount, createdAt }`. Video: `<video src={API_URL + reel.videoUrl}>`.

| Metod | Yo'l | Body | Javob |
|---|---|---|---|
| GET | `/reels?page=1&limit=10` | — | `{ reels: [Reel], page, hasMore }` — yangisi birinchi |
| POST | `/reels` | FormData: `video` (fayl), `caption` | `{ reel }` |
| GET | `/reels/:id` | — | `{ reel }` |
| GET | `/reels/:id/video` | — | video fayli (tokensiz, `Range` qo'llanadi — orqaga/oldinga surish ishlaydi) |
| DELETE | `/reels/:id` | — | faqat egasi; video va izohlar ham o'chadi |
| POST | `/reels/:id/like` | — | `{ isLiked, likesCount }` |
| POST | `/reels/:id/save` | — | `{ isSaved, savesCount }` |
| POST | `/reels/:id/repost` | — | `{ isReposted, repostsCount }` — profildagi "Repostlar"ga qo'shadi |
| GET | `/reels/:id/comments` | — | `{ comments: [{ _id, text, author, createdAt }] }` |
| POST | `/reels/:id/comments` | `{ text }` | `{ comment, commentsCount }` |
| DELETE | `/reels/:id/comments/:commentId` | — | izoh egasi yoki reel egasi |
| GET | `/reels/user/:username?type=own` | `type`: `own` \| `saved` \| `reposts` | `{ reels: [Reel] }` — `saved` faqat o'zingizniki |

Like/save/repost bosilsa yoqadi, yana bosilsa bekor qiladi.

## Chat — `/chats`

Ikki kishi o'rtasidagi yozishma. Hammasi token bilan. Xabar matni 1–1000 belgi.

**Conversation** ko'rinishi: `{ _id, user: { _id, username, fullName, avatar, online, lastSeen }, lastMessage: { text, sender, createdAt } | null, unreadCount, updatedAt }`
(`online` — hozir saytda ochiqmi, `lastSeen` — oxirgi marta qachon chiqib ketgan, sana yoki `null`)
(`user` — suhbatdosh, `unreadCount` — sizga kelgan o'qilmagan xabarlar).

**Message** ko'rinishi: `{ _id, conversation, sender, text, read, createdAt }` (`sender` — user id satri).

| Metod | Yo'l | Body | Javob |
|---|---|---|---|
| GET | `/chats` | — | `{ conversations: [Conversation] }` — yangisi birinchi |
| POST | `/chats` | `{ userId }` | `{ conversation }` — bor bo'lsa o'shani, bo'lmasa yangisini qaytaradi. O'zingiz → `400`, user yo'q → `404` |
| GET | `/chats/unread-count` | — | `{ count }` — sizga kelgan jami o'qilmagan xabarlar |
| GET | `/chats/:id/messages?before=<ISO sana>&limit=30` | — | `{ messages: [Message], hasMore }` — `before` dan oldingi eng yangi `limit` ta xabar, **eskisi birinchi**. Oldingi sahifa uchun `before = messages[0].createdAt`. Ishtirokchi bo'lmasangiz `403` |
| POST | `/chats/:id/messages` | `{ text }` | `201 { message }` — socket `message:send` bilan bir xil (`message:new` yuboriladi) |
| PATCH | `/chats/:id/read` | — | `{ ok: true }` — suhbatdoshning xabarlarini o'qilgan qiladi, unga `chat:read` boradi |

### Chat (Socket.IO)

Real vaqt uchun Socket.IO v4 (o'sha manzil va port). Ulanishda token beriladi, noto'g'ri token bo'lsa `connect_error`.

```js
import { io } from "socket.io-client"

const socket = io(API_URL, { auth: { token } })
socket.on("connect_error", (err) => console.log(err.message))

socket.on("message:new", ({ conversationId, message, conversation }) => { /* ... */ })
socket.on("typing", ({ conversationId, userId }) => { /* ... */ })
socket.on("chat:read", ({ conversationId, readerId }) => { /* ... */ })

socket.emit("message:send", { conversationId, text }, (res) => {
  if (res.error) alert(res.error)
  else console.log(res.message)
})
socket.emit("typing", { conversationId })
```

| Yo'nalish | Event | Ma'lumot |
|---|---|---|
| client → server | `message:send` | `{ conversationId, text }` + ack → `{ message }` yoki `{ error }` |
| client → server | `typing` | `{ conversationId }` |
| server → client | `message:new` | `{ conversationId, message, conversation }` — ikkala ishtirokchiga; `conversation` har biriga o'z nuqtai nazaridan (Conversation ko'rinishi) |
| server → client | `typing` | `{ conversationId, userId }` — faqat suhbatdoshga |
| server → client | `chat:read` | `{ conversationId, readerId }` — faqat suhbatdoshga |
| server → client | `presence` | `{ userId, online, lastSeen }` — hammaga; foydalanuvchi birinchi tab'ni ochganda `online: true`, oxirgisini yopganda `online: false` |

## Rasm — `/images`

| Metod | Yo'l | Javob |
|---|---|---|
| GET | `/images/:id` | rasm fayli (tokensiz) |
