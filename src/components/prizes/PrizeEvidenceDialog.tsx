"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { submitEvidence, type EvidenceFile } from "@/api/prize-evidence";
import { evidenceError, fileError, imageTypes, isUploadPath, maxFiles, type EvidenceTarget } from "@/lib/prize-evidence";
import { toastError } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function Preview({ file }: { file: File }) {
  const attach = useCallback((node: HTMLImageElement | null) => {
    if (!node) return;
    const url = URL.createObjectURL(file);
    node.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  // Blob previews are local to this input and never sent to the image optimizer.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={attach} width={56} height={56} alt="" className="size-14 rounded-lg object-cover" />;
}

const actions = {
  "prize-payment": {
    title: "Xác nhận chuyển tiền thưởng",
    description: "Vui lòng thực hiện chuyển khoản và đính kèm ảnh biên lai giao dịch trước khi xác nhận.",
    button: "Xác nhận đã chuyển tiền",
  },
  "prize-receipt": {
    title: "Xác nhận đã nhận tiền thưởng",
    description: "Vui lòng đính kèm ảnh thông báo hoặc lịch sử giao dịch nhận tiền để xác nhận đã nhận thưởng.",
    button: "Xác nhận đã nhận tiền",
  },
  "prize-dispute": {
    title: "Báo chưa nhận được tiền thưởng",
    description: "Báo cáo sẽ được gửi tới Manager RaceDay và BTC. Trong lúc chờ, bạn vẫn có thể sửa số tài khoản nếu nhập sai.",
    button: "Gửi báo cáo",
  },
};

interface Props {
  target: EvidenceTarget;
  children: ReactNode;
  onClose: () => void;
  onConfirm: (links: string[], note: string, signal: AbortSignal) => Promise<void>;
  onRefresh: () => void;
}

export function PrizeEvidenceDialog({ target, children, onClose, onConfirm, onRefresh }: Props) {
  const id = useId();
  const [files, setFiles] = useState<EvidenceFile[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const optional = target.purpose === "prize-dispute";
  const action = actions[target.purpose];

  function select(batch: File[]) {
    if (files.length + batch.length > maxFiles) {
      setError("Chỉ được chọn tối đa 5 ảnh. Chưa thêm ảnh nào trong lần chọn này.");
      return;
    }
    for (const file of batch) {
      const problem = fileError(file);
      if (problem) {
        setError(file.name + " — " + problem + " Chưa thêm ảnh nào trong lần chọn này.");
        return;
      }
    }
    setError("");
    setFiles([...files, ...batch.map((file) => ({ file }))]);
  }

  function change(file: File, patch: Partial<EvidenceFile>) {
    setFiles((prev) => prev.map((item) => item.file === file ? { ...item, ...patch } : item));
  }

  const disabled = busy || (!optional && !files.length) || files.length > maxFiles ||
    note.length > 500 || files.some((item) => item.replace);

  async function send() {
    if (disabled || active.current) return;
    if (files.some((item) => !item.file || (item.url && !isUploadPath(item.url)))) {
      setFiles(files.filter((item) => item.file).map((item) =>
        item.url && !isUploadPath(item.url) ? { file: item.file } : item));
      setError("Liên kết cũ đã bị loại bỏ. Hãy chọn lại ảnh còn thiếu và gửi lại để tải ảnh lên kho riêng tư.");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    try {
      await submitEvidence(target, files, note, controller.signal, change, onConfirm);
      if (!controller.signal.aborted) {
        onRefresh();
        onClose();
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      const failure = evidenceError(err);
      if (failure.refresh) {
        toastError(failure.message);
        onRefresh();
        onClose();
        return;
      }
      setFiles((prev) => {
        const uploading = prev.some((item) => item.uploading);
        return prev.map((item) => {
          if (item.uploading) {
            return { ...item, uploading: false, error: failure.message, replace: failure.replace };
          }
          // A rejected confirmation does not identify which image is invalid.
          if (!uploading && failure.replace) {
            return { file: item.file, replace: true, error: "Vui lòng thay ảnh." };
          }
          return item;
        });
      });
      setError(failure.message);
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !active.current) onClose(); }}>
      <DialogContent showCloseButton={!busy} className="max-h-[90dvh] grid-cols-1 overflow-y-auto wrap-anywhere sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="pr-6">{action.title}</DialogTitle>
          <DialogDescription>{action.description}</DialogDescription>
        </DialogHeader>
        {children}
        {optional && (
          <div className="space-y-2">
            <Label htmlFor={id + "-note"}>Ghi chú (không bắt buộc) · {note.length}/500</Label>
            <Textarea id={id + "-note"} maxLength={500} rows={3} disabled={busy}
              value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor={id}>Ảnh minh chứng {optional ? "(tùy chọn)" : "(bắt buộc)"} · {files.length}/5</Label>
          <p id={id + "-privacy"} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
            Ảnh minh chứng được lưu riêng tư. Vui lòng che thông tin ngân hàng và dữ liệu cá nhân không cần thiết trước khi tải lên.
          </p>
          <Input id={id} type="file" multiple accept={imageTypes.join(",")} disabled={busy || files.length >= maxFiles}
            className="h-11 cursor-pointer py-2" aria-describedby={id + "-privacy " + id + "-help"}
            onChange={(e) => {
              select(Array.from(e.currentTarget.files ?? []));
              e.currentTarget.value = "";
            }} />
          <p className="text-xs text-muted-foreground" id={id + "-help"}>JPG, JPEG, PNG hoặc WEBP · Tối đa 5 MB mỗi ảnh.</p>
          <ul className="space-y-2" aria-live="polite">
            {files.filter((item) => item.file).map((item, index) => (
              <li key={index} className="flex items-center gap-2 rounded-xl border p-2">
                <Preview file={item.file} />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-semibold">{item.file.name}</p>
                  <p>{Math.ceil(item.file.size / 1024)} KB · {item.uploading ? "Đang tải lên…" : item.url ? "Đã tải lên" : item.error ? "Lỗi" : "Đã chọn"}</p>
                  {item.error && <p className="text-red-700">{item.error}</p>}
                </div>
                <Button type="button" variant="ghost" className="min-h-11 text-red-700" disabled={busy}
                  aria-label={"Xóa " + item.file.name} onClick={() => {
                    setFiles(files.filter((entry) => entry !== item));
                    setError("");
                  }}>Xóa</Button>
              </li>
            ))}
          </ul>
          {error && <p role="alert" className="text-red-700">{error}</p>}
        </div>
        <DialogFooter>
          <Button type="button" className="min-h-11" variant="outline" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button type="button" className="min-h-11 bg-gradient-to-r from-orange-600 to-red-600 text-white"
            disabled={disabled} onClick={send}>
            {busy ? "Đang gửi…" : files.some((item) => item.error && !item.replace) ? "Thử lại và gửi" : action.button}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
