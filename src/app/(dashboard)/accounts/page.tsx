"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Plus, Wallet, PiggyBank, Building2, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type AccountType = "CASH" | "BANK" | "E_WALLET";

interface Account {
  id: string;
  name: string;
  type: AccountType;
  currency: string;
  balance: string;
  icon: string;
  color: string;
}

const typeConfig: Record<AccountType, { label: string; icon: React.ReactNode }> = {
  CASH: { label: "现金", icon: <Wallet className="h-4 w-4" /> },
  BANK: { label: "银行", icon: <Building2 className="h-4 w-4" /> },
  E_WALLET: { label: "电子钱包", icon: <PiggyBank className="h-4 w-4" /> },
};

const accountIcons = ["💰", "🏦", "💳", "👛", "🏪", "💼", "🏠", "📱"];
const accountColors = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899"];

export default function AccountsPage() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<Account | null>(null);

  const fetchAccounts = useCallback(async () => {
    try {
      const res = await fetch("/api/accounts");
      if (res.status === 401) { router.push("/login"); return; }
      const data = await res.json();
      setAccounts(data);
    } catch {
      console.error("Failed to fetch accounts");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { fetchAccounts(); }, [fetchAccounts]);

  async function handleCreate(formData: FormData) {
    const res = await fetch("/api/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        type: formData.get("type"),
        initialBalance: formData.get("initialBalance") || "0",
        icon: (formData.get("customIcon") as string)?.trim() || formData.get("icon"),
        color: formData.get("color"),
      }),
    });
    if (res.ok) {
      setCreateOpen(false);
      fetchAccounts();
    }
  }

  async function handleEdit(formData: FormData) {
    if (!editingAccount) return;
    const res = await fetch(`/api/accounts/${editingAccount.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        icon: (formData.get("customIcon") as string)?.trim() || formData.get("icon"),
        color: formData.get("color"),
      }),
    });
    if (res.ok) {
      setEditOpen(false);
      setEditingAccount(null);
      fetchAccounts();
    }
  }

  async function handleDelete() {
    if (!deletingAccount) return;
    const res = await fetch(`/api/accounts/${deletingAccount.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDeleteOpen(false);
      setDeletingAccount(null);
      fetchAccounts();
    }
  }

  const grouped = accounts.reduce(
    (acc, a) => {
      if (!acc[a.type]) acc[a.type] = [];
      acc[a.type].push(a);
      return acc;
    },
    {} as Record<string, Account[]>,
  );

  const accountTypeOptions = [
    { value: "CASH", label: "现金" },
    { value: "BANK", label: "银行" },
    { value: "E_WALLET", label: "电子钱包" },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground">加载中...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">账户</h1>
          <p className="text-sm text-muted-foreground">管理你的所有资金账户</p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger render={<Button />}>
            <Plus className="mr-1 h-4 w-4" />
            新建账户
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>新建账户</DialogTitle>
              <DialogDescription>添加一个新的资金账户</DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => { e.preventDefault(); handleCreate(new FormData(e.currentTarget)); }}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="name">账户名称</Label>
                  <Input id="name" name="name" placeholder="如：工资卡、微信零钱" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="type">账户类型</Label>
                  <Select name="type" defaultValue="BANK" required>
                    <SelectTrigger>
                      <SelectValue placeholder="选择类型" />
                    </SelectTrigger>
                    <SelectContent>
                      {accountTypeOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="initialBalance">初始余额</Label>
                  <Input
                    id="initialBalance"
                    name="initialBalance"
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label>图标</Label>
                  <div className="flex gap-2">
                    {accountIcons.map((ic) => (
                      <label key={ic} className="cursor-pointer">
                        <input type="radio" name="icon" value={ic} defaultChecked={ic === "💰"} className="sr-only peer" />
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border text-lg peer-checked:border-primary peer-checked:ring-1 peer-checked:ring-primary">
                          {ic}
                        </span>
                      </label>
                    ))}
                  </div>
                  <Input name="customIcon" placeholder="或输入自定义emoji" className="max-w-[200px] text-lg" />
                </div>
                <div className="space-y-2">
                  <Label>颜色</Label>
                  <div className="flex gap-2">
                    {accountColors.map((c) => (
                      <label key={c} className="cursor-pointer">
                        <input type="radio" name="color" value={c} defaultChecked={c === "#6366f1"} className="sr-only peer" />
                        <span
                          className="flex h-7 w-7 rounded-full peer-checked:ring-2 peer-checked:ring-offset-2 peer-checked:ring-primary"
                          style={{ backgroundColor: c }}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="submit">创建</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {accounts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Wallet className="mb-4 h-12 w-12 text-muted-foreground/40" />
          <p className="text-lg font-medium">还没有账户</p>
          <p className="mt-1 text-sm text-muted-foreground">
            创建一个账户来开始记录你的收支
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {accountTypeOptions.map(({ value, label }) => {
            const items = grouped[value];
            if (!items) return null;
            const TypeIcon = typeConfig[value as AccountType].icon;
            return (
              <div key={value}>
                <div className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  {TypeIcon}
                  {label}
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((account) => (
                    <Card key={account.id} className="relative overflow-hidden">
                      <div
                        className="absolute left-0 top-0 h-full w-1"
                        style={{ backgroundColor: account.color }}
                      />
                      <CardHeader className="pb-2 pl-5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{account.icon}</span>
                            <CardTitle className="text-sm font-medium">
                              {account.name}
                            </CardTitle>
                          </div>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => {
                                setEditingAccount(account);
                                setEditOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => {
                                setDeletingAccount(account);
                                setDeleteOpen(true);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="pl-5">
                        <p className="text-xl font-bold">
                          ¥{parseFloat(account.balance).toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑账户</DialogTitle>
            <DialogDescription>修改账户信息</DialogDescription>
          </DialogHeader>
          {editingAccount && (
            <form onSubmit={(e) => { e.preventDefault(); handleEdit(new FormData(e.currentTarget)); }}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-name">账户名称</Label>
                  <Input id="edit-name" name="name" defaultValue={editingAccount.name} required />
                </div>
                <div className="space-y-2">
                  <Label>图标</Label>
                  <div className="flex gap-2">
                    {accountIcons.map((ic) => (
                      <label key={ic} className="cursor-pointer">
                        <input type="radio" name="icon" value={ic} defaultChecked={editingAccount.icon === ic} className="sr-only peer" />
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border text-lg peer-checked:border-primary peer-checked:ring-1 peer-checked:ring-primary">
                          {ic}
                        </span>
                      </label>
                    ))}
                  </div>
                  <Input name="customIcon" placeholder="或输入自定义emoji" className="max-w-[200px] text-lg" />
                </div>
                <div className="space-y-2">
                  <Label>颜色</Label>
                  <div className="flex gap-2">
                    {accountColors.map((c) => (
                      <label key={c} className="cursor-pointer">
                        <input type="radio" name="color" value={c} defaultChecked={editingAccount.color === c} className="sr-only peer" />
                        <span className="flex h-7 w-7 rounded-full peer-checked:ring-2 peer-checked:ring-offset-2 peer-checked:ring-primary" style={{ backgroundColor: c }} />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="submit">保存</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除账户</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除「{deletingAccount?.name}」吗？该账户下的交易记录将被保留。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
