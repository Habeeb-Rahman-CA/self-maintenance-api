import { defineConfig } from '@prisma/prisma7/config'

export default defineConfig({
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://maintenance:change-me-in-production@localhost:5433/maintenance',
  },
})
