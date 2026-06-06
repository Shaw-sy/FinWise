import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const accounts = await prisma.account.findMany({
    where: { userId: user.id, isDeleted: false },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json(accounts);
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await req.json();
  const { name, type, currency, initialBalance, icon, color } = json;

  if (!name || !type) {
    return NextResponse.json(
      { error: "名称和类型不能为空" },
      { status: 400 },
    );
  }

  const account = await prisma.account.create({
    data: {
      userId: user.id,
      name,
      type,
      currency: currency || "CNY",
      initialBalance: initialBalance ? parseFloat(initialBalance) : 0,
      balance: initialBalance ? parseFloat(initialBalance) : 0,
      icon: icon || "💰",
      color: color || "#6366f1",
    },
  });

  return NextResponse.json(account, { status: 201 });
}
