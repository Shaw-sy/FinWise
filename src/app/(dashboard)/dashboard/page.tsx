import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowLeftRight, PiggyBank, Wallet, TrendingUp } from "lucide-react";
import Link from "next/link";
import { DashboardAllowance } from "./allowance";
import { AiAnalysisCard } from "@/components/dashboard/ai-analysis-card";
import { HealthScoreCard } from "@/components/dashboard/health-score-card";
import { PeriodToggle } from "@/components/dashboard/period-toggle";

export default async function DashboardPage(props: {
  searchParams?: Promise<{ period?: string }>;
}) {
  const searchParams = await props.searchParams;
  const isWeek = searchParams?.period === "week";

  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const now = new Date();

  // Calculate date range based on period
  let dateStart: Date;
  let dateEnd: Date;
  if (isWeek) {
    const day = now.getDay();
    const diffToMon = day === 0 ? 6 : day - 1;
    dateStart = new Date(now);
    dateStart.setDate(now.getDate() - diffToMon);
    dateStart.setHours(0, 0, 0, 0);
    dateEnd = new Date(dateStart);
    dateEnd.setDate(dateStart.getDate() + 6);
    dateEnd.setHours(23, 59, 59, 999);
  } else {
    dateStart = new Date(now.getFullYear(), now.getMonth(), 1);
    dateEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  }

  const [accounts, incomeResult, expenseResult, refundResult, budgets] = await Promise.all([
    prisma.account.findMany({
      where: { userId: session.user.id, isDeleted: false },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: session.user.id, type: "INCOME",
        date: { gte: dateStart, lte: dateEnd },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: session.user.id, type: "EXPENSE",
        date: { gte: dateStart, lte: dateEnd },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: session.user.id, type: "REFUND",
        date: { gte: dateStart, lte: dateEnd },
      },
      _sum: { amount: true },
    }),
    prisma.budget.findMany({
      where: {
        userId: session.user.id,
        year: now.getFullYear(),
        OR: [
          { period: "MONTHLY", month: now.getMonth() + 1 },
          { period: "YEARLY" },
        ],
      },
    }),
  ]);

  const totalBalance = accounts.reduce((sum, a) => sum + Number(a.balance), 0);
  const accountCount = accounts.length;
  const periodIncome = Number(incomeResult._sum.amount || 0);
  const periodExpense = Number(expenseResult._sum.amount || 0) - Number(refundResult._sum.amount || 0);
  const totalBudget = budgets.reduce((s, b) => s + Number(b.amount), 0);

  const periodLabel = isWeek ? "本周" : "本月";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">总览</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            欢迎回来，{session.user.name || "用户"}
          </p>
        </div>
        <PeriodToggle />
      </div>

      <DashboardAllowance period={isWeek ? "week" : "month"} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/accounts">
          <Card className="cursor-pointer transition-colors hover:bg-muted/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">总资产</CardTitle>
              <Wallet className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                ¥{totalBalance.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-muted-foreground">
                共 {accountCount} 个账户
              </p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/transactions">
          <Card className="cursor-pointer transition-colors hover:bg-muted/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{periodLabel}支出</CardTitle>
              <ArrowLeftRight className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-destructive">
                ¥{periodExpense.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-muted-foreground">
                {periodExpense > 0 ? `${periodLabel}支出` : "暂无数据"}
              </p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/transactions">
          <Card className="cursor-pointer transition-colors hover:bg-muted/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{periodLabel}收入</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-success">
                ¥{periodIncome.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-muted-foreground">
                {periodIncome > 0 ? `${periodLabel}收入` : "暂无数据"}
              </p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/budgets">
          <Card className="cursor-pointer transition-colors hover:bg-muted/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">预算</CardTitle>
              <PiggyBank className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                ¥{totalBudget.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-muted-foreground">
                {budgets.length > 0 ? `${budgets.length} 个预算` : "尚未设置预算"}
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <HealthScoreCard />
        <AiAnalysisCard year={now.getFullYear()} month={now.getMonth() + 1} period={isWeek ? "week" : "month"} />
      </div>
    </div>
  );
}
