"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  ArrowLeftRight,
  TrendingDown,
  TrendingUp,
  ArrowRightLeft,
  RotateCcw,
  Trash2,
  Filter,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { toast } from "sonner";

type TransactionType = "INCOME" | "EXPENSE" | "TRANSFER" | "REFUND";

interface Account {
  id: string;
  name: string;
  icon: string;
  balance: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  type: "INCOME" | "EXPENSE";
  children: Category[];
}

interface TagInfo {
  id: string;
  name: string;
  color: string;
}

interface Transaction {
  id: string;
  type: TransactionType;
  amount: string;
  date: string;
  note: string | null;
  isReimbursed: boolean;
  createdAt: string;
  account: { id: string; name: string; icon: string };
  toAccount: { id: string; name: string; icon: string } | null;
  category: { id: string; name: string; icon: string; type: string };
  tags: { tag: TagInfo }[];
}

const typeMeta: Record<TransactionType, { label: string; icon: React.ReactNode; color: string }> = {
  INCOME: { label: "收入", icon: <TrendingUp className="h-4 w-4" />, color: "text-success" },
  EXPENSE: { label: "支出", icon: <TrendingDown className="h-4 w-4" />, color: "text-destructive" },
  TRANSFER: { label: "转账", icon: <ArrowRightLeft className="h-4 w-4" />, color: "text-primary" },
  REFUND: { label: "退款", icon: <RotateCcw className="h-4 w-4" />, color: "text-warning" },
};

const typeList: { value: string; label: string }[] = [
  { value: "ALL", label: "全部" },
  { value: "EXPENSE", label: "支出" },
  { value: "INCOME", label: "收入" },
  { value: "TRANSFER", label: "转账" },
  { value: "REFUND", label: "退款" },
];

export default function TransactionsPage() {
  const router = useRouter();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [refundingId, setRefundingId] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editType, setEditType] = useState<TransactionType>("EXPENSE");
  const [editAccountId, setEditAccountId] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editToAccountId, setEditToAccountId] = useState("");
  const [editExpandedParent, setEditExpandedParent] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [importPreview, setImportPreview] = useState(null);
  const [importAccountId, setImportAccountId] = useState("");
  const [importCsvText, setImportCsvText] = useState("");
  const [importing, setImporting] = useState(false);
  const [receiptResult, setReceiptResult] = useState(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [addType, setAddType] = useState<TransactionType>("EXPENSE");
  const [addAccountId, setAddAccountId] = useState("");
  const [addCategoryId, setAddCategoryId] = useState("");
  const [addToAccountId, setAddToAccountId] = useState("");
  const [nlText, setNlText] = useState("");
  const [nlParsing, setNlParsing] = useState(false);
  const [nlResult, setNlResult] = useState<{ type: string; amount: number; categoryId: string; categoryName: string; accountId: string; accountName: string; note: string; date: string } | null>(null);
  const createFormRef = useRef<HTMLFormElement>(null);
  const editFormRef = useRef<HTMLFormElement>(null);

  const fetchData = useCallback(async () => {
    try {
      const [txRes, acctRes, catRes] = await Promise.all([
        fetch(`/api/transactions?type=${typeFilter}`),
        fetch("/api/accounts"),
        fetch(`/api/categories?type=${addType === "INCOME" ? "INCOME" : "EXPENSE"}`),
      ]);
      if (txRes.status === 401) { router.push("/login"); return; }
      const txData = await txRes.json();
      setTransactions(txData.transactions || []);
      setAccounts(await acctRes.json());
      setCategories(await catRes.json());
    } catch {
      console.error("Failed to fetch data");
    } finally {
      setLoading(false);
    }
  }, [router, typeFilter, addType]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Also fetch categories when add type changes
  useEffect(() => {
    if (addOpen) {
      fetch(`/api/categories?type=${addType === "INCOME" ? "INCOME" : "EXPENSE"}`)
        .then((r) => r.json())
        .then(setCategories)
        .catch(() => {});
    }
  }, [addType, addOpen]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, { name: string; icon: string }>();
    for (const parent of categories) {
      for (const child of parent.children) {
        map.set(child.id, { name: child.name, icon: child.icon });
      }
      if (parent.children.length === 0) {
        map.set(parent.id, { name: parent.name, icon: parent.icon });
      } else {
        map.set(parent.id, { name: parent.name, icon: parent.icon });
      }
    }
    return map;
  }, [categories]);

  const selectedCategory = categoryMap.get(addCategoryId);
  const selectedAccount = useMemo(() => accounts.find((a) => a.id === addAccountId), [accounts, addAccountId]);
  const selectedToAccount = useMemo(() => accounts.find((a) => a.id === addToAccountId), [accounts, addToAccountId]);

  async function handleCreate(formData: FormData) {
    if (!addAccountId) { toast.error("请选择账户"); return; }
    if (!addCategoryId) { toast.error("请选择分类"); return; }
    if (!formData.get("amount")) { toast.error("请输入金额"); return; }
    setAdding(true);
    const res = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: addType,
        amount: formData.get("amount"),
        accountId: addAccountId,
        categoryId: addCategoryId,
        date: formData.get("date") || new Date().toISOString().slice(0, 10),
        note: formData.get("note") || null,
        toAccountId: addToAccountId || null,
      }),
    });
    setAdding(false);
    if (res.ok) {
      const data = await res.json();
      setAddOpen(false);
      if (data.anomaly) {
        toast.warning(data.anomaly.message, { duration: 6000 });
      }
      fetchData();
    } else {
      const err = await res.json();
      toast.error(err.error || "创建失败");
    }
  }

  async function handleRefund() {
    if (!refundingId) return;
    const res = await fetch(`/api/transactions/${refundingId}/refund`, { method: "POST" });
    if (res.ok) {
      setRefundingId(null);
      fetchData();
    } else {
      try { const err = await res.json(); toast.error(err.error || "退款失败"); }
      catch { toast.error("退款失败，请重试"); }
    }
  }

  async function handleDelete() {
    if (!deletingId) return;
    const res = await fetch(`/api/transactions/${deletingId}`, { method: "DELETE" });
    if (res.ok) {
      setDeleteOpen(false);
      setDeletingId(null);
      fetchData();
    }
  }

  async function handleEdit(formData: FormData) {
    if (!editingTx) return;
    if (!editAccountId) { toast.error("请选择账户"); return; }
    if (!editCategoryId) { toast.error("请选择分类"); return; }
    if (!formData.get("amount")) { toast.error("请输入金额"); return; }
    setEditing(true);
    const res = await fetch(`/api/transactions/${editingTx.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: editType,
        amount: parseFloat(formData.get("amount") as string),
        accountId: editAccountId,
        categoryId: editCategoryId,
        toAccountId: editToAccountId || null,
        date: formData.get("date"),
        note: formData.get("note") || null,
      }),
    });
    setEditing(false);
    if (res.ok) {
      setEditOpen(false);
      setEditingTx(null);
      fetchData();
    } else {
      try { const err = await res.json(); toast.error(err.error || "编辑失败"); }
      catch { toast.error("编辑失败"); }
    }
  }

  const editCategoryMap = useMemo(() => {
    const map = new Map<string, { name: string; icon: string }>();
    for (const parent of categories) {
      for (const child of parent.children) {
        map.set(child.id, { name: child.name, icon: child.icon });
      }
      map.set(parent.id, { name: parent.name, icon: parent.icon });
    }
    return map;
  }, [categories]);

  const selectedEditCategory = editCategoryMap.get(editCategoryId);
  const selectedEditAccount = useMemo(() => accounts.find((a) => a.id === editAccountId), [accounts, editAccountId]);
  const selectedEditToAccount = useMemo(() => accounts.find((a) => a.id === editToAccountId), [accounts, editToAccountId]);

  // CSV Import handlers
  const importFileRef = useRef<HTMLInputElement>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Read as ArrayBuffer and decode with GBK (Alipay/WeChat exports use GBK)
    const buf = await file.arrayBuffer();
    const text = new TextDecoder("gbk").decode(buf);
    setImportCsvText(text);
    // Auto-detect default account
    if (importAccountId === "" && accounts.length > 0) {
      setImportAccountId(accounts[0].id);
    }
    // Fetch preview
    const res = await fetch("/api/transactions/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csvText: text, accountId: importAccountId || accounts[0]?.id, categoryId: "" }),
    });
    if (res.ok) {
      setImportPreview(await res.json());
    } else {
      const err = await res.json();
      toast.error(err.error || "解析失败");
    }
  }

  async function handleImportConfirm() {
    if (!importCsvText || !importAccountId) return;
    setImporting(true);
    const res = await fetch("/api/transactions/import", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-confirm": "true" },
      body: JSON.stringify({ csvText: importCsvText, accountId: importAccountId, categoryId: "" }),
    });
    setImporting(false);
    if (res.ok) {
      setImportOpen(false);
      setImportPreview(null);
      setImportCsvText("");
      fetchData();
      toast.success("导入成功");
    } else {
      const err = await res.json();
      toast.error(err.error || "导入失败");
    }
  }

  // Receipt OCR handlers
  const receiptFileRef = useRef<HTMLInputElement>(null);

  async function handleReceiptFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptLoading(true);
    setReceiptResult(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = (reader.result as string).split(",")[1];
      try {
        const res = await fetch("/api/ai/parse-receipt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: base64, mimeType: file.type }),
        });
        if (res.ok) {
          setReceiptResult(await res.json());
        } else {
          const err = await res.json();
          toast.error(err.error || "识别失败");
        }
      } catch {
        toast.error("识别失败，请重试");
      } finally {
        setReceiptLoading(false);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleReceiptSave() {
    if (!receiptResult || !receiptResult.amount) return;
    setAdding(true);
    // Use AI-suggested category if user hasn't manually selected one
    let finalCategoryId = addCategoryId;
    if (!finalCategoryId && receiptResult.category) {
      const matched = categories
        .flatMap((c: any) => [c, ...(c.children || [])])
        .find((c: any) => c.name === receiptResult.category);
      if (matched) finalCategoryId = matched.id;
    }
    const res = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "EXPENSE",
        amount: receiptResult.amount,
        accountId: addAccountId || accounts[0]?.id || "",
        categoryId: finalCategoryId || "",
        date: receiptResult.date || new Date().toISOString().slice(0, 10),
        note: receiptResult.note || receiptResult.merchant || null,
      }),
    });
    setAdding(false);
    if (res.ok) {
      const data = await res.json();
      setReceiptOpen(false);
      setReceiptResult(null);
      if (data.anomaly) {
        toast.warning(data.anomaly.message, { duration: 6000 });
      }
      fetchData();
    } else {
      toast.error("保存失败");
    }
  }

  const [suggestingCat, setSuggestingCat] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  async function handleSuggestCategory() {
    const form = createFormRef.current;
    if (!form) return;
    const note = new FormData(form).get("note") as string;
    if (!note || !note.trim()) { toast.error("请先填写备注"); return; }
    setSuggestingCat(true);
    try {
      const res = await fetch("/api/ai/suggest-category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: note }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.categoryId) {
          setAddCategoryId(data.categoryId);
          toast.success(`AI 建议分类：${data.icon} ${data.name}`);
        } else {
          toast.error("AI 未能识别分类，请手动选择");
        }
      } else {
        toast.error("识别失败");
      }
    } catch {
      toast.error("网络错误");
    } finally {
      setSuggestingCat(false);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === transactions.length && transactions.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(transactions.map((t) => t.id)));
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    const res = await fetch("/api/transactions/bulk", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [...selectedIds] }),
    });
    if (res.ok) {
      setSelectedIds(new Set());
      fetchData();
      toast.success(`已删除 ${selectedIds.size} 条记录`);
    } else {
      toast.error("删除失败");
    }
  }

  function handleExportCsv() {
    const selected = transactions.filter((t) => selectedIds.has(t.id));
    const data = selected.length > 0 ? selected : transactions;
    if (data.length === 0) { toast.error("暂无数据可导出"); return; }

    const header = "交易时间,类型,分类,金额,账户,备注,状态";
    const rows = data.map((t) => {
      const date = new Date(t.date).toISOString().slice(0, 10);
      const type = t.type === "INCOME" ? "收入" : t.type === "EXPENSE" ? "支出" : t.type === "REFUND" ? "退款" : "转账";
      const cat = t.category.icon + " " + t.category.name;
      const amt = (t.type === "INCOME" || t.type === "REFUND" ? "+" : "-") + parseFloat(t.amount).toFixed(2);
      const acct = t.account.icon + " " + t.account.name;
      const note = t.note || "";
      return [date, type, cat, amt, acct, note].join(",");
    }).join("\n");

    const csv = "\ufeff" + header + "\n" + rows;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `流水导出_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`已导出 ${data.length} 条记录`);
  }

  async function handleNlSubmit() {
    if (!nlText.trim() || nlParsing) return;
    setNlParsing(true);
    setNlResult(null);
    try {
      const res = await fetch("/api/ai/parse-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: nlText }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || "解析失败");
        return;
      }
      setNlResult(await res.json());
    } catch {
      toast.error("网络错误");
    } finally {
      setNlParsing(false);
    }
  }

  async function confirmNlTransaction() {
    if (!nlResult) return;
    if (!nlResult.amount || !nlResult.categoryId) {
      toast.error("缺少必填信息，请手动填写");
      return;
    }
    if (!nlResult.accountId) {
      toast.error("未识别到账户，请手动选择");
      return;
    }
    setAdding(true);
    const body = {
      type: nlResult.type,
      amount: nlResult.amount,
      accountId: nlResult.accountId,
      categoryId: nlResult.categoryId,
      date: nlResult.date,
      note: nlResult.note || nlText,
    };
    const res = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setAdding(false);
    if (res.ok) {
      setNlText("");
      setNlResult(null);
      fetchData();
      toast.success("记账成功");
    } else {
      try { const err = await res.json(); toast.error(err.error || "创建失败"); }
      catch { toast.error("创建失败"); }
    }
  }

  function formatDate(dateStr: string) {
    const d = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const datePart = d.toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "short" });
    if (d.toDateString() === today.toDateString()) return `今天 ${datePart}`;
    if (d.toDateString() === yesterday.toDateString()) return `昨天 ${datePart}`;
    return `${d.getFullYear()}年${datePart}`;
  }

  const grouped = transactions.reduce(
    (acc, tx) => {
      const key = tx.date.slice(0, 10);
      if (!acc[key]) acc[key] = [];
      acc[key].push(tx);
      return acc;
    },
    {} as Record<string, Transaction[]>,
  );

  const today = new Date().toISOString().slice(0, 10);

  const filteredAccounts = accounts.filter((a) => !a.id.startsWith("deleted-"));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">流水</h1>
          <p className="text-sm text-muted-foreground">查看和管理所有交易记录</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
            导入账单
          </Button>
          <Button variant="outline" size="sm" onClick={() => setReceiptOpen(true)}>
            小票识别
          </Button>

        </div>
      </div>

      {/* Natural Language Input */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <Input
            className="flex-1"
            placeholder="自然语言记账，如：今天午餐花了50块、工资收入8000"
            value={nlText}
            onChange={(e) => setNlText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleNlSubmit()}
          />
          <Button onClick={handleNlSubmit} disabled={nlParsing || !nlText.trim()}>
            {nlParsing ? "识别中..." : "识别"}
          </Button>
        </div>
        {nlResult && (
          <Card>
            <CardContent className="flex items-center justify-between py-3">
              <div className="flex items-center gap-3 text-sm">
                <span className={nlResult.type === "INCOME" ? "text-success font-semibold" : "text-destructive font-semibold"}>
                  {nlResult.type === "INCOME" ? "+" : "-"}¥{nlResult.amount.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
                </span>
                <span className="text-muted-foreground">{nlResult.categoryName}</span>
                <span className="text-muted-foreground">· {nlResult.accountName}</span>
                {nlResult.note && <span className="text-muted-foreground">· {nlResult.note}</span>}
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => setNlResult(null)}>取消</Button>
                <Button size="sm" onClick={confirmNlTransaction} disabled={adding}>
                  {adding ? "保存中..." : "确认记账"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Type filter + select all */}
      <div className="flex items-center justify-between">
        <Tabs value={typeFilter} onValueChange={setTypeFilter}>
          <TabsList>
            {typeList.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Button variant="ghost" size="sm" onClick={toggleSelectAll} className="text-xs text-muted-foreground">
          {selectedIds.size === transactions.length && transactions.length > 0 ? "取消全选" : "全选"}
        </Button>
      </div>

      {/* Selection action bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-sm">
          <span className="text-sm font-medium">已选 {selectedIds.size} 项</span>
          <div className="ml-auto flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              导出 CSV
            </Button>
            <Button variant="destructive" size="sm" onClick={handleBulkDelete}>
              删除
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>
              取消
            </Button>
          </div>
        </div>
      )}

      {/* Transaction list */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <p className="text-muted-foreground">加载中...</p>
        </div>
      ) : transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <ArrowLeftRight className="mb-4 h-12 w-12 text-muted-foreground/40" />
          <p className="text-lg font-medium">暂无流水记录</p>
          <p className="mt-1 text-sm text-muted-foreground">点击「记一笔」开始记账</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([dateKey, txs]) => (
            <div key={dateKey}>
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                {formatDate(dateKey)}
              </div>
              <Card>
                <CardContent className="divide-y p-0">
                  {txs.map((tx) => {
                    const meta = typeMeta[tx.type];
                    return (
                      <div
                        key={tx.id}
                        className="flex items-center gap-3 px-4 py-3"
                      >
                        <div
                          className="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded border border-muted-foreground/30 transition-colors hover:border-foreground/50"
                          onClick={(e) => { e.stopPropagation(); toggleSelect(tx.id); }}
                        >
                          {selectedIds.has(tx.id) && (
                            <svg className="h-3 w-3 text-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </div>
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-sm">
                          {tx.category.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium truncate">
                              {tx.category.name}
                            </span>
                            <span className={`text-xs ${meta.color}`}>{meta.label}</span>
                            {tx.isReimbursed && (
                              <span className="rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">已退款</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>{tx.account.icon} {tx.account.name.startsWith("cmp") ? accounts.find(a => a.id === tx.account.id)?.name || tx.account.name : tx.account.name}</span>
                            {tx.toAccount && (
                              <>
                                <span>→</span>
                                <span>{tx.toAccount.icon} {tx.toAccount.name.startsWith("cmp") ? accounts.find(a => a.id === tx.toAccount.id)?.name || tx.toAccount.name : tx.toAccount.name}</span>
                              </>
                            )}
                            {tx.note && <span>· {tx.note}</span>}
                          </div>
                          <div className="text-[10px] text-muted-foreground/60">
                            {new Date(tx.createdAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-semibold tabular-nums ${meta.color}`}>
                            {tx.type === "INCOME" || tx.type === "REFUND" ? "+" : tx.type === "EXPENSE" ? "-" : ""}
                            ¥{parseFloat(tx.amount).toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => {
                              setEditingTx(tx);
                              setEditType(tx.type);
                              setEditAccountId(tx.account.id);
                              setEditCategoryId(tx.category.id);
                              setEditToAccountId(tx.toAccount?.id || "");
                              setEditExpandedParent(null);
                              setEditOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                          </Button>
                          {tx.type === "EXPENSE" && !tx.isReimbursed && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => {
                                setRefundingId(tx.id);
                                setDeleteOpen(true);
                              }}
                            >
                              <RotateCcw className="h-3.5 w-3.5 text-warning hover:text-foreground" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => {
                              setDeletingId(tx.id);
                              setDeleteOpen(true);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      )}

      {/* Create Transaction Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>记一笔</DialogTitle>
            <DialogDescription>记录一笔新的交易</DialogDescription>
          </DialogHeader>
          <form ref={createFormRef}>
            <div className="space-y-4 py-2">
              {/* Type selector */}
              <Tabs
                value={addType}
                onValueChange={(v) => setAddType(v as TransactionType)}
                className="w-full"
              >
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="EXPENSE" className="text-xs">支出</TabsTrigger>
                  <TabsTrigger value="INCOME" className="text-xs">收入</TabsTrigger>
                  <TabsTrigger value="TRANSFER" className="text-xs">转账</TabsTrigger>
                  <TabsTrigger value="REFUND" className="text-xs">退款</TabsTrigger>
                </TabsList>
              </Tabs>

              {/* Amount */}
              <div className="space-y-2">
                <Label htmlFor="amount">金额</Label>
                <Input
                  id="amount"
                  name="amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  required
                  autoFocus
                />
              </div>

              {/* Category */}
              <div className="space-y-2">
                <Label>分类</Label>
                <Select value={addCategoryId} onValueChange={(v) => v && setAddCategoryId(v)}>
                  <SelectTrigger>
                    {selectedCategory ? (
                      <span>{selectedCategory.icon} {selectedCategory.name}</span>
                    ) : (
                      <span className="text-muted-foreground">选择分类</span>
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

              {/* Account */}
              <div className="space-y-2">
                <Label htmlFor="accountId">
                  {addType === "TRANSFER" ? "转出账户" : "账户"}
                </Label>
                <Select value={addAccountId} onValueChange={(v) => v && setAddAccountId(v)}>
                  <SelectTrigger>
                    {selectedAccount ? (
                      <span>{selectedAccount.icon} {selectedAccount.name}</span>
                    ) : (
                      <span className="text-muted-foreground">选择账户</span>
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.icon} {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Target account (transfer only) */}
              {addType === "TRANSFER" && (
                <div className="space-y-2">
                  <Label htmlFor="toAccountId">转入账户</Label>
                  <Select value={addToAccountId} onValueChange={(v) => v && setAddToAccountId(v)}>
                    <SelectTrigger>
                      {selectedToAccount ? (
                        <span>{selectedToAccount.icon} {selectedToAccount.name}</span>
                      ) : (
                        <span className="text-muted-foreground">选择目标账户</span>
                      )}
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.icon} {a.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Date */}
              <div className="space-y-2">
                <Label htmlFor="date">日期</Label>
                <Input
                  id="date"
                  name="date"
                  type="date"
                  defaultValue={today}
                  required
                />
              </div>

              {/* Note */}
              <div className="space-y-2">
                <Label htmlFor="note">备注</Label>
                <div className="flex gap-2">
                  <Textarea
                    id="note"
                    name="note"
                    placeholder="可选：备注信息"
                    rows={2}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0 self-start mt-0.5"
                    onClick={handleSuggestCategory}
                    disabled={suggestingCat}
                  >
                    {suggestingCat ? "识别中..." : "AI 分类"}
                  </Button>
                </div>
              </div>
            </div>
            <DialogFooter className="mt-4">
              <Button type="button" disabled={adding} onClick={() => createFormRef.current && handleCreate(new FormData(createFormRef.current))}>
                {adding ? "保存中..." : "保存"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Transaction Dialog */}
      <Dialog open={editOpen} onOpenChange={(v) => { setEditOpen(v); if (!v) setEditingTx(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>编辑交易</DialogTitle>
            <DialogDescription>修改交易信息</DialogDescription>
          </DialogHeader>
          {editingTx && (
            <form ref={editFormRef}>
              <div className="space-y-4 py-2">
                <Tabs value={editType} onValueChange={(v) => setEditType(v as TransactionType)} className="w-full">
                  <TabsList className="grid w-full grid-cols-4">
                    <TabsTrigger value="EXPENSE" className="text-xs">支出</TabsTrigger>
                    <TabsTrigger value="INCOME" className="text-xs">收入</TabsTrigger>
                    <TabsTrigger value="TRANSFER" className="text-xs">转账</TabsTrigger>
                    <TabsTrigger value="REFUND" className="text-xs">退款</TabsTrigger>
                  </TabsList>
                </Tabs>

                <div className="space-y-2">
                  <Label htmlFor="edit-amount">金额</Label>
                  <Input id="edit-amount" name="amount" type="number" step="0.01" min="0.01" defaultValue={editingTx.amount} required autoFocus />
                </div>

                <div className="space-y-2">
                  <Label>分类</Label>
                  <Select value={editCategoryId} onValueChange={(v) => v && setEditCategoryId(v)}>
                    <SelectTrigger>
                      {selectedEditCategory ? (
                        <span>{selectedEditCategory.icon} {selectedEditCategory.name}</span>
                      ) : (
                        <span className="text-muted-foreground">选择分类</span>
                      )}
                    </SelectTrigger>
                    <SelectContent>
                      {editExpandedParent ? (() => {
                        const parent = categories.find((c) => c.id === editExpandedParent);
                        return (
                          <>
                            <div
                              className="flex items-center gap-1 px-2 py-1.5 text-xs text-muted-foreground cursor-pointer hover:text-foreground"
                              onPointerDown={(e) => { e.preventDefault(); setEditExpandedParent(null); }}
                            >
                              ← 返回大类
                            </div>
                            {parent?.children.map((child) => (
                              <SelectItem key={child.id} value={child.id}>
                                {child.icon} {child.name}
                              </SelectItem>
                            ))}
                          </>
                        );
                      })() : (
                        categories.map((parent) =>
                          parent.children.length > 0 ? (
                            <div
                              key={parent.id}
                              className="flex items-center justify-between px-2 py-1.5 text-sm cursor-pointer hover:bg-accent rounded-md"
                              onPointerDown={(e) => { e.preventDefault(); setEditExpandedParent(parent.id); }}
                            >
                              <span>{parent.icon} {parent.name}</span>
                              <span className="text-xs text-muted-foreground">›</span>
                            </div>
                          ) : (
                            <SelectItem key={parent.id} value={parent.id}>
                              {parent.icon} {parent.name}
                            </SelectItem>
                          )
                        )
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-accountId">{editType === "TRANSFER" ? "转出账户" : "账户"}</Label>
                  <Select value={editAccountId} onValueChange={(v) => v && setEditAccountId(v)}>
                    <SelectTrigger>
                      {selectedEditAccount ? (
                        <span>{selectedEditAccount.icon} {selectedEditAccount.name}</span>
                      ) : (
                        <span className="text-muted-foreground">选择账户</span>
                      )}
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.icon} {a.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {editType === "TRANSFER" && (
                  <div className="space-y-2">
                    <Label htmlFor="edit-toAccountId">转入账户</Label>
                    <Select value={editToAccountId} onValueChange={(v) => v && setEditToAccountId(v)}>
                      <SelectTrigger>
                        {selectedEditToAccount ? (
                          <span>{selectedEditToAccount.icon} {selectedEditToAccount.name}</span>
                        ) : (
                          <span className="text-muted-foreground">选择目标账户</span>
                        )}
                      </SelectTrigger>
                      <SelectContent>
                        {accounts.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.icon} {a.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="edit-date">日期</Label>
                  <Input id="edit-date" name="date" type="datetime-local" defaultValue={(() => { const d = new Date(editingTx.date); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); })()} required />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-note">备注</Label>
                  <Textarea id="edit-note" name="note" placeholder="可选：备注信息" defaultValue={editingTx.note || ""} rows={2} />
                </div>
              </div>
              <DialogFooter className="mt-4">
                <Button type="button" disabled={editing} onClick={() => editFormRef.current && handleEdit(new FormData(editFormRef.current))}>
                  {editing ? "保存中..." : "保存"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* CSV Import Dialog */}
      <Dialog open={importOpen} onOpenChange={(v) => { setImportOpen(v); if (!v) { setImportPreview(null); setImportCsvText(""); } }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>导入账单</DialogTitle>
            <DialogDescription>支持支付宝或微信导出的 CSV 账单文件</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>选择 CSV 文件</Label>
              <Input ref={importFileRef} type="file" accept=".csv,.txt" onChange={handleFileSelect} className="mt-1" />
              <p className="mt-1 text-xs text-muted-foreground">
                支付宝路径：我的 → 账单 → 月账单 → 导出CSV（或"开具交易流水证明"）
              </p>
            </div>

            {importPreview && (
              <>
                <div className="rounded-lg border bg-muted/50 p-3 text-sm">
                  <p>共识别 <strong>{importPreview.total}</strong> 条有效交易</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    以下为前 5 条示例：
                  </p>
                  {importPreview.preview?.map((t: {type: string; amount: number; note: string; date: string}, i: number) => (
                    <div key={i} className="mt-1 flex items-center gap-2 text-xs">
                      <span className={t.type === "INCOME" ? "text-success" : "text-destructive"}>
                        {t.type === "INCOME" ? "+" : "-"}¥{t.amount}
                      </span>
                      <span className="text-muted-foreground truncate">{t.note || "(无备注)"}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="import-account">导入到账户</Label>
                  <Select value={importAccountId} onValueChange={(v) => v && setImportAccountId(v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="选择账户" />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map((a: {id: string; name: string; icon: string}) => (
                        <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button className="w-full" onClick={handleImportConfirm} disabled={importing}>
                  {importing ? "导入中..." : `确认导入 ${importPreview.total} 条记录`}
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Receipt OCR Dialog */}
      <Dialog open={receiptOpen} onOpenChange={(v) => { setReceiptOpen(v); if (!v) { setReceiptResult(null); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>小票识别</DialogTitle>
            <DialogDescription>上传小票或收据照片，AI 自动识别金额和分类</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Input ref={receiptFileRef} type="file" accept="image/*" onChange={handleReceiptFile} className="mt-1" />
            </div>

            {receiptLoading && (
              <div className="flex items-center justify-center py-8">
                <p className="text-sm text-muted-foreground">正在识别...</p>
              </div>
            )}

            {receiptResult && (
              <div className="rounded-lg border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">金额</span>
                  <span className="text-xl font-bold">¥{receiptResult.amount}</span>
                </div>
                {receiptResult.merchant && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">商家</span>
                    <span className="text-sm font-medium">{receiptResult.merchant}</span>
                  </div>
                )}
                {receiptResult.date && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">日期</span>
                    <span className="text-sm">{receiptResult.date}</span>
                  </div>
                )}
                {receiptResult.category && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">分类</span>
                    <span className="text-sm">{receiptResult.category}</span>
                  </div>
                )}
                <Button className="w-full" onClick={handleReceiptSave} disabled={adding || !receiptResult.amount}>
                  确认记账
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* FAB */}
      <button
        onClick={() => { setAddType("EXPENSE"); setAddAccountId(""); setAddCategoryId(""); setAddToAccountId(""); setAddOpen(true); }}
        className="fixed bottom-6 right-6 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-foreground text-background shadow-lg transition-all hover:scale-105 active:scale-95"
      >
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
        </svg>
      </button>

      {/* Delete / Refund Confirmation */}
      <AlertDialog open={deleteOpen} onOpenChange={(v) => { setDeleteOpen(v); if (!v) { setDeletingId(null); setRefundingId(null); }}}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{refundingId ? "确认退款" : "删除交易"}</AlertDialogTitle>
            <AlertDialogDescription>
              {refundingId
                ? "确定要退款这笔支出吗？将自动创建一条退款记录并恢复账户余额。"
                : "确定要删除这笔交易吗？删除后账户余额将自动调整。"
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={refundingId ? handleRefund : handleDelete}
              className={refundingId ? "bg-warning text-warning-foreground" : "bg-destructive text-destructive-foreground"}
            >
              {refundingId ? "退款" : "删除"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
