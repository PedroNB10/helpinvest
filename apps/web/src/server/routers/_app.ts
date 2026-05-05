import { createTRPCRouter } from "../trpc/init";
import { watchlistRouter } from "./watchlist";

export const appRouter = createTRPCRouter({
  watchlist: watchlistRouter,
});

export type AppRouter = typeof appRouter;
