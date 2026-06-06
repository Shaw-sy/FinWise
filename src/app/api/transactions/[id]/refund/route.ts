import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const existing = await prisma.transaction.findFirst({
    where: { id, userId: user.id },
    include: { account: true },
  });
  if (!existing) return NextResponse.json({ error: "交易不存在" }, { status: 404 });
  if (existing.type !== "EXPENSE") return NextResponse.json({ error: "只能退款支出类交易" }, { status: 400 });
  if (existing.isReimbursed) return NextResponse.json({ error: "该交易已退款过" }, { status: 400 });

  return await prisma.$transaction(async (tx) => {
    // Create refund transaction
    const refund = await tx.transaction.create({
      data: {
        userId: user.id,
        type: "REFUND",
        amount: existing.amount,
        accountId: existing.accountId,
        categoryId: existing.categoryId,
        date: new Date(),
        note: `退款：${existing.note || "支出已退款"}`,
      },
      include: {
        account: { select: { id: true, name: true, icon: true } },
        category: { select: { id: true, name: true, icon: true, type: true } },
      },
    });

    // Mark original as reimbursed
    await tx.transaction.update({
      where: { id },
      data: { isReimbursed: true },
    });

    // Add refund amount to account
    await tx.account.update({
      where: { id: existing.accountId },
      data: { balance: { increment: existing.amount } },
    });

    return NextResponse.json(refund, { status: 201 });
  });
}
