type PrismaLogLevel = "query" | "info" | "warn" | "error";
type PrismaClientCtor = new (options?: { log?: PrismaLogLevel[] }) => {
  [key: string]: unknown;
};

let PrismaClient: null | PrismaClientCtor = null;

try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  PrismaClient = require("@prisma/client").PrismaClient;
} catch {
  PrismaClient = null;
}

export type PrismaClientType = {
  product: {
    findMany(args: unknown): Promise<unknown>;
  };
  warehouse: {
    findMany(args: unknown): Promise<unknown>;
  };
  reservation: {
    findUnique(args: unknown): Promise<unknown>;
  };
  $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T>;
  $queryRaw<T>(query: TemplateStringsArray, ...values: unknown[]): Promise<T>;
};

function createFallbackClient() {
  return new Proxy(
    {},
    {
      get() {
        throw new Error(
          "Prisma client is not generated. Run `npm run db:generate` (or `prisma generate`) before using database routes.",
        );
      },
    },
  ) as unknown as PrismaClientType;
}

declare global {
  var prisma: PrismaClientType | undefined;
}

export const prisma =
  global.prisma ??
  (PrismaClient
    ? (new PrismaClient({
        log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
      }) as unknown as PrismaClientType)
    : createFallbackClient());

if (process.env.NODE_ENV !== "production") {
  global.prisma = prisma;
}
