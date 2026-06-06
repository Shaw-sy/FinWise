import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { ids } = await req.json();
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: "请选择要删除的交易" }, { status: 400 });
  }

  // Verify all transactions belong to user
  const txs = await prisma.transaction.findMany({
    where: { id: { in: ids }, userId: user.id },
    select: { id: true, type: true, amount: true, accountId: true, toAccountId: true },
  });

  if (txs.length === 0) {
    return NextResponse.json({ error: "未找到交易记录" }, { status: 404 });
  }

  // Reverse balance for each transaction and delete
  for (const tx of txs) {
    let delta = 0;
    switch (tx.type) {
      case "INCOME":
      case "REFUND":
        delta = -Number(tx.amount);
        break;
      case "EXPENSE":
        delta = Number(tx.amount);
        break;
      case "TRANSFER":
        delta = Number(tx.amount);
        if (tx.toAccountId) {
          await prisma.account.update({
            where: { id: tx.toAccountId },
            data: { balance: { increment: -Number(tx.amount) } },
          });
        }
        break;
    }
    await prisma.account.update({
      where: { id: tx.accountId },
      data: { balance: { increment: delta } },
    });
  }

  await prisma.transaction.deleteMany({
    where: { id: { in: ids }, userId: user.id },
  });

  return NextResponse.json({ deleted: txs.length });
}
