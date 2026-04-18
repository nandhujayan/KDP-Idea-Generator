import { PrismaClient } from "@prisma/client";

export { PrismaClient } from "@prisma/client";
export * from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __prismaInstance: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? (["query", "warn", "error"] as const)
        : (["warn", "error"] as const),
  });
}

export const prisma: PrismaClient =
  globalThis.__prismaInstance ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__prismaInstance = prisma;
}
