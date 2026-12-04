"use client";

import { useEffect, useState, type FormEvent } from "react";

import { useSession } from "next-auth/react";
import { toast } from "sonner";

import {
  AlertCircle,
  ChartPie,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  Loader2,
  MailX,
  RefreshCw,
  Search,
  UserCheck,
  UserMinus,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Input } from "@/components/ui/input";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Skeleton } from "@/components/ui/skeleton";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useApi } from "@/hooks/useApi";

import SubscriberDetail from "./subscriberDetail";

import {
  formatNewsletterDate,
  SUBSCRIBER_STATUS_LABELS,
  SUBSCRIBER_STATUS_STYLES,
  type NewsletterResponse,
  type NewsletterSubscriber,
  type SubscriberStatus,
} from "../types";

const API_ENDPOINT = "/admin/newsletter/subscribers";

const NUMBER_FORMAT = new Intl.NumberFormat("id-ID");

export default function NewsletterSubscribers() {
  const { fetchApi, status } = useApi();
  const { data: session } = useSession();

  const isSuperAdmin = session?.user?.role === "SUPER_ADMIN";

  const permissions = session?.user?.permissions ?? [];

  const canRead =
    isSuperAdmin || permissions.includes("read_newsletter_subscriber");

  const canUpdate =
    canRead &&
    (isSuperAdmin || permissions.includes("update_newsletter_subscriber"));

  // ==========================================
  // STATE
  // ==========================================
  const [response, setResponse] = useState<NewsletterResponse | null>(null);

  const [searchInput, setSearchInput] = useState("");

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] = useState<SubscriberStatus | "all">(
    "all",
  );

  const [localeFilter, setLocaleFilter] = useState<"id" | "en" | "all">("all");

  const [page, setPage] = useState(1);

  const [take, setTake] = useState(20);

  const [refreshKey, setRefreshKey] = useState(0);

  const [isLoading, setIsLoading] = useState(true);

  const [isExporting, setIsExporting] = useState(false);

  const [error, setError] = useState("");

  const [selectedSubscriber, setSelectedSubscriber] =
    useState<NewsletterSubscriber | null>(null);

  // ==========================================
  // FETCH SUBSCRIBERS
  // ==========================================
  useEffect(() => {
    if (status !== "authenticated" || !canRead) {
      setResponse(null);
      setSelectedSubscriber(null);
      return;
    }

    const controller = new AbortController();

    let cancelled = false;

    const loadSubscribers = async () => {
      setIsLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(page),
        take: String(take),
      });

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (statusFilter !== "all") {
        params.set("status", statusFilter);
      }

      if (localeFilter !== "all") {
        params.set("locale", localeFilter);
      }

      try {
        const res = await fetchApi(`${API_ENDPOINT}?${params.toString()}`, {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error("Failed to load subscribers.");
        }

        const result = (await res.json()) as NewsletterResponse;

        if (cancelled) return;

        const maxPage = Math.max(1, Math.ceil(result.meta.total / take));

        if (page > maxPage) {
          setPage(maxPage);
          return;
        }

        setResponse(result);
      } catch {
        if (cancelled || controller.signal.aborted) {
          return;
        }

        setResponse(null);

        setError("Unable to load newsletter subscribers. Please try again.");
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadSubscribers();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    fetchApi,
    status,
    canRead,
    page,
    take,
    search,
    statusFilter,
    localeFilter,
    refreshKey,
  ]);

  // ==========================================
  // SEARCH & FILTER
  // ==========================================
  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleReset = () => {
    setSearchInput("");
    setSearch("");
    setStatusFilter("all");
    setLocaleFilter("all");
    setPage(1);
  };

  const handleRefresh = () => {
    setRefreshKey((previous) => previous + 1);
  };

  // ==========================================
  // UNSUBSCRIBE
  // ==========================================
  const handleUnsubscribe = async (id: string) => {
    try {
      const res = await fetchApi(
        `${API_ENDPOINT}/${encodeURIComponent(id)}/unsubscribe`,
        {
          method: "PATCH",
        },
      );

      if (!res.ok) {
        const result = await res.json().catch(() => null);

        throw new Error(result?.message || "Failed to unsubscribe.");
      }

      toast.success("Subscriber successfully unsubscribed.");

      setSelectedSubscriber(null);
      handleRefresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to unsubscribe.",
      );

      throw error;
    }
  };

  // ==========================================
  // EXPORT ACTIVE SUBSCRIBERS
  // ==========================================
  const handleExport = async () => {
    if (isExporting || !canRead) {
      return;
    }

    setIsExporting(true);

    try {
      const params = new URLSearchParams();

      if (localeFilter !== "all") {
        params.set("locale", localeFilter);
      }

      const res = await fetchApi(
        `${API_ENDPOINT}/export?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
        },
      );

      if (!res.ok) {
        throw new Error("Failed to export subscribers.");
      }

      const contentType = res.headers.get("content-type") ?? "";

      if (!contentType.includes("text/csv")) {
        throw new Error("Invalid export response.");
      }

      const blob = await res.blob();

      const url = URL.createObjectURL(blob);

      const anchor = document.createElement("a");

      const date = new Date().toISOString().slice(0, 10);

      anchor.href = url;

      anchor.download = `newsletter-subscribers-${date}.csv`;

      document.body.appendChild(anchor);

      anchor.click();
      anchor.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      toast.success("Subscriber export completed.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to export subscribers.",
      );
    } finally {
      setIsExporting(false);
    }
  };

  // ==========================================
  // DERIVED DATA
  // ==========================================
  const stats = response?.stats;

  const cards = [
    {
      title: "Total Subscribers",
      value: stats?.total,
      icon: Users,
      color: "text-slate-600",
    },
    {
      title: "Subscribed",
      value: stats?.subscribed,
      icon: UserCheck,
      color: "text-emerald-600",
    },
    {
      title: "Pending",
      value: stats?.pending,
      icon: Clock,
      color: "text-amber-600",
    },
    {
      title: "Unsubscribed",
      value: stats?.unsubscribed,
      icon: UserMinus,
      color: "text-slate-500",
    },
    {
      title: "Bounced",
      value: stats?.bounced,
      icon: MailX,
      color: "text-red-600",
    },
    {
      title: "Active Rate",
      value: stats === undefined ? undefined : `${stats.activeRate}%`,
      icon: ChartPie,
      color: "text-slate-600",
    },
  ];

  const subscribers = response?.data ?? [];

  const meta = response?.meta;

  const total = meta?.total ?? 0;

  const totalPages = Math.max(1, Math.ceil(total / take));

  const firstRow = total === 0 ? 0 : (page - 1) * take + 1;

  const lastRow = Math.min(page * take, total);

  const hasFilters =
    search !== "" || statusFilter !== "all" || localeFilter !== "all";

  const pageNumbers = Array.from(
    {
      length: Math.min(5, totalPages),
    },
    (_, index) => Math.max(1, Math.min(page - 2, totalPages - 4)) + index,
  );

  if (status === "loading") {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (status !== "authenticated" || !canRead) {
    return (
      <div className="rounded-lg border p-8 text-center">
        <AlertCircle className="mx-auto mb-3 size-8 text-muted-foreground" />

        <p className="font-medium">Access denied</p>

        <p className="mt-1 text-sm text-muted-foreground">
          You do not have permission to view newsletter subscribers.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ==========================================
          PAGE HEADER
          ========================================== */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Newsletter Subscribers
          </h1>

          <p className="text-sm text-muted-foreground">
            Manage your newsletter audience, subscription status, and marketing
            consent.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={handleRefresh}
            disabled={isLoading}
            aria-label="Refresh subscribers">
            <RefreshCw
              className={`mr-2 size-4 ${isLoading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>

          <Button
            onClick={handleExport}
            disabled={isExporting || isLoading || !stats?.subscribed}>
            {isExporting ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Download className="mr-2 size-4" />
            )}
            Export Active
          </Button>
        </div>
      </div>

      {/* ==========================================
          SUMMARY CARDS
          ========================================== */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <Card key={card.title} className="gap-2 py-4">
              <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 pb-0">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {card.title}
                </CardTitle>

                <Icon className={`size-4 shrink-0 ${card.color}`} />
              </CardHeader>

              <CardContent className="px-4">
                {isLoading && !response ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <p className="text-2xl font-semibold tabular-nums">
                    {card.value === undefined
                      ? "—"
                      : typeof card.value === "number"
                        ? NUMBER_FORMAT.format(card.value)
                        : card.value}
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* ==========================================
          CONSENT INFORMATION
          ========================================== */}
      {stats && stats.pending > 0 && stats.subscribed === 0 && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <Clock className="mt-0.5 size-5 shrink-0" />

          <div className="space-y-1">
            <p className="text-sm font-medium">Awaiting email confirmation</p>

            <p className="text-xs leading-relaxed">
              Pending subscribers are not eligible for marketing campaigns until
              their email subscription is confirmed.
            </p>
          </div>
        </div>
      )}

      {/* ==========================================
          SUBSCRIBER TABLE
          ========================================== */}
      <Card>
        <CardHeader>
          <CardTitle>Subscriber Directory</CardTitle>

          <p className="text-sm text-muted-foreground">
            Filter and manage your registered newsletter subscribers.
          </p>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* FILTER TOOLBAR */}
          <div className="flex flex-col flex-wrap gap-3 lg:flex-row lg:items-center">
            <form onSubmit={handleSearch} className="flex min-w-0 flex-1 gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

                <Input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  maxLength={254}
                  placeholder="Search by email..."
                  aria-label="Search subscriber email"
                  className="pl-9"
                />
              </div>

              <Button type="submit" variant="outline">
                Search
              </Button>
            </form>

            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as SubscriberStatus | "all");

                setPage(1);
              }}>
              <SelectTrigger
                className="w-full lg:w-[160px]"
                aria-label="Filter subscriber status">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>

                <SelectItem value="SUBSCRIBED">Subscribed</SelectItem>

                <SelectItem value="PENDING">Pending</SelectItem>

                <SelectItem value="UNSUBSCRIBED">Unsubscribed</SelectItem>

                <SelectItem value="BOUNCED">Bounced</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={localeFilter}
              onValueChange={(value) => {
                setLocaleFilter(value as "id" | "en" | "all");

                setPage(1);
              }}>
              <SelectTrigger
                className="w-full lg:w-[160px]"
                aria-label="Filter subscriber language">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">All Languages</SelectItem>

                <SelectItem value="id">Indonesia</SelectItem>

                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>

            {hasFilters && (
              <Button variant="ghost" onClick={handleReset}>
                Reset
              </Button>
            )}
          </div>

          {/* TABLE CONTENT */}
          <div className="overflow-hidden rounded-md border">
            <Table aria-busy={isLoading}>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Email</TableHead>

                  <TableHead>Status</TableHead>

                  <TableHead>Language</TableHead>

                  <TableHead>Source</TableHead>

                  <TableHead>Registered At</TableHead>

                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {isLoading ? (
                  Array.from({
                    length: 5,
                  }).map((_, rowIndex) => (
                    <TableRow key={rowIndex}>
                      {Array.from({
                        length: 6,
                      }).map((_, columnIndex) => (
                        <TableCell key={columnIndex}>
                          <Skeleton className="h-5 w-full min-w-12" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : error ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-48 text-center">
                      <AlertCircle className="mx-auto mb-3 size-7 text-red-500" />

                      <p className="text-sm text-muted-foreground">{error}</p>

                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={handleRefresh}>
                        Retry
                      </Button>
                    </TableCell>
                  </TableRow>
                ) : subscribers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-48 text-center">
                      <Users className="mx-auto mb-3 size-8 text-muted-foreground/60" />

                      <p className="text-sm font-medium">
                        No subscribers found
                      </p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {hasFilters
                          ? "Try changing your filters."
                          : "New subscribers will appear here."}
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  subscribers.map((subscriber) => (
                    <TableRow key={subscriber.id}>
                      <TableCell className="min-w-[220px]">
                        <div className="max-w-[320px] space-y-1">
                          <p className="break-all text-sm font-medium">
                            {subscriber.email}
                          </p>

                          <p className="text-xs text-muted-foreground">
                            Consent recorded
                          </p>
                        </div>
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            SUBSCRIBER_STATUS_STYLES[subscriber.status]
                          }>
                          {SUBSCRIBER_STATUS_LABELS[subscriber.status]}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        <Badge variant="secondary">
                          {subscriber.locale.toUpperCase()}
                        </Badge>
                      </TableCell>

                      <TableCell className="text-sm text-muted-foreground">
                        {subscriber.source}
                      </TableCell>

                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {formatNewsletterDate(subscriber.createdAt)}
                      </TableCell>

                      <TableCell className="text-right">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`View ${subscriber.email}`}
                          onClick={() => setSelectedSubscriber(subscriber)}>
                          <Eye className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* ==========================================
              PAGINATION
              ========================================== */}
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-muted-foreground">
                Showing {firstRow}–{lastRow} of {NUMBER_FORMAT.format(total)}
              </p>

              <Select
                value={String(take)}
                onValueChange={(value) => {
                  setTake(Number(value));
                  setPage(1);
                }}>
                <SelectTrigger className="w-[100px]" aria-label="Rows per page">
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  {[10, 20, 50, 100].map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size} rows
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <Button
                size="icon"
                variant="outline"
                aria-label="Previous page"
                disabled={page <= 1 || isLoading}
                onClick={() =>
                  setPage((previous) => Math.max(1, previous - 1))
                }>
                <ChevronLeft className="size-4" />
              </Button>

              {pageNumbers.map((pageNumber) => (
                <Button
                  key={pageNumber}
                  size="sm"
                  variant={page === pageNumber ? "default" : "outline"}
                  aria-label={`Page ${pageNumber}`}
                  aria-current={page === pageNumber ? "page" : undefined}
                  disabled={isLoading}
                  onClick={() => setPage(pageNumber)}>
                  {pageNumber}
                </Button>
              ))}

              <Button
                size="icon"
                variant="outline"
                aria-label="Next page"
                disabled={page >= totalPages || isLoading}
                onClick={() =>
                  setPage((previous) => Math.min(totalPages, previous + 1))
                }>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {selectedSubscriber && (
        <SubscriberDetail
          key={selectedSubscriber.id}
          subscriber={selectedSubscriber}
          canUnsubscribe={canUpdate}
          onClose={() => setSelectedSubscriber(null)}
          onUnsubscribe={handleUnsubscribe}
        />
      )}
    </div>
  );
}
