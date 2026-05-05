"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function addStock(watchlistId: string, formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  const raw = formData.get("ticker");
  if (!raw) return;
  const ticker = (raw as string).trim().toUpperCase().replace(/\s/g, "");
  if (!ticker) return;

  const watchlist = await prisma.watchlist.findFirst({
    where: { id: watchlistId, userId: session.user.id },
  });
  if (!watchlist) throw new Error("Watchlist not found");

  await prisma.watchlistStock.upsert({
    where: { watchlistId_ticker: { watchlistId, ticker } },
    create: { watchlistId, ticker },
    update: {},
  });

  try {
    const res = await fetch(
      `${process.env.SCRAPER_URL ?? "http://localhost:8000"}/scrape`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      await prisma.indicatorSnapshot.create({
        data: {
          ticker,
          source: "investidor10",
          dividendYield: data.dividend_yield ?? null,
          peRatio: data.pe_ratio ?? null,
          pbRatio: data.pb_ratio ?? null,
          roe: data.roe ?? null,
          netMargin: data.net_margin ?? null,
          netDebt: data.net_debt ?? null,
          cagr5y: data.cagr_5y ?? null,
          payout: data.payout ?? null,
          realTimePrice: data.real_time_price ?? null,
        },
      });
    }
  } catch {
    // Scrape failed — stock added but no snapshot yet
  }

  revalidatePath("/dashboard");
}

export async function removeStock(stockId: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  const stock = await prisma.watchlistStock.findFirst({
    where: { id: stockId, watchlist: { userId: session.user.id } },
  });
  if (!stock) throw new Error("Not found");

  await prisma.watchlistStock.delete({ where: { id: stockId } });
  revalidatePath("/dashboard");
}
