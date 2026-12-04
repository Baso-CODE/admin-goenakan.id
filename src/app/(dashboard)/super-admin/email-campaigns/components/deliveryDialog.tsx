"use client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useApi } from "@/hooks/useApi";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ContentRecord, responseData } from "../types";
import AnalyticsPanel, { type NewsletterAnalytics } from "./analyticsPanel";
type Summary = {
  id: string;
  status: string;
  version: number;
  scheduledAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  cancelledAt: string | null;
  total: number;
  counts: Record<string, number>;
  analytics?: NewsletterAnalytics;
};
const labels: Record<string, string> = {
  PENDING: "Pending",
  RETRY: "Retry",
  SENDING: "In flight",
  ACCEPTED: "SMTP accepted",
  FAILED: "Failed",
  SKIPPED: "Skipped",
  UNKNOWN: "Unknown",
};
export default function DeliveryDialog({
  record,
  onClose,
  onChanged,
}: {
  record: ContentRecord;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { fetchApi } = useApi();
  const { data: session } = useSession();
  const permissions = session?.user?.permissions ?? [];
  const superAdmin = session?.user?.role === "SUPER_ADMIN";
  const can = (action: string) =>
    superAdmin || permissions.includes(`${action}_newsletter_delivery`);
  const canRead =
    superAdmin ||
    (permissions.includes("read_newsletter_campaign") && can("read"));
  const [summary, setSummary] = useState<Summary | null>(null);
  const [audience, setAudience] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState("");
  const [action, setAction] = useState<"now" | "schedule" | "cancel" | null>(
    null,
  );
  const lock = useRef(false);
  const endpoint = `/admin/newsletter/campaigns/${encodeURIComponent(record.id)}`;
  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const result = await responseData<{ data: Summary }>(
          await fetchApi(`${endpoint}/delivery`, { cache: "no-store", signal }),
        );
        if (signal?.aborted) return;
        setSummary(result.data);
        setError("");
        if (result.data.status === "DRAFT") {
          const estimated = await responseData<{ data: { eligible: number } }>(
            await fetchApi(
              `/admin/newsletter/campaigns/audience?locale=${record.locale}`,
              { cache: "no-store", signal },
            ),
          );
          if (!signal?.aborted) setAudience(estimated.data.eligible);
        }
      } catch (e) {
        if (!signal?.aborted)
          setError(e instanceof Error ? e.message : "Unable to load delivery.");
      }
    },
    [endpoint, fetchApi, record.locale],
  );
  useEffect(() => {
    if (!canRead) return;
    const controller = new AbortController();
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const cycle = async () => {
      await load(controller.signal);
      if (!stopped) timer = setTimeout(cycle, 5000);
    };
    void cycle();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [canRead, load]);
  const sameDraft =
    summary?.status === "DRAFT" && summary.version === record.version;
  async function execute(next: "test" | "now" | "schedule" | "cancel") {
    if (
      lock.current ||
      !canRead ||
      !summary ||
      !can(next === "cancel" ? "update" : "create")
    )
      return;
    if (next !== "cancel" && !sameDraft) {
      toast.error("Draft changed. Close and refresh the campaign.");
      return;
    }
    let scheduledAt: string | null = null;
    if (next === "schedule") {
      const parsed = new Date(date);
      if (
        !date ||
        !Number.isFinite(parsed.getTime()) ||
        parsed.getTime() <= Date.now()
      ) {
        toast.error("Choose a future date and time.");
        return;
      }
      scheduledAt = parsed.toISOString();
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const path =
        next === "test" ? "test-email" : next === "cancel" ? "cancel" : "queue";
      const payload =
        next === "cancel"
          ? {}
          : next === "test"
            ? { version: record.version }
            : { version: record.version, scheduledAt };
      await responseData(
        await fetchApi(`${endpoint}/${path}`, {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      );
      toast.success(
        next === "test"
          ? "Test email accepted by SMTP. Check your inbox."
          : next === "cancel"
            ? "Cancellation requested."
            : "Campaign queued.",
      );
      setAction(null);
      if (next !== "test") onChanged();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const fmt = (v: string | null | undefined) =>
    v
      ? new Intl.DateTimeFormat("id-ID", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "Asia/Jakarta",
        }).format(new Date(v)) + " WIB"
      : "—";
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const done = summary
    ? ["ACCEPTED", "FAILED", "SKIPPED", "UNKNOWN"].reduce(
        (n, k) => n + (summary.counts[k] ?? 0),
        0,
      )
    : 0;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}>
      <DialogContent className="sm:max-w-[650px] max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Campaign Delivery</DialogTitle>
          <DialogDescription>
            {record.name} — {record.subject}
          </DialogDescription>
        </DialogHeader>
        {!canRead ? (
          <p>Access denied.</p>
        ) : (
          <div className="space-y-4">
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            {!summary ? (
              <p className="text-sm text-muted-foreground">
                Loading delivery status…
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="outline">{summary.status}</Badge>
                  <span className="text-xs text-muted-foreground">
                    Scheduled: {fmt(summary.scheduledAt)}
                  </span>
                </div>
                {summary.status === "DRAFT" ? (
                  <>
                    <div className="rounded-md border p-3">
                      <p className="text-sm font-medium">
                        Estimated audience: {audience ?? "—"} (
                        {record.locale.toUpperCase()})
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        The audience is captured at queue time; consent is
                        checked again before each send.
                      </p>
                    </div>
                    {!sameDraft && (
                      <p className="text-sm text-destructive">
                        Draft version changed. Close this dialog and refresh.
                      </p>
                    )}
                    {can("create") && (
                      <>
                        <div className="rounded-md border p-3 space-y-2">
                          <p className="text-sm font-medium">Test email</p>
                          <p className="text-xs break-all text-muted-foreground">
                            To your allowlisted admin account:{" "}
                            {session?.user?.email ?? "—"}. Uses saved content;
                            no subscriber is modified.
                          </p>
                          <Button
                            variant="outline"
                            disabled={busy || !sameDraft}
                            onClick={() => void execute("test")}>
                            Send Test Email
                          </Button>
                        </div>
                        <div className="space-y-2">
                          <label
                            htmlFor="campaign-schedule"
                            className="text-sm font-medium">
                            Schedule time ({timezone})
                          </label>
                          <Input
                            id="campaign-schedule"
                            type="datetime-local"
                            value={date}
                            disabled={busy}
                            onChange={(e) => setDate(e.target.value)}
                          />
                          <p className="text-xs text-muted-foreground">
                            The browser timezone is used; the saved schedule
                            displays in WIB.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              disabled={busy || !sameDraft || !audience}
                              onClick={() => setAction("now")}>
                              Send Now
                            </Button>
                            <Button
                              variant="outline"
                              disabled={
                                busy || !sameDraft || !audience || !date
                              }
                              onClick={() => setAction("schedule")}>
                              Schedule Campaign
                            </Button>
                          </div>
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <p className="text-sm font-medium">
                        Processed {done} / {summary.total}
                      </p>
                      <progress
                        className="w-full h-2"
                        value={done}
                        max={Math.max(1, summary.total)}
                        aria-label="Recipient progress"
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {Object.entries(labels).map(([key, label]) => (
                        <div key={key} className="rounded-md border p-3">
                          <p className="text-xs text-muted-foreground">
                            {label}
                          </p>
                          <p className="text-xl font-semibold tabular-nums">
                            {summary.counts[key] ?? 0}
                          </p>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      SMTP accepted does not mean inbox delivery. Unknown
                      results must be reviewed; they are not retried
                      automatically.
                    </p>
                    <AnalyticsPanel summary={summary} />
                    {can("update") &&
                      ["SCHEDULED", "SENDING"].includes(summary.status) && (
                        <Button
                          variant="destructive"
                          disabled={busy}
                          onClick={() => setAction("cancel")}>
                          Cancel Campaign
                        </Button>
                      )}
                  </>
                )}
                {action && (
                  <div className="rounded-md border p-3 space-y-3">
                    <p className="text-sm font-semibold">
                      {action === "cancel"
                        ? "Cancel remaining sends?"
                        : action === "schedule"
                          ? "Confirm scheduled campaign?"
                          : "Confirm immediate campaign?"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {action === "cancel"
                        ? "Messages already in flight or accepted cannot be recalled."
                        : "This locks the draft and queues all eligible subscribers for its language. Verify the saved email content and audience before continuing."}
                    </p>
                    {action === "schedule" && (
                      <p className="text-sm">
                        {date && Number.isFinite(new Date(date).getTime())
                          ? fmt(new Date(date).toISOString())
                          : "Invalid date"}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        disabled={busy}
                        onClick={() => setAction(null)}>
                        Back
                      </Button>
                      <Button
                        disabled={busy}
                        variant={
                          action === "cancel" ? "destructive" : "default"
                        }
                        onClick={() => void execute(action)}>
                        {busy ? "Processing…" : "Confirm"}
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
