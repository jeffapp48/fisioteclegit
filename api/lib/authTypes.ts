export type Role = 'admin' | 'gestor' | 'recepcao' | 'profissional'

export type AuthUser = {
  userId: string
  tenantId: string
  email: string
  role: Role
}

