import { useEffect, useRef, useState } from "react";
import { getPayoutBanks } from "@/api/finance";
import type { BankAccountDto } from "@/dto/finance.dto";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const emptyRefundBank: BankAccountDto = {
  bankName: "", accountNumber: "", accountHolderName: "", bin: "",
};

export function isRefundBankReady(bank: BankAccountDto) {
  return bank.bankName.trim().length > 0 && bank.bankName.trim().length <= 120
    && /^[0-9]{1,50}$/.test(bank.accountNumber.trim())
    && bank.accountHolderName.trim().length > 0 && bank.accountHolderName.trim().length <= 120;
}

export default function RefundBankAccountFields({
  value,
  onChange,
  disabled,
  idPrefix,
  prefillHint,
}: {
  value: BankAccountDto;
  onChange: (value: BankAccountDto) => void;
  disabled?: boolean;
  idPrefix: string;
  prefillHint?: string | null;
}) {
  const [banks, setBanks] = useState<{ bin: string; name: string }[]>([]);
  const [banksLoaded, setBanksLoaded] = useState(false);
  const latestRef = useRef({ value, onChange });
  useEffect(() => {
    latestRef.current = { value, onChange };
  }, [value, onChange]);

  useEffect(() => {
    let cancelled = false;
    getPayoutBanks()
      .then((items) => {
        if (cancelled) return;
        const list = Array.isArray(items) ? items : [];
        setBanks(list);
        setBanksLoaded(true);
        const cur = latestRef.current.value;
        if (cur.bin && !cur.bankName.trim()) {
          const hit = list.find((b) => b.bin === cur.bin);
          if (hit) {
            latestRef.current.onChange({ ...cur, bankName: hit.name, bin: hit.bin });
          }
        }
      })
      .catch(() => {
        if (!cancelled) setBanksLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!banksLoaded || banks.length === 0) return;
    if (value.bin && !value.bankName.trim()) {
      const hit = banks.find((b) => b.bin === value.bin);
      if (hit) {
        onChange({ ...value, bankName: hit.name, bin: hit.bin });
      }
    }
  }, [banksLoaded, banks, value, onChange]);

  const matchedByBin = value.bin
    ? banks.find((b) => b.bin === value.bin)
    : undefined;
  const matchedByName = !matchedByBin && value.bankName.trim()
    ? banks.find((b) => b.name.toLowerCase() === value.bankName.trim().toLowerCase())
    : undefined;
  const selectedBin = matchedByBin?.bin ?? matchedByName?.bin ?? "";
  const showManualBankInput =
    banks.length === 0 || (Boolean(value.bankName.trim()) && !selectedBin && banksLoaded);

  return (
    <fieldset disabled={disabled} className="space-y-3 rounded-xl border border-border p-3">
      <legend className="px-1 text-sm font-bold">Tài khoản nhận hoàn tiền</legend>
      {prefillHint ? (
        <p className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-2 text-xs text-sky-900">
          {prefillHint}
        </p>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-bankSelect`}>
          Ngân hàng <span className="text-destructive">*</span>
        </Label>
        {banks.length > 0 ? (
          <select
            id={`${idPrefix}-bankSelect`}
            value={selectedBin || (showManualBankInput ? "__custom__" : "")}
            onChange={(e) => {
              const bin = e.target.value;
              if (bin === "__custom__") {
                onChange({ ...value, bin: "" });
                return;
              }
              const chosen = banks.find((b) => b.bin === bin);
              onChange({
                ...value,
                bin: chosen?.bin || "",
                bankName: chosen?.name || "",
              });
            }}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-orange-400"
          >
            <option value="">— Chọn ngân hàng —</option>
            {banks.map((b) => (
              <option key={b.bin} value={b.bin}>
                {b.name}
              </option>
            ))}
            {showManualBankInput ? (
              <option value="__custom__">Khác (nhập tay tên ngân hàng)</option>
            ) : null}
          </select>
        ) : null}
        {showManualBankInput ? (
          <Input
            id={`${idPrefix}-bankName`}
            value={value.bankName}
            required
            maxLength={120}
            onChange={(e) => onChange({ ...value, bankName: e.target.value, bin: "" })}
            placeholder="VD: Vietcombank"
            className="h-11 rounded-xl"
          />
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-accountNumber`}>
          Số tài khoản <span className="text-destructive">*</span>
        </Label>
        <Input
          id={`${idPrefix}-accountNumber`}
          value={value.accountNumber}
          required
          maxLength={50}
          inputMode="numeric"
          pattern="[0-9]+"
          onChange={(e) => onChange({ ...value, accountNumber: e.target.value })}
          placeholder="Nhập số tài khoản"
          className="h-11 rounded-xl"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-accountHolderName`}>
          Tên chủ tài khoản <span className="text-destructive">*</span>
        </Label>
        <Input
          id={`${idPrefix}-accountHolderName`}
          value={value.accountHolderName}
          required
          maxLength={120}
          onChange={(e) => onChange({ ...value, accountHolderName: e.target.value })}
          placeholder="Tên chủ tài khoản ngân hàng"
          className="h-11 rounded-xl"
        />
      </div>

      <p className="text-xs text-muted-foreground">
        Kiểm tra kỹ thông tin để Manager tạo mã QR hoàn tiền chính xác. Tài khoản sẽ được khóa sau khi yêu cầu được duyệt.
      </p>
    </fieldset>
  );
}
