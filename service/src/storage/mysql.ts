import type {
  AdvancedConfig,
  BuiltInPrompt,
  ChatOptions,
  Config,
  GiftCard,
  KeyConfig,
  SearchResult,
  UsageResponse,
  UserPrompt,
} from './model'
import * as process from 'node:process'
import * as dotenv from 'dotenv'

import mysql from 'mysql2/promise'
import { md5 } from '../utils/security'
import { getCacheConfig } from './config'
import { ChatInfo, ChatRoom, ChatUsage, Status, UserConfig, UserInfo, UserRole } from './model'

dotenv.config()

const pool = mysql.createPool({
  host: '127.0.0.1',
  port: 3306,
  user: 'root',
  password: process.env.DB_PASSWORD || '8200506',
  database: 'my_chatgpt_web_gemini',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
})

pool.getConnection()
  .then((connection) => {
    globalThis.console.log('Successfully connected to the MySQL database.')
    connection.release()
  })
  .catch((error) => {
    globalThis.console.error('Error connecting to the MySQL database:', error)
    process.exit(1)
  })

export default pool

// 获取、比对兑换券号码
export async function getAmtByCardNo(redeemCardNo: string) {
  globalThis.console.log(`Getting amount by card number: ${redeemCardNo}`)
  const [rows] = await pool.execute('SELECT * FROM `gift_cards` WHERE `cardno` = ?', [redeemCardNo.trim()])
  const result: any = rows
  return result[0] as GiftCard
}

// 兑换后更新兑换券信息
export async function updateGiftCard(redeemCardNo: string, userId: string) {
  globalThis.console.log(`Updating gift card: ${redeemCardNo} for user: ${userId}`)
  const [result] = await pool.execute('UPDATE `gift_cards` SET `redeemed` = 1, `redeemed_date` = ?, `redeemed_by` = ? WHERE `cardno` = ?', [new Date().toLocaleString(), userId, redeemCardNo.trim()])
  const r: any = result
  return r.affectedRows > 0
}
// 使用对话后更新用户额度
export async function updateAmountMinusOne(userId: string) {
  globalThis.console.log(`Updating amount minus one for user: ${userId}`)
  const [result] = await pool.execute('UPDATE `users` SET `useAmount` = `useAmount` - 1 WHERE `id` = ?', [userId])
  const r: any = result
  return r.affectedRows > 0
}

// update giftcards database
export async function updateGiftCards(data: GiftCard[], overRide = true) {
  globalThis.console.log(`Updating gift cards with override: ${overRide}`)
  if (overRide) {
    await pool.execute('TRUNCATE TABLE `gift_cards`')
  }
  const values = data.map(card => [card.cardno, card.amount, card.redeemed, card.redeemed_by, card.redeemed_date])
  const [result] = await pool.query('INSERT INTO `gift_cards` (`cardno`, `amount`, `redeemed`, `redeemed_by`, `redeemed_date`) VALUES ?', [values])
  return result
}

export async function insertChat(uuid: number, text: string, images: string[], roomId: number, model: string, options?: ChatOptions) {
  globalThis.console.log(`Inserting chat for room: ${roomId}`)
  const chatInfo = new ChatInfo(roomId, uuid, text, images, model, options)
  const [result] = await pool.execute('INSERT INTO `chats` (`roomId`, `model`, `uuid`, `dateTime`, `prompt`, `images`, `options`) VALUES (?, ?, ?, ?, ?, ?, ?)', [chatInfo.roomId, chatInfo.model, chatInfo.uuid, chatInfo.dateTime, chatInfo.prompt, JSON.stringify(chatInfo.images), JSON.stringify(chatInfo.options)])
  const r: any = result
  chatInfo.id = r.insertId
  return chatInfo
}

export async function getChat(roomId: number, uuid: number) {
  globalThis.console.log(`Getting chat for room: ${roomId} and uuid: ${uuid}`)
  const [rows] = await pool.execute('SELECT * FROM `chats` WHERE `roomId` = ? AND `uuid` = ?', [roomId, uuid])
  const result: any = rows
  return result[0] as ChatInfo
}

export async function getChatByMessageId(messageId: string) {
  globalThis.console.log(`Getting chat by message ID: ${messageId}`)
  const [rows] = await pool.execute('SELECT * FROM `chats` WHERE JSON_EXTRACT(options, "$.messageId") = ?', [messageId])
  const result: any = rows
  return result[0] as ChatInfo
}

export async function updateChat(chatId: string, reasoning: string, response: string, messageId: string, model: string, usage: UsageResponse, previousResponse?: []) {
  globalThis.console.log(`Updating chat for chat ID: ${chatId}`)
  const [result] = await pool.execute('UPDATE `chats` SET `reasoning` = ?, `response` = ?, `model` = ?, `options` = JSON_SET(`options`, "$.messageId", ?, "$.prompt_tokens", ?, "$.completion_tokens", ?, "$.total_tokens", ?, "$.estimated", ?), `previousResponse` = ? WHERE `id` = ?', [reasoning, response, model, messageId, usage?.prompt_tokens, usage?.completion_tokens, usage?.total_tokens, usage?.estimated, JSON.stringify(previousResponse), chatId])
  const r: any = result
  return r.affectedRows > 0
}

export async function updateChatSearchQuery(chatId: string, searchQuery: string) {
  globalThis.console.log(`Updating chat search query for chat ID: ${chatId}`)
  const [result] = await pool.execute('UPDATE `chats` SET `searchQuery` = ? WHERE `id` = ?', [searchQuery, chatId])
  const r: any = result
  return r.affectedRows > 0
}

export async function updateChatSearchResult(chatId: string, searchResults: SearchResult[], searchUsageTime: number) {
  globalThis.console.log(`Updating chat search result for chat ID: ${chatId}`)
  const [result] = await pool.execute('UPDATE `chats` SET `searchResults` = ?, `searchUsageTime` = ? WHERE `id` = ?', [JSON.stringify(searchResults), searchUsageTime, chatId])
  const r: any = result
  return r.affectedRows > 0
}

export async function insertChatUsage(userId: number, roomId: number, chatId: number, messageId: string, model: string, usage: UsageResponse) {
  globalThis.console.log(`Inserting chat usage for user: ${userId}, room: ${roomId}, chat: ${chatId}`)
  const chatUsage = new ChatUsage(userId, roomId, chatId, messageId, model, usage)
  const [result] = await pool.execute('INSERT INTO `chat_usages` (`userId`, `roomId`, `chatId`, `messageId`, `model`, `promptTokens`, `completionTokens`, `totalTokens`, `estimated`, `dateTime`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [chatUsage.userId, chatUsage.roomId, chatUsage.chatId, chatUsage.messageId, chatUsage.model, chatUsage.promptTokens, chatUsage.completionTokens, chatUsage.totalTokens, chatUsage.estimated, chatUsage.dateTime])
  const r: any = result
  chatUsage.id = r.insertId
  return chatUsage
}

export async function createChatRoom(userId: string, title: string, roomId: number, chatModel: string, maxContextCount: number) {
  globalThis.console.log(`Creating chat room for user: ${userId}`)
  if (roomId === undefined || roomId === null) {
    roomId = Date.now()
  }
  const config = await getCacheConfig()
  if (!chatModel) {
    chatModel = config?.siteConfig?.chatModels.split(',')[0]
  }
  if (maxContextCount === undefined) {
    maxContextCount = 10
  }
  const room = new ChatRoom(userId, title, roomId, chatModel, true, maxContextCount, true, false)
  const [result] = await pool.execute('INSERT INTO `chat_rooms` (`userId`, `title`, `roomId`, `chatModel`, `usingContext`, `maxContextCount`, `searchEnabled`, `thinkEnabled`) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [room.userId, room.title, room.roomId, room.chatModel, room.usingContext, room.maxContextCount, room.searchEnabled, room.thinkEnabled])
  const r: any = result
  room.id = r.insertId
  return room
}

export async function renameChatRoom(userId: string, title: string, roomId: number) {
  globalThis.console.log(`Renaming chat room for user: ${userId}, room: ${roomId}`)
  const [result] = await pool.execute('UPDATE `chat_rooms` SET `title` = ? WHERE `userId` = ? AND `roomId` = ?', [title, userId, roomId])
  const r: any = result
  return r.affectedRows > 0
}

export async function deleteChatRoom(userId: string, roomId: number) {
  globalThis.console.log(`Deleting chat room for user: ${userId}, room: ${roomId}`)
  const [result] = await pool.execute('UPDATE `chat_rooms` SET `status` = ? WHERE `roomId` = ? AND `userId` = ?', [Status.Deleted, roomId, userId])
  await clearChat(roomId)
  const r: any = result
  return r.affectedRows > 0
}

export async function updateRoomPrompt(userId: string, roomId: number, prompt: string) {
  globalThis.console.log(`Updating room prompt for user: ${userId}, room: ${roomId}`)
  const [result] = await pool.execute('UPDATE `chat_rooms` SET `prompt` = ? WHERE `userId` = ? AND `roomId` = ?', [prompt, userId, roomId])
  const r: any = result
  return r.affectedRows > 0
}

export async function updateRoomUsingContext(userId: string, roomId: number, using: boolean) {
  globalThis.console.log(`Updating room using context for user: ${userId}, room: ${roomId}`)
  const [result] = await pool.execute('UPDATE `chat_rooms` SET `usingContext` = ? WHERE `userId` = ? AND `roomId` = ?', [using, userId, roomId])
  const r: any = result
  return r.affectedRows > 0
}

export async function updateRoomChatModel(userId: string, roomId: number, chatModel: string) {
  globalThis.console.log(`Updating room chat model for user: ${userId}, room: ${roomId}`)
  const [result] = await pool.execute('UPDATE `chat_rooms` SET `chatModel` = ? WHERE `userId` = ? AND `roomId` = ?', [chatModel, userId, roomId])
  const r: any = result
  return r.affectedRows > 0
}

export async function updateRoomSearchEnabled(userId: string, roomId: number, searchEnabled: boolean) {
  globalThis.console.log(`Updating room search enabled for user: ${userId}, room: ${roomId}`)
  const [result] = await pool.execute('UPDATE `chat_rooms` SET `searchEnabled` = ? WHERE `userId` = ? AND `roomId` = ?', [searchEnabled, userId, roomId])
  const r: any = result
  return r.affectedRows > 0
}

export async function updateRoomThinkEnabled(userId: string, roomId: number, thinkEnabled: boolean) {
  globalThis.console.log(`Updating room think enabled for user: ${userId}, room: ${roomId}`)
  const [result] = await pool.execute('UPDATE `chat_rooms` SET `thinkEnabled` = ? WHERE `userId` = ? AND `roomId` = ?', [thinkEnabled, userId, roomId])
  const r: any = result
  return r.affectedRows > 0
}

export async function updateRoomMaxContextCount(userId: string, roomId: number, maxContextCount: number) {
  globalThis.console.log(`Updating room max context count for user: ${userId}, room: ${roomId}`)
  const [result] = await pool.execute('UPDATE `chat_rooms` SET `maxContextCount` = ? WHERE `userId` = ? AND `roomId` = ?', [maxContextCount, userId, roomId])
  const r: any = result
  return r.affectedRows > 0
}

export async function getChatRooms(userId: string) {
  globalThis.console.log(`Getting chat rooms for user: ${userId}`)
  const [rows] = await pool.execute('SELECT * FROM `chat_rooms` WHERE `userId` = ? AND `status` != ?', [userId, Status.Deleted])
  return rows as ChatRoom[]
}

export async function getChatRoomsCount(userId: string, page: number, size: number) {
  globalThis.console.log(`Getting chat rooms count for user: ${userId}, page: ${page}, size: ${size}`)
  const skip = (page - 1) * size
  const limit = size
  let where = ''
  if (userId) {
    where = `WHERE cr.userId = ${mysql.escape(userId)}`
  }
  const [totalResult] = await pool.execute(`SELECT COUNT(*) as total FROM chat_rooms cr ${where}`)
  const total: any = totalResult

  const sql = `
    SELECT
        cr.userId,
        c.prompt AS title,
        u.name AS username,
        cr.roomId,
        (SELECT COUNT(*) FROM chats WHERE roomId = cr.roomId) AS chatCount,
        c.dateTime
    FROM
        chat_rooms cr
    LEFT JOIN
        (
            SELECT c1.* FROM chats c1
            INNER JOIN (
                SELECT roomId, MAX(dateTime) as max_dateTime
                FROM chats
                GROUP BY roomId
            ) c2 ON c1.roomId = c2.roomId AND c1.dateTime = c2.max_dateTime
        ) c ON cr.roomId = c.roomId
    LEFT JOIN
        users u ON cr.userId = u.id
    ${where}
    ORDER BY
        c.dateTime DESC
    LIMIT ?, ?;
  `
  const [data] = await pool.execute(sql, [skip, limit])
  return { total: total[0].total, data }
}

export async function getChatRoom(userId: string, roomId: number) {
  globalThis.console.log(`Getting chat room for user: ${userId}, room: ${roomId}`)
  const [rows] = await pool.execute('SELECT * FROM `chat_rooms` WHERE `userId` = ? AND `roomId` = ? AND `status` != ?', [userId, roomId, Status.Deleted])
  const result: any = rows
  return result[0] as ChatRoom
}

export async function existsChatRoom(userId: string, roomId: number) {
  globalThis.console.log(`Checking if chat room exists for user: ${userId}, room: ${roomId}`)
  const [rows] = await pool.execute('SELECT * FROM `chat_rooms` WHERE `roomId` = ? AND `userId` = ?', [roomId, userId])
  const result: any = rows
  return !!result[0]
}

export async function deleteAllChatRooms(userId: string) {
  globalThis.console.log(`Deleting all chat rooms for user: ${userId}`)
  await pool.execute('UPDATE `chat_rooms` SET `status` = ? WHERE `userId` = ? AND `status` = ?', [Status.Deleted, userId, Status.Normal])
  await pool.execute('UPDATE `chats` SET `status` = ? WHERE `roomId` IN (SELECT `roomId` FROM `chat_rooms` WHERE `userId` = ?)', [Status.Deleted, userId])
}

export async function getChats(roomId: number, lastId?: number, all?: string): Promise<ChatInfo[]> {
  globalThis.console.log(`Getting chats for room: ${roomId}`)
  if (!lastId)
    lastId = new Date().getTime()
  let where = 'WHERE `roomId` = ? AND `uuid` < ?'
  if (all === null || all === 'undefined' || all === undefined || all.trim().length === 0)
    where += ` AND \`status\` != ${Status.Deleted}`

  const [rows] = await pool.execute(`SELECT * FROM \`chats\` ${where} ORDER BY \`dateTime\` DESC LIMIT 20`, [roomId, lastId])
  const result: any = rows
  return result.reverse() as ChatInfo[]
}

export async function clearChat(roomId: number) {
  globalThis.console.log(`Clearing chat for room: ${roomId}`)
  await pool.execute('UPDATE `chats` SET `status` = ? WHERE `roomId` = ?', [Status.Deleted, roomId])
}

export async function deleteChat(roomId: number, uuid: number, inversion: boolean) {
  globalThis.console.log(`Deleting chat for room: ${roomId}, uuid: ${uuid}`)
  const chat = await getChat(roomId, uuid)
  let newStatus: Status
  if (chat.status === Status.InversionDeleted && !inversion) { /* empty */ }
  else if (chat.status === Status.ResponseDeleted && inversion) { /* empty */ }
  else if (inversion) {
    newStatus = Status.InversionDeleted
  }
  else {
    newStatus = Status.ResponseDeleted
  }
  await pool.execute('UPDATE `chats` SET `status` = ? WHERE `roomId` = ? AND `uuid` = ?', [newStatus, roomId, uuid])
}

export async function createUser(email: string, password: string, roles?: UserRole[], status?: Status, remark?: string, useAmount?: number, limit_switch?: boolean): Promise<UserInfo> {
  globalThis.console.log('Creating user with params:', { email, password, roles, status, remark, useAmount, limit_switch })
  email = email.toLowerCase()
  const userInfo = new UserInfo(email, password)
  const config = await getCacheConfig()

  if (roles && roles.includes(UserRole.Admin))
    userInfo.status = Status.Normal
  // Using `if (status !== null)` check because status.Normal value is 0, so `if (status)` would fail when status is Normal
  if (status != null)
    userInfo.status = status

  userInfo.roles = roles
  userInfo.remark = remark ?? null

  // Initialize user configuration with default settings
  if (limit_switch != null)
    userInfo.limit_switch = limit_switch ?? false
  if (useAmount != null)
    userInfo.useAmount = useAmount
  else
    userInfo.useAmount = config?.siteConfig?.globalAmount ?? 10

  // Use the first item from the globally available chatModel configuration as the default model for new users
  userInfo.config = new UserConfig()
  userInfo.config.chatModel = config?.siteConfig?.chatModels.split(',')[0]
  userInfo.config.maxContextCount = 10

  globalThis.console.log('UserInfo object before insert:', userInfo)

  const [result] = await pool.execute('INSERT INTO `users` (`name`, `email`, `password`, `status`, `createTime`, `verifyTime`, `updateTime`, `roles`, `remark`, `useAmount`, `limit_switch`, `config`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [userInfo.name, userInfo.email, userInfo.password, userInfo.status, userInfo.createTime, userInfo.verifyTime, userInfo.updateTime, JSON.stringify(userInfo.roles), userInfo.remark, userInfo.useAmount, userInfo.limit_switch, JSON.stringify(userInfo.config)])
  const r: any = result
  userInfo.id = r.insertId
  return userInfo
}

export async function updateUserInfo(userId: string, user: UserInfo) {
  await pool.execute('UPDATE `users` SET `name` = ?, `description` = ?, `avatar` = ?, `useAmount` = ? WHERE `id` = ?', [user.name, user.description, user.avatar, user.useAmount, userId])
}

export async function updateUserAmount(userId: string, amt: number) {
  const [result] = await pool.execute('UPDATE `users` SET `useAmount` = ? WHERE `id` = ?', [amt, userId])
  const r: any = result
  return r.affectedRows > 0
}

export async function updateUserChatModel(userId: string, chatModel: string) {
  await pool.execute('UPDATE `users` SET `config` = JSON_SET(`config`, "$.chatModel", ?) WHERE `id` = ?', [chatModel, userId])
}

export async function updateUserMaxContextCount(userId: string, maxContextCount: number) {
  await pool.execute('UPDATE `users` SET `config` = JSON_SET(`config`, "$.maxContextCount", ?) WHERE `id` = ?', [maxContextCount, userId])
}

export async function updateUserAdvancedConfig(userId: string, config: AdvancedConfig) {
  await pool.execute('UPDATE `users` SET `advanced` = ? WHERE `id` = ?', [JSON.stringify(config), userId])
}

export async function updateUser2FA(userId: string, secretKey: string) {
  await pool.execute('UPDATE `users` SET `secretKey` = ?, `updateTime` = ? WHERE `id` = ?', [secretKey, new Date().toLocaleString(), userId])
}

export async function disableUser2FA(userId: string) {
  await pool.execute('UPDATE `users` SET `secretKey` = null, `updateTime` = ? WHERE `id` = ?', [new Date().toLocaleString(), userId])
}

export async function updateUserPassword(userId: string, password: string) {
  await pool.execute('UPDATE `users` SET `password` = ?, `updateTime` = ? WHERE `id` = ?', [password, new Date().toLocaleString(), userId])
}

export async function updateUserPasswordWithVerifyOld(userId: string, oldPassword: string, newPassword: string) {
  const [result] = await pool.execute('UPDATE `users` SET `password` = ?, `updateTime` = ? WHERE `id` = ? AND `password` = ?', [newPassword, new Date().toLocaleString(), userId, oldPassword])
  const r: any = result
  return r.affectedRows > 0
}

export async function getUser(email: string): Promise<UserInfo> {
  email = email.toLowerCase()
  const [rows] = await pool.execute('SELECT * FROM `users` WHERE `email` = ?', [email])
  const result: any = rows
  const userInfo = result[0] as UserInfo
  await initUserInfo(userInfo)
  return userInfo
}

export async function getUsers(page: number, size: number): Promise<{ users: UserInfo[], total: number }> {
  const skip = (page - 1) * size
  const limit = size
  const [totalResult] = await pool.execute('SELECT COUNT(*) as total FROM users WHERE `status` != ?', [Status.Deleted])
  const total: any = totalResult

  const [usersResult] = await pool.execute('SELECT * FROM `users` WHERE `status` != ? ORDER BY `createTime` DESC LIMIT ?, ?', [Status.Deleted, skip, limit])
  const users: any = usersResult

  for (const user of users) {
    try {
      await initUserInfo(user)
    }
    catch (error) {
      globalThis.console.error(`Error initializing user info for user ${user.id}:`, error)
    }
  }
  return { users, total: total[0].total }
}

export async function getUserById(userId: string): Promise<UserInfo> {
  globalThis.console.log(`Getting user by ID: ${userId}`)
  const [rows] = await pool.execute('SELECT * FROM `users` WHERE `id` = ?', [userId])
  const result: any = rows
  globalThis.console.log('Query result for user:', result)
  const userInfo = result[0] as UserInfo
  globalThis.console.log('User info object:', userInfo)
  await initUserInfo(userInfo)
  return userInfo
}

async function initUserInfo(userInfo: UserInfo) {
  if (userInfo == null)
    return
  globalThis.console.log('Initializing user info for:', userInfo.email)
  if (userInfo.config == null)
    userInfo.config = new UserConfig()
  if (userInfo.config.chatModel == null)
    userInfo.config.chatModel = ''
  if (userInfo.roles == null || userInfo.roles.length <= 0) {
    userInfo.roles = []
    if (userInfo.email && process.env.ROOT_USER === userInfo.email.toLowerCase())
      userInfo.roles.push(UserRole.Admin)
    userInfo.roles.push(UserRole.User)
  }
  if (!userInfo.advanced) {
    globalThis.console.log('User advanced config is missing, getting from cache.')
    userInfo.advanced = (await getCacheConfig()).advancedConfig
    globalThis.console.log('Got advanced config from cache.')
  }
}

export async function verifyUser(email: string, status: Status) {
  email = email.toLowerCase()
  await pool.execute('UPDATE `users` SET `status` = ?, `verifyTime` = ? WHERE `email` = ?', [status, new Date().toLocaleString(), email])
}

export async function updateUserStatus(userId: string, status: Status) {
  await pool.execute('UPDATE `users` SET `status` = ?, `verifyTime` = ? WHERE `id` = ?', [status, new Date().toLocaleString(), userId])
}

export async function updateUser(userId: string, roles: UserRole[], password: string, remark?: string, useAmount?: number, limit_switch?: boolean) {
  const user = await getUserById(userId)
  if (user.password !== password && user.password) {
    const newPassword = md5(password)
    await pool.execute('UPDATE `users` SET `roles` = ?, `verifyTime` = ?, `password` = ?, `remark` = ?, `useAmount` = ?, `limit_switch` = ? WHERE `id` = ?', [JSON.stringify(roles), new Date().toLocaleString(), newPassword, remark, useAmount, limit_switch, userId])
  }
  else {
    await pool.execute('UPDATE `users` SET `roles` = ?, `verifyTime` = ?, `remark` = ?, `useAmount` = ?, `limit_switch` = ? WHERE `id` = ?', [JSON.stringify(roles), new Date().toLocaleString(), remark, useAmount, limit_switch, userId])
  }
}

export async function getConfig(): Promise<Config> {
  const [rows] = await pool.execute('SELECT * FROM `configs` LIMIT 1')
  const result: any = rows
  return result[0] as Config
}

export async function updateConfig(config: Config): Promise<Config> {
  const { id, ...configData } = config
  const keys = Object.keys(configData)
  const values = Object.values(configData)

  const [selectResult] = await pool.execute('SELECT * FROM `configs` WHERE `id` = ?', [id])
  const r: any = selectResult

  if (r.length > 0) {
    const setClause = keys.map(key => `\`${key}\` = ?`).join(', ')
    await pool.execute(`UPDATE \`configs\` SET ${setClause} WHERE \`id\` = ?`, [...values, id])
  }
  else {
    const columns = keys.join(', ')
    const placeholders = keys.map(() => '?').join(', ')
    await pool.execute(`INSERT INTO \`configs\` (${columns}) VALUES (${placeholders})`, values)
  }
  return config
}

export async function getUserStatisticsByDay(userId: number, start: number, end: number): Promise<any> {
  const [aggStatics] = await pool.execute(
    `SELECT
            DATE(FROM_UNIXTIME(dateTime / 1000)) as date,
            SUM(promptTokens) as promptTokens,
            SUM(completionTokens) as completionTokens,
            SUM(totalTokens) as totalTokens
        FROM chat_usages
        WHERE userId = ? AND dateTime >= ? AND dateTime <= ?
        GROUP BY date
        ORDER BY date`,
    [userId, start, end],
  )

  const result: any = {
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    chartData: [],
  }
  const staticsMap = new Map()
  const rows: any = aggStatics
  rows.forEach((row) => {
    staticsMap.set(row.date, row)
  })

  for (let i = start; i <= end; i += 86400000) {
    const date = new Date(i).toISOString().slice(0, 10)
    const dateData = staticsMap.get(date) || { date, promptTokens: 0, completionTokens: 0, totalTokens: 0 }
    result.promptTokens += dateData.promptTokens
    result.completionTokens += dateData.completionTokens
    result.totalTokens += dateData.totalTokens
    result.chartData.push(dateData)
  }

  return result
}

export async function getKeys(): Promise<{ keys: KeyConfig[], total: number }> {
  const [totalResult] = await pool.execute('SELECT COUNT(*) as total FROM `key_configs` WHERE `status` != ?', [Status.Disabled])
  const total: any = totalResult
  const [keysResult] = await pool.execute('SELECT * FROM `key_configs` WHERE `status` != ?', [Status.Disabled])
  const keys: any = keysResult
  return { keys, total: total[0].total }
}

export async function upsertKey(key: KeyConfig): Promise<KeyConfig> {
  globalThis.console.log('Upserting key:', key)
  if (key.id === undefined) {
    const [result] = await pool.execute('INSERT INTO `key_configs` (`key`, `keyModel`, `chatModels`, `userRoles`, `status`, `remark`, `baseUrl`) VALUES (?, ?, ?, ?, ?, ?, ?)', [key.key, key.keyModel, JSON.stringify(key.chatModels), JSON.stringify(key.userRoles), key.status, key.remark ?? null, key.baseUrl ?? null])
    const r: any = result
    key.id = r.insertId
  }
  else {
    await pool.execute('UPDATE `key_configs` SET `key` = ?, `keyModel` = ?, `chatModels` = ?, `userRoles` = ?, `status` = ?, `remark` = ?, `baseUrl` = ? WHERE `id` = ?', [key.key, key.keyModel, JSON.stringify(key.chatModels), JSON.stringify(key.userRoles), key.status, key.remark, key.baseUrl, key.id])
  }
  return key
}

export async function updateApiKeyStatus(id: string, status: Status) {
  globalThis.console.log(`Updating API key status for ID: ${id} to status: ${status}`)
  if (id === undefined || status === undefined) {
    throw new Error('ID and status must be defined')
  }
  await pool.execute('UPDATE `key_configs` SET `status` = ? WHERE `id` = ?', [status, id])
}

export async function getBuiltInPromptList(): Promise<{ data: BuiltInPrompt[], total: number }> {
  const [totalResult] = await pool.execute('SELECT COUNT(*) as total FROM `built_in_prompts`')
  const total: any = totalResult
  const [dataResult] = await pool.execute('SELECT * FROM `built_in_prompts` ORDER BY `id` DESC')
  const data: any = dataResult
  return { data, total: total[0].total }
}

export async function upsertUserPrompt(userPrompt: UserPrompt): Promise<UserPrompt> {
  if (userPrompt.id === undefined) {
    const [result] = await pool.execute('INSERT INTO `user_prompts` (`userId`, `title`, `value`) VALUES (?, ?, ?)', [userPrompt.userId, userPrompt.title, userPrompt.value])
    const r: any = result
    userPrompt.id = r.insertId
  }
  else {
    await pool.execute('UPDATE `user_prompts` SET `userId` = ?, `title` = ?, `value` = ? WHERE `id` = ?', [userPrompt.userId, userPrompt.title, userPrompt.value, userPrompt.id])
  }
  return userPrompt
}
export async function getUserPromptList(userId: string): Promise<{ data: UserPrompt[], total: number }> {
  const [totalResult] = await pool.execute('SELECT COUNT(*) as total FROM `user_prompts` WHERE `userId` = ?', [userId])
  const total: any = totalResult
  const [dataResult] = await pool.execute('SELECT * FROM `user_prompts` WHERE `userId` = ? ORDER BY `id` DESC', [userId])
  const data: any = dataResult
  return { data, total: total[0].total }
}

export async function deleteUserPrompt(id: string) {
  await pool.execute('DELETE FROM `user_prompts` WHERE `id` = ?', [id])
}

export async function clearUserPrompt(userId: string) {
  await pool.execute('DELETE FROM `user_prompts` WHERE `userId` = ?', [userId])
}

export async function importUserPrompt(userPromptList: UserPrompt[]) {
  const values = userPromptList.map(p => [p.userId, p.title, p.value])
  await pool.query('INSERT INTO `user_prompts` (`userId`, `title`, `value`) VALUES ?', [values])
}
