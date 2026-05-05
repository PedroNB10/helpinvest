import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc/init";

export const watchlistRouter = createTRPCRouter({
  list: protectedProcedure.query(({ ctx }) =>
    ctx.prisma.watchlist.findMany({
      where: { userId: ctx.session.user.id },
      include: { stocks: true },
      orderBy: { createdAt: "desc" },
    })
  ),

  create: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(64) }))
    .mutation(({ ctx, input }) =>
      ctx.prisma.watchlist.create({
        data: { userId: ctx.session.user.id, name: input.name },
      })
    ),

  addStock: protectedProcedure
    .input(
      z.object({
        watchlistId: z.string(),
        ticker: z.string().toUpperCase().regex(/^[A-Z]{4}\d{1,2}$/, "Invalid B3 ticker"),
        targetPrice: z.number().positive().optional(),
      })
    )
    .mutation(({ ctx, input }) =>
      ctx.prisma.watchlistStock.create({
        data: {
          watchlistId: input.watchlistId,
          ticker: input.ticker,
          targetPrice: input.targetPrice,
        },
      })
    ),

  removeStock: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(({ ctx, input }) =>
      ctx.prisma.watchlistStock.delete({ where: { id: input.id } })
    ),

  latestSnapshots: protectedProcedure
    .input(z.object({ watchlistId: z.string() }))
    .query(async ({ ctx, input }) => {
      const stocks = await ctx.prisma.watchlistStock.findMany({
        where: { watchlistId: input.watchlistId },
      });
      const tickers = stocks.map((s) => s.ticker);

      // For each ticker, return the most recent snapshot
      const snapshots = await Promise.all(
        tickers.map((ticker) =>
          ctx.prisma.indicatorSnapshot.findFirst({
            where: { ticker },
            orderBy: { fetchedAt: "desc" },
          })
        )
      );

      return stocks.map((stock, i) => ({
        ...stock,
        snapshot: snapshots[i],
      }));
    }),
});
