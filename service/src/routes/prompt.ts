import type { UserPrompt } from '../storage/model'
import Router from 'express'
import { auth } from '../middleware/auth'
import {
  clearUserPrompt,
  deleteUserPrompt,
  getBuiltInPromptList,
  getUserPromptList,
  importUserPrompt,
  upsertUserPrompt,
} from '../storage/mysql'

export const router = Router()

router.get('/prompt-list', auth, async (req, res) => {
  try {
    const userId = req.headers.userId as string
    globalThis.console.log('Get prompt-list request for user:', userId)
    // 获取用户自定义提示词
    const userPrompts = await getUserPromptList(userId)
    const userResult = []
    userPrompts.data.forEach((p) => {
      userResult.push({
        id: p.id,
        title: p.title,
        value: p.value,
        type: 'user-defined',
      })
    })

    // 获取平台预置提示词
    const builtInPrompts = await getBuiltInPromptList()
    const builtInResult = []
    builtInPrompts.data.forEach((p) => {
      builtInResult.push({
        id: p.id,
        title: p.title,
        value: p.value,
        type: 'built-in',
      })
    })

    // 合并两种类型的提示词
    const allPrompts = [...userResult, ...builtInResult]
    const totalCount = userPrompts.total + builtInPrompts.total

    res.send({
      status: 'Success',
      message: null,
      data: {
        data: allPrompts,
        total: totalCount,
        userTotal: userPrompts.total,
        builtInTotal: builtInPrompts.total,
      },
    })
  }
  catch (error) {
    res.send({ status: 'Fail', message: error.message, data: null })
  }
})

router.post('/prompt-upsert', auth, async (req, res) => {
  try {
    const userId = req.headers.userId as string
    const userPrompt = req.body as UserPrompt
    globalThis.console.log('Upsert prompt request for user:', userId)
    if (userPrompt.id !== undefined)
      userPrompt.id = Number(userPrompt.id)
    userPrompt.userId = userId
    const newUserPrompt = await upsertUserPrompt(userPrompt)
    res.send({ status: 'Success', message: '成功 | Successfully', data: { id: newUserPrompt.id } })
  }
  catch (error) {
    res.send({ status: 'Fail', message: error.message, data: null })
  }
})

router.post('/prompt-delete', auth, async (req, res) => {
  try {
    const { id } = req.body as { id: string }
    globalThis.console.log('Delete prompt request for id:', id)
    await deleteUserPrompt(id)
    res.send({ status: 'Success', message: '成功 | Successfully' })
  }
  catch (error) {
    res.send({ status: 'Fail', message: error.message, data: null })
  }
})

router.post('/prompt-clear', auth, async (req, res) => {
  try {
    const userId = req.headers.userId as string
    globalThis.console.log('Clear prompt request for user:', userId)
    await clearUserPrompt(userId)
    res.send({ status: 'Success', message: '成功 | Successfully' })
  }
  catch (error) {
    res.send({ status: 'Fail', message: error.message, data: null })
  }
})

router.post('/prompt-import', auth, async (req, res) => {
  try {
    const userId = req.headers.userId as string
    const userPrompt = req.body as UserPrompt[]
    globalThis.console.log('Import prompt request for user:', userId)
    const updatedUserPrompt = userPrompt.map((prompt) => {
      return {
        ...prompt,
        userId,
      }
    })
    await importUserPrompt(updatedUserPrompt)
    res.send({ status: 'Success', message: '成功 | Successfully' })
  }
  catch (error) {
    res.send({ status: 'Fail', message: error.message, data: null })
  }
})
