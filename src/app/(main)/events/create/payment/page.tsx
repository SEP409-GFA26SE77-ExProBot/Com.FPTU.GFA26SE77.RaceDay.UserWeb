import { Suspense } from "react";
import { PAGE_SHELL } from "@/lib/page-shell";
import PackagePaymentClient from "./PackagePaymentClient";

export const metadata = {
  description: "Thanh toán gói tổ chức giải trên RaceDay",
};

export default function PackagePaymentPage() {
  return (
    <div className={`${PAGE_SHELL} py-8 sm:py-10`}>
      <Suspense
        fallback={
          <p className="text-sm font-medium text-muted-foreground">
            Đang mở trang thanh toán…
          </p>
        }
      >
        <PackagePaymentClient />
      </Suspense>
    </div>
  );
}
