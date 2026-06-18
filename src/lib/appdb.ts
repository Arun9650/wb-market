import { PrismaClient } from "@prisma/client";

// Singleton Prisma client for the app-state SQLite DB.
const globalForPrisma = globalThis as unknown as { appdb?: PrismaClient };

export const appdb =
  globalForPrisma.appdb ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.appdb = appdb;
