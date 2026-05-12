"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { getTestById } from "../../../lib/test-loader";
import { TestWrapper } from "../../../tests/shared/TestWrapper";

export default function TestPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const testId = params.testId as string;

  const test = useMemo(() => getTestById(testId), [testId]);

  if (!test) {
    return <div style={{ padding: 24 }}>Ошибка: тест "{testId}" не найден</div>;
  }

  const returnHref = useMemo(() => {
    const from = searchParams.get("from");
    if (!from) return "/";
    // Avoid open-redirects; only allow local paths.
    if (!from.startsWith("/")) return "/";
    return from;
  }, [searchParams]);

  const seqNum =
    typeof (test.config as any)?.seqNum === "number" ? (test.config as any).seqNum : null;

  const stripLeadingSeqPrefix = (name: string) => name.replace(/^\d+\.\s+/, "");

  // Components render `${seqNum}. ` + name in the timer card; keep name without a leading "N. "
  // so the number is not duplicated.
  const originalName = String(test.config.name ?? "");
  const displayName =
    typeof seqNum === "number" ? stripLeadingSeqPrefix(originalName) : originalName;

  const config =
    typeof seqNum === "number" ? { ...test.config, name: displayName } : test.config;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10,
        background: "#f8fafc",
        overflow: "hidden",
      }}
    >
      <button
        type="button"
        aria-label="Закрыть"
        onClick={() => router.push(returnHref)}
        style={{
          position: "fixed",
          top: 16,
          right: 16,
          width: 44,
          height: 44,
          borderRadius: 12,
          border: "1px solid #e5e7eb",
          background: "rgba(255,255,255,0.95)",
          cursor: "pointer",
          fontSize: 28,
          lineHeight: "40px",
          fontWeight: 800,
          color: "#111827",
          boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
        }}
      >
        ×
      </button>

      <div style={{ height: "100dvh", padding: "0" }}>
        <TestWrapper
          config={config}
          TestComponent={test.component}
          onFinished={() => router.push(returnHref)}
        />
      </div>
    </div>
  );
}
