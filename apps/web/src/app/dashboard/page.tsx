import { auth } from "@/lib/auth";
import { signOut } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { AddStockForm } from "./AddStockForm";
import { removeStock } from "./actions";

async function getOrCreateWatchlist(userId: string) {
  const existing = await prisma.watchlist.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
  if (existing) return existing;
  return prisma.watchlist.create({
    data: { userId, name: "Minha Carteira" },
  });
}

function fmt(value: number | null, suffix = "") {
  if (value === null || value === undefined) return "—";
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + suffix;
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const watchlist = await getOrCreateWatchlist(session.user.id);

  const stocks = await prisma.watchlistStock.findMany({
    where: { watchlistId: watchlist.id },
    orderBy: { addedAt: "asc" },
  });

  const snapshots =
    stocks.length > 0
      ? await prisma.indicatorSnapshot.findMany({
          where: { ticker: { in: stocks.map((s) => s.ticker) } },
          orderBy: { fetchedAt: "desc" },
          distinct: ["ticker"],
        })
      : [];

  const snapshotMap = Object.fromEntries(snapshots.map((s) => [s.ticker, s]));

  return (
    <div className="min-h-screen bg-zinc-50">
      {/* Header */}
      <header className="bg-white border-b border-zinc-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <h1 className="text-lg font-bold text-zinc-900">helpinvest</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-zinc-500">{session.user.email}</span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button
                type="submit"
                className="text-sm text-zinc-400 hover:text-zinc-900 transition-colors"
              >
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Watchlist header + add form */}
        <div className="bg-white rounded-xl border border-zinc-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-900">
              {watchlist.name}
            </h2>
            <span className="text-xs text-zinc-400">
              {stocks.length} {stocks.length === 1 ? "ativo" : "ativos"}
            </span>
          </div>
          <AddStockForm watchlistId={watchlist.id} />
        </div>

        {/* Empty state */}
        {stocks.length === 0 && (
          <p className="text-center text-zinc-400 text-sm py-12">
            Nenhum ativo ainda. Adicione um ticker acima para começar.
          </p>
        )}

        {/* Stock cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stocks.map((stock) => {
            const snap = snapshotMap[stock.ticker] ?? null;
            return (
              <div
                key={stock.id}
                className="bg-white rounded-xl border border-zinc-200 p-5 flex flex-col gap-4"
              >
                {/* Ticker + price */}
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xl font-bold text-zinc-900">
                      {stock.ticker}
                    </p>
                    <p className="text-2xl font-semibold text-zinc-800 mt-0.5">
                      {snap?.realTimePrice != null
                        ? `R$ ${fmt(snap.realTimePrice)}`
                        : "—"}
                    </p>
                  </div>
                  <form action={removeStock.bind(null, stock.id)}>
                    <button
                      type="submit"
                      className="text-zinc-300 hover:text-red-500 transition-colors text-xs mt-1"
                      title="Remover"
                    >
                      ✕
                    </button>
                  </form>
                </div>

                {/* Indicators */}
                {snap ? (
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <Indicator label="DY" value={fmt(snap.dividendYield, "%")} />
                    <Indicator label="P/L" value={fmt(snap.peRatio)} />
                    <Indicator label="P/VP" value={fmt(snap.pbRatio)} />
                    <Indicator label="ROE" value={fmt(snap.roe, "%")} />
                    <Indicator label="Marg. Líq." value={fmt(snap.netMargin, "%")} />
                    <Indicator label="Dív./EBITDA" value={fmt(snap.netDebt)} />
                    <Indicator label="CAGR 5a" value={fmt(snap.cagr5y, "%")} />
                    <Indicator label="Payout" value={fmt(snap.payout, "%")} />
                  </dl>
                ) : (
                  <p className="text-xs text-zinc-400">
                    Dados indisponíveis
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

function Indicator({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-zinc-400">{label}</dt>
      <dd className="font-medium text-zinc-800">{value}</dd>
    </div>
  );
}
