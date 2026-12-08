import type { BankAccountDto } from "@/dto/finance.dto";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const emptyRefundBank: BankAccountDto = {
  bankName: "", accountNumber: "", accountHolderName: "",
};

export function isRefundBankReady(bank: BankAccountDto) {
  return bank.bankName.trim().length > 0 && bank.bankName.trim().length <= 120
    && /^[0-9]{1,50}$/.test(bank.accountNumber.trim())
    && bank.accountHolderName.trim().length > 0 && bank.accountHolderName.trim().length <= 120;
}

export default function RefundBankAccountFields({ value, onChange, disabled, idPrefix }: {
  value: BankAccountDto;
  onChange: (value: BankAccountDto) => void;
  disabled?: boolean;
  idPrefix: string;
}) {
  return (
    <fieldset disabled={disabled} className="space-y-3 rounded-xl border border-border p-3">
      <legend className="px-1 text-sm font-bold">Tài khoản nhận hoàn tiền</legend>
      {([
        ["bankName", "Ngân hàng", "VD: Vietcombank", 120],
        ["accountNumber", "Số tài khoản", "Nhập số tài khoản", 50],
        ["accountHolderName", "Tên chủ tài khoản", "Tên chủ tài khoản ngân hàng", 120],
      ] as const).map(([key, label, placeholder, maxLength]) => (
        <div key={key} className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-${key}`}>{label} <span className="text-destructive">*</span></Label>
          <Input id={`${idPrefix}-${key}`} value={value[key]} required maxLength={maxLength}
            inputMode={key === "accountNumber" ? "numeric" : "text"}
            pattern={key === "accountNumber" ? "[0-9]+" : undefined}
            onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            placeholder={placeholder} className="h-11 rounded-xl" />
        </div>
      ))}
      <p className="text-xs text-muted-foreground">Kiểm tra kỹ thông tin. Tài khoản sẽ được khóa sau khi yêu cầu được duyệt.</p>
    </fieldset>
  );
}
