import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const json = await req.json();

  const existing = await prisma.transaction.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "交易不存在" }, { status: 404 });
  }

  const newType = json.type || existing.type;
  const newAmount = json.amount !== undefined ? parseFloat(json.amount) : Number(existing.amount);
  const newAccountId = json.accountId || existing.accountId;
  const newCategoryId = json.categoryId || existing.categoryId;
  const newToAccountId = json.toAccountId !== undefined ? json.toAccountId : existing.toAccountId;
  const newDate = json.date ? new Date(json.date) : existing.date;

  if (isNaN(newAmount) || newAmount <= 0) {
    return NextResponse.json({ error: "金额必须大于 0" }, { status: 400 });
  }

  return await prisma.$transaction(async (tx) => {
    // Reverse old balance effects
    switch (existing.type) {
      case "INCOME":
      case "REFUND":
        await tx.account.update({
          where: { id: existing.accountId },
          data: { balance: { decrement: Number(existing.amount) } },
        });
        break;
      case "EXPENSE":
        await tx.account.update({
          where: { id: existing.accountId },
          data: { balance: { increment: Number(existing.amount) } },
        });
        break;
      case "TRANSFER":
        await tx.account.update({
          where: { id: existing.accountId },
          data: { balance: { increment: Number(existing.amount) } },
        });
        if (existing.toAccountId) {
          await tx.account.update({
            where: { id: existing.toAccountId },
            data: { balance: { decrement: Number(existing.amount) } },
          });
        }
        break;
    }

    // Update transaction
    const transaction = await tx.transaction.update({
      where: { id },
      data: {
        type: newType,
        amount: newAmount,
        accountId: newAccountId,
        categoryId: newCategoryId,
        toAccountId: newToAccountId || null,
        date: newDate,
        note: json.note !== undefined ? json.note : existing.note,
      },
    });

    // Apply new balance effects
    switch (newType) {
      case "INCOME":
      case "REFUND":
        await tx.account.update({
          where: { id: newAccountId },
          data: { balance: { increment: newAmount } },
        });
        break;
      case "EXPENSE":
        await tx.account.update({
          where: { id: newAccountId },
          data: { balance: { decrement: newAmount } },
        });
        break;
      case "TRANSFER":
        await tx.account.update({
          where: { id: newAccountId },
          data: { balance: { decrement: newAmount } },
        });
        if (newToAccountId) {
          await tx.account.update({
            where: { id: newToAccountId },
            data: { balance: { increment: newAmount } },
          });
        }
        break;
    }

    return NextResponse.json(transaction);
  });
}

export async function DELETE(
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
  if (!existing) {
    return NextResponse.json({ error: "交易不存在" }, { status: 404 });
  }

  // Reverse balance change
  return await prisma.$transaction(async (tx) => {
    let balanceDelta = 0;
    switch (existing.type) {
      case "INCOME":
      case "REFUND":
        balanceDelta = -Number(existing.amount);
        break;
      case "EXPENSE":
        balanceDelta = Number(existing.amount);
        break;
      case "TRANSFER":
        balanceDelta = Number(existing.amount);
        if (existing.toAccountId) {
          await tx.account.update({
            where: { id: existing.toAccountId },
            data: { balance: { increment: -Number(existing.amount) } },
          });
        }
        break;
    }

    await tx.account.update({
      where: { id: existing.accountId },
      data: { balance: { increment: balanceDelta } },
    });

    await tx.transaction.delete({ where: { id } });

    return NextResponse.json({ success: true });
  });
}
