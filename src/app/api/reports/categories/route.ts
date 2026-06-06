import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "EXPENSE";
  const year = parseInt(searchParams.get("year") || String(new Date().getFullYear()));
  const month = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1));

  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);

  const [expenseResult, refundResult] = await Promise.all([
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: {
        userId: user.id,
        type: type as "EXPENSE" | "INCOME",
        date: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
    }),
    type === "EXPENSE" ? prisma.transaction.groupBy({
      by: ["categoryId"],
      where: {
        userId: user.id,
        type: "REFUND",
        date: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
    }) : Promise.resolve([]),
  ]);

  const refundMap = new Map<string, number>();
  if (type === "EXPENSE") {
    for (const r of refundResult) {
      refundMap.set(r.categoryId, Number(r._sum.amount || 0));
    }
  }

  const result = expenseResult.map((r) => ({
    ...r,
    _sum: { amount: Number(r._sum.amount || 0) - (refundMap.get(r.categoryId) || 0) },
  }));

  // Fetch category details
  const categoryIds = result.map((r) => r.categoryId);
  const categories = await prisma.category.findMany({
    where: { id: { in: categoryIds } },
    select: { id: true, name: true, icon: true, parentId: true },
  });

  const catMap = new Map(categories.map((c) => [c.id, c]));

  // Group subcategories under parents and create flat data
  const data = result.map((r) => {
    const cat = catMap.get(r.categoryId);
    const total = Number(r._sum.amount || 0);
    return {
      categoryId: r.categoryId,
      name: cat?.name || "未知",
      icon: cat?.icon || "❓",
      total,
      parentId: cat?.parentId || null,
    };
  });

  // Get parent names for subcategories
  const dataWithParent = data.map((d) => {
    if (d.parentId) {
      const parent = catMap.get(d.parentId);
      return { ...d, parentName: parent?.name || "" };
    }
    return { ...d, parentName: null };
  });

  const grandTotal = data.reduce((s, d) => s + d.total, 0);

  return NextResponse.json({ data: dataWithParent, total: grandTotal });
}
