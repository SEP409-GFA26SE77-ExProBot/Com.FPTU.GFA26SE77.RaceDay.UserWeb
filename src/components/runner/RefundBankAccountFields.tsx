"use client";

import { useEffect, useRef, useState } from "react";
import { getRefundBanks, verifyRefundBank } from "@/api/finance";
import type { BankAccountDto } from "@/dto/finance.dto";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/error";

export const emptyRefundBank: BankAccountDto = {
  bankName: "", accountNumber: "", accountHolderName: "", bin: "",
};

export function isRefundBankReady(bank: BankAccountDto) {
  return Boolean(bank.verificationToken && bank.bin && bank.accountHolderName.trim())
    && /^[0-9]{6,19}$/.test(bank.accountNumber.trim());
}

export default function RefundBankAccountFields({
  value, onChange, disabled, idPrefix, prefillHint,
}: {
  value: BankAccountDto;
  onChange: (value: BankAccountDto) => void;
  disabled?: boolean;
  idPrefix: string;
  prefillHint?: string | null;
}) {
  const [banks, setBanks] = useState<{ bin: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getRefundBanks().then((items) => {
      if (cancelled) return;
      setBanks(items);
      if (!items.length) setLoadError("Chưa có ngân hàng hỗ trợ. Vui lòng thử lại.");
    }).catch((err) => {
      if (!cancelled) setLoadError(getApiErrorMessage(err, "Không tải được ngân hàng."));
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  function changeBank(next: BankAccountDto) {
    requestVersion.current++;
    setError(null);
    onChange({ ...next, accountHolderName: "", verificationToken: undefined, verifiedAtUtc: undefined });
  }

  async function verify() {
    if (checking || !value.bin) return;
    const version = ++requestVersion.current;
    setChecking(true);
    setError(null);
    onChange({ ...value, verificationToken: undefined, verifiedAtUtc: undefined });
    try {
      const verified = await verifyRefundBank(value.bin, value.accountNumber.trim());
      if (mounted.current && version === requestVersion.current) onChange(verified);
    } catch (err) {
      if (mounted.current && version === requestVersion.current) setError(getApiErrorMessage(err, "Không kiểm tra được tài khoản."));
    } finally {
      if (mounted.current && version === requestVersion.current) setChecking(false);
    }
  }

  const ready = isRefundBankReady(value);
  return (
    <fieldset disabled={disabled || checking} className="space-y-3 rounded-xl border border-border p-3">
      <legend className="px-1 text-sm font-bold">Tài khoản nhận hoàn tiền</legend>
      {prefillHint ? <p className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-2 text-xs text-sky-900">{prefillHint}</p> : null}
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-bankSelect`}>Ngân hàng <span className="text-destructive">*</span></Label>
        <select id={`${idPrefix}-bankSelect`} value={value.bin || ""} disabled={loading || !banks.length}
          onChange={(e) => {
            const bank = banks.find((b) => b.bin === e.target.value);
            changeBank({ ...value, bin: bank?.bin || "", bankName: bank?.name || "" });
          }}
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-orange-400">
          <option value="">{loading ? "Đang tải ngân hàng…" : "— Chọn ngân hàng —"}</option>
          {banks.map((b) => <option key={b.bin} value={b.bin}>{b.name}</option>)}
        </select>
        {loadError ? <div role="alert" className="text-sm text-destructive">
          {loadError}
          <Button type="button" variant="outline" className="ml-2 min-h-11" onClick={() => {
            setLoading(true); setLoadError(null); setAttempt((n) => n + 1);
          }}>Thử lại</Button>
        </div> : null}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-accountNumber`}>Số tài khoản <span className="text-destructive">*</span></Label>
        <Input id={`${idPrefix}-accountNumber`} value={value.accountNumber} required maxLength={19}
          inputMode="numeric" pattern="[0-9]{6,19}"
          onChange={(e) => changeBank({ ...value, accountNumber: e.target.value })}
          placeholder="Nhập số tài khoản" className="h-11 rounded-xl" />
      </div>
      <Button type="button" variant="outline" className="min-h-11" onClick={() => void verify()}
        disabled={checking || loading || !banks.some((b) => b.bin === value.bin) || !/^[0-9]{6,19}$/.test(value.accountNumber.trim())}>
        {checking ? "Đang kiểm tra…" : "Kiểm tra tài khoản"}
      </Button>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-accountHolderName`}>Tên chủ tài khoản</Label>
        <Input id={`${idPrefix}-accountHolderName`} value={value.accountHolderName} readOnly
          placeholder="Tự điền sau khi kiểm tra" className="h-11 rounded-xl" />
      </div>
      <p role="status" className="text-xs text-muted-foreground">
        {ready ? "Đã xác minh tài khoản nhận hoàn tiền." : "Kiểm tra tài khoản trước khi gửi hoặc lưu thông tin nhận hoàn."}
      </p>
      <p className="text-xs text-muted-foreground">Thông tin nhận hoàn không thể sửa sau khi yêu cầu được duyệt.</p>
    </fieldset>
  );
}
