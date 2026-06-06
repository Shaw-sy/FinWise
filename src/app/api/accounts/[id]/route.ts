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

  const existing = await prisma.account.findFirst({
    where: { id, userId: user.id, isDeleted: false },
  });
  if (!existing) {
    return NextResponse.json({ error: "账户不存在" }, { status: 404 });
  }

  const account = await prisma.account.update({
    where: { id },
    data: {
      name: json.name ?? undefined,
      icon: json.icon ?? undefined,
      color: json.color ?? undefined,
      sortOrder: json.sortOrder ?? undefined,
    },
  });

  return NextResponse.json(account);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const existing = await prisma.account.findFirst({
    where: { id, userId: user.id, isDeleted: false },
  });
  if (!existing) {
    return NextResponse.json({ error: "账户不存在" }, { status: 404 });
  }

  // Soft delete
  await prisma.account.update({
    where: { id },
    data: { isDeleted: true, deletedAt: new Date() },
  });

  return NextResponse.json({ success: true });
}
