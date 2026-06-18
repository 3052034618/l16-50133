import { create } from 'zustand'
import type { User } from '@shared/types'

const TOKEN_KEY = 'library_token'

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
}

interface AuthActions {
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  register: (data: {
    username: string
    password: string
    name: string
    email: string
    phone?: string
    role?: 'librarian' | 'reader'
  }) => Promise<void>
  fetchMe: () => Promise<void>
  init: () => Promise<void>
}

interface LoginResponse {
  token: string
  user: User
}

interface RegisterResponse {
  token: string
  user: User
}

export const authFetch = async (
  url: string,
  options: RequestInit = {}
): Promise<Response> => {
  const token = localStorage.getItem(TOKEN_KEY)

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  return fetch(url, {
    ...options,
    headers,
  })
}

export const useAuthStore = create<AuthState & AuthActions>((set, get) => ({
  user: null,
  token: null,
  isAuthenticated: false,

  login: async (username: string, password: string) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username, password }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.message || '登录失败')
    }

    const result = await response.json()
    const loginData: LoginResponse = result.data || result

    localStorage.setItem(TOKEN_KEY, loginData.token)

    set({
      token: loginData.token,
      user: loginData.user,
      isAuthenticated: true,
    })
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY)
    set({
      user: null,
      token: null,
      isAuthenticated: false,
    })
  },

  register: async (data) => {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.message || '注册失败')
    }

    const result = await response.json()
    const registerData: RegisterResponse = result.data || result

    localStorage.setItem(TOKEN_KEY, registerData.token)

    set({
      token: registerData.token,
      user: registerData.user,
      isAuthenticated: true,
    })
  },

  fetchMe: async () => {
    const { token } = get()

    if (!token) {
      throw new Error('未登录')
    }

    const response = await authFetch('/api/auth/me')

    if (!response.ok) {
      if (response.status === 401) {
        get().logout()
      }
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.message || '获取用户信息失败')
    }

    const result = await response.json()
    const user: User = result.data || result

    set({
      user,
      isAuthenticated: true,
    })
  },

  init: async () => {
    const savedToken = localStorage.getItem(TOKEN_KEY)

    if (savedToken) {
      set({ token: savedToken })
      try {
        await get().fetchMe()
      } catch {
        localStorage.removeItem(TOKEN_KEY)
        set({
          token: null,
          user: null,
          isAuthenticated: false,
        })
      }
    }
  },
}))
