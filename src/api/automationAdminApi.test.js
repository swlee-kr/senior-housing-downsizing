import { beforeEach, describe, expect, it, vi } from 'vitest'

const { post } = vi.hoisted(() => ({ post: vi.fn() }))

vi.mock('axios', () => ({
  default: {
    create: () => ({
      get: vi.fn(),
      post,
    }),
  },
}))

import { startTask } from './automationAdminApi'

describe('automationAdminApi', () => {
  beforeEach(() => {
    post.mockReset()
  })

  it('posts new product conditions with the demo task', async () => {
    post.mockResolvedValue({ data: { task: { taskId: 'task-product' } } })
    const payload = {
      product: {
        institutionName: '한결은행',
        productName: '든든플러스 정기예금',
        maxInterestRate: 4.5,
      },
    }

    await startTask('demo', payload)

    expect(post).toHaveBeenCalledWith('/api/tasks', { action: 'demo', payload })
  })
})
