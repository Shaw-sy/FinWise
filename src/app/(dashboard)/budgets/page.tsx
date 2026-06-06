"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Plus, PiggyBank, Pencil, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Category {
  id: string;
  name: string;
  icon: string;
  parentId: string | null;
  children: Category[];
}

interface Budget {
  id: string;
  categoryId: string;
  period: "MONTHLY" | "YEARLY" | "CUSTOM";
  amount: number;
  month: number | null;
  year: number;
  spent: number;
  progress: number;
  category: Category;
}

const now = new Date();
const currentYear = now.getFullYear();
const currentMonth = now.getMonth() + 1;

export default function BudgetsPage() {
  const router = useRouter();
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(currentMonth);
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [deleting, setDeleting] = useState<Budget | null>(null);
  const [addPeriod, setAddPeriod] = useState("MONTHLY");
  const [addCategoryId, setAddCategoryId] = useState("");
  const [addMonth, setAddMonth] = useState(String(month));
  const createFormRef = useRef<HTMLFormElement>(null);
  const editFormRef = useRef<HTMLFormElement>(null);

  const fetchBudgets = useCallback(async () => {
    try {
      const [bRes, cRes] = await Promise.all([
        fetch(`/api/budgets?year=${year}&month=${month}`),
        fetch("/api/categories?type=EXPENSE"),
      ]);
      if (bRes.status === 401) { router.push("/login"); return; }
      setBudgets(await bRes.json());
      setCategories(await cRes.json());
    } catch {
      console.error("Failed to fetch budgets");
    } finally {
      setLoading(false);
    }
  }, [router, year, month]);

  useEffect(() => { fetchBudgets(); }, [fetchBudgets]);

  async function handleCreate(formData: FormData) {
    const amount = parseFloat(formData.get("amount") as string);
    if (!addCategoryId) { toast.error("请选择分类"); return; }
    if (!amount || amount <= 0) { toast.error("请输入有效金额"); return; }
    const body = {
      categoryId: addCategoryId,
      period: addPeriod,
      amount,
      month: addPeriod === "MONTHLY" ? (Number(addMonth) || month) : null,
      year: Number(formData.get("year")) || year,
    };
    const res = await fetch("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setAddOpen(false);
      setAddCategoryId("");
      fetchBudgets();
    } else {
      try { const err = await res.json(); toast.error(err.error || "创建失败"); }
      catch { toast.error("创建失败，请重试"); }
    }
  }

  async function handleEdit(formData: FormData) {
    if (!editing) return;
    const res = await fetch(`/api/budgets/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: formData.get("amount") }),
    });
    if (res.ok) {
      setEditOpen(false);
      setEditing(null);
      fetchBudgets();
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    const res = await fetch(`/api/budgets/${deleting.id}`, { method: "DELETE" });
    if (res.ok) {
      setDeleteOpen(false);
      setDeleting(null);
      fetchBudgets();
    }
  }

  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear(year - 1); }
    else setMonth(month - 1);
  };

  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear(year + 1); }
    else setMonth(month + 1);
  };

  const categoryMap = useMemo(() => {
    const map = new Map<string, { name: string; icon: string }>();
    for (const cat of categories) {
      map.set(cat.id, { name: cat.name, icon: cat.icon });
    }
    return map;
  }, [categories]);

  const selectedCategory = categoryMap.get(addCategoryId);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground">加载中...</p>
      </div>
    );
  }

  const totalBudgeted = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">预算</h1>
          <p className="text-sm text-muted-foreground">设定消费预算并跟踪进度</p>
        </div>
        <Button onClick={() => { setAddCategoryId(""); setAddPeriod("MONTHLY"); setAddMonth(String(month)); setAddOpen(true); }}>
            <Plus className="mr-1 h-4 w-4" />
            新建预算
          </Button>
      </div>

      {/* Month navigator */}
      <div className="flex items-center justify-center gap-4">
        <Button variant="outline" size="icon-sm" onClick={prevMonth}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="min-w-32 text-center text-sm font-medium">
          {year}年{month}月
        </span>
        <Button variant="outline" size="icon-sm" onClick={nextMonth}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Total summary */}
      {budgets.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">月度预算总览</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold">
                ¥{totalSpent.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
              </span>
              <span className="text-sm text-muted-foreground">
                / ¥{totalBudgeted.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  totalSpent > totalBudgeted ? "bg-destructive" : "bg-primary",
                )}
                style={{ width: `${totalBudgeted > 0 ? (totalSpent / totalBudgeted) * 100 : 0}%` }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Budget list */}
      {budgets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <PiggyBank className="mb-4 h-12 w-12 text-muted-foreground/40" />
          <p className="text-lg font-medium">暂无预算</p>
          <p className="mt-1 text-sm text-muted-foreground">
            为支出分类设定预算，控制每月开销
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {budgets.map((budget) => {
            const overBudget = budget.spent > budget.amount;
            return (
              <Card key={budget.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{budget.category.icon}</span>
                      <CardTitle className="text-sm font-medium">
                        {budget.category.name}
                      </CardTitle>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => { setEditing(budget); setEditOpen(true); }}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => { setDeleting(budget); setDeleteOpen(true); }}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="mb-2 flex items-baseline justify-between text-sm">
                    <span className={cn("font-semibold", overBudget && "text-destructive")}>
                      ¥{budget.spent.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
                    </span>
                    <span className="text-muted-foreground">
                      ¥{budget.amount.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        overBudget && "bg-destructive",
                        budget.progress > 0.8 && !overBudget && "bg-warning",
                      )}
                      style={{ width: `${budget.progress * 100}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {overBudget
                      ? `超出 ¥${(budget.spent - budget.amount).toLocaleString("zh-CN", { minimumFractionDigits: 2 })}`
                      : `剩余 ¥${(budget.amount - budget.spent).toLocaleString("zh-CN", { minimumFractionDigits: 2 })}`
                    }
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新建预算</DialogTitle>
            <DialogDescription>为支出分类设定月度或年度预算</DialogDescription>
          </DialogHeader>
          <form ref={createFormRef}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>分类</Label>
                <Select value={addCategoryId} onValueChange={(v) => v && setAddCategoryId(v)}>
                  <SelectTrigger>
                    {selectedCategory ? (
                      <span>{selectedCategory.icon} {selectedCategory.name}</span>
                    ) : (
                      <span className="text-muted-foreground">选择支出分类</span>
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((parent) => (
                      <SelectItem key={parent.id} value={parent.id}>
                        {parent.icon} {parent.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="period">预算周期</Label>
                <Select
                  value={addPeriod}
                  onValueChange={(v) => v && setAddPeriod(v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MONTHLY">每月</SelectItem>
                    <SelectItem value="YEARLY">每年</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="amount">预算金额</Label>
                <Input id="amount" name="amount" type="number" step="0.01" min="0.01" placeholder="0.00" required />
              </div>
              {addPeriod === "MONTHLY" && (
                <div className="space-y-2">
                  <Label htmlFor="month">月份</Label>
                  <Select value={addMonth} onValueChange={(v) => v && setAddMonth(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 12 }, (_, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>
                          {i + 1}月
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="year">年份</Label>
                <Input id="year" name="year" type="number" defaultValue={year} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" onClick={() => createFormRef.current && handleCreate(new FormData(createFormRef.current))}>创建</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑预算</DialogTitle>
            <DialogDescription>调整预算金额</DialogDescription>
          </DialogHeader>
          {editing && (
            <form ref={editFormRef}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>分类</Label>
                  <p className="text-sm">{editing.category.icon} {editing.category.name}</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-amount">预算金额</Label>
                  <Input id="edit-amount" name="amount" type="number" step="0.01" defaultValue={editing.amount} required />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" onClick={() => editFormRef.current && handleEdit(new FormData(editFormRef.current))}>保存</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除预算</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除「{deleting?.category.name}」的预算吗？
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
