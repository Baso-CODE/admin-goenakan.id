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

import { Loader2, Mail, ShieldCheck, UserMinus } from "lucide-react";

import { useState } from "react";

import {
  type NewsletterSubscriber,
  formatNewsletterDate,
  SUBSCRIBER_STATUS_LABELS,
  SUBSCRIBER_STATUS_STYLES,
} from "../types";

interface SubscriberDetailProps {
  subscriber: NewsletterSubscriber;
  canUnsubscribe: boolean;
  onClose: () => void;
  onUnsubscribe: (id: string) => Promise<void>;
}

export default function SubscriberDetail({
  subscriber,
  canUnsubscribe,
  onClose,
  onUnsubscribe,
}: SubscriberDetailProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [confirmUnsubscribe, setConfirmUnsubscribe] = useState(false);

  const isEligibleForUnsubscribe =
    canUnsubscribe &&
    (subscriber.status === "PENDING" || subscriber.status === "SUBSCRIBED");

  const fields = [
    {
      label: "Language",
      value: subscriber.locale.toUpperCase(),
    },
    {
      label: "Source",
      value: subscriber.source,
    },
    {
      label: "Registration Date",
      value: formatNewsletterDate(subscriber.createdAt),
    },
    {
      label: "Consent Date",
      value: formatNewsletterDate(subscriber.consentAt),
    },
    {
      label: "Consent Version",
      value: subscriber.consentVersion,
    },
    {
      label: "Subscribed At",
      value: formatNewsletterDate(subscriber.subscribedAt),
    },
    {
      label: "Unsubscribed At",
      value: formatNewsletterDate(subscriber.unsubscribedAt),
    },
    {
      label: "Last Updated",
      value: formatNewsletterDate(subscriber.updatedAt),
    },
  ];

  const handleUnsubscribe = async () => {
    if (isSubmitting || !isEligibleForUnsubscribe) {
      return;
    }

    setIsSubmitting(true);

    try {
      await onUnsubscribe(subscriber.id);

      onClose();
    } catch {
      // Error notification ditangani parent.
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSubmitting) {
          onClose();
        }
      }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>Subscriber Details</DialogTitle>

          <DialogDescription>
            Subscription information and consent history.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="flex min-w-0 items-center gap-3 rounded-lg border bg-muted/30 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-background">
              <Mail className="size-5 text-muted-foreground" />
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <p className="break-all text-sm font-medium">
                {subscriber.email}
              </p>

              <Badge
                variant="outline"
                className={SUBSCRIBER_STATUS_STYLES[subscriber.status]}>
                {SUBSCRIBER_STATUS_LABELS[subscriber.status]}
              </Badge>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <div key={field.label} className="min-w-0 space-y-1">
                <dt className="text-xs text-muted-foreground">{field.label}</dt>

                <dd className="break-words text-sm font-medium">
                  {field.value || "—"}
                </dd>
              </div>
            ))}
          </dl>

          <div className="flex items-start gap-3 rounded-lg border p-3">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" />

            <div className="space-y-1">
              <p className="text-sm font-medium">Marketing Consent</p>

              <p className="text-xs leading-relaxed text-muted-foreground">
                Consent history is retained for subscription management.
                Marketing emails may only be sent to confirmed subscribers.
              </p>
            </div>
          </div>

          {confirmUnsubscribe && (
            <div className="space-y-2 rounded-md border border-red-200 bg-red-50 p-3 text-red-800">
              <p className="text-sm font-semibold">Unsubscribe this email?</p>

              <p className="text-xs leading-relaxed">
                The subscriber will be excluded from future marketing emails.
                Their consent history will remain available.
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          {confirmUnsubscribe ? (
            <>
              <Button
                variant="outline"
                disabled={isSubmitting}
                onClick={() => setConfirmUnsubscribe(false)}>
                Cancel
              </Button>

              <Button
                variant="destructive"
                disabled={isSubmitting}
                onClick={handleUnsubscribe}>
                {isSubmitting && (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                )}
                Confirm Unsubscribe
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>

              {isEligibleForUnsubscribe && (
                <Button
                  variant="destructive"
                  onClick={() => setConfirmUnsubscribe(true)}>
                  <UserMinus className="mr-2 size-4" />
                  Unsubscribe
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
