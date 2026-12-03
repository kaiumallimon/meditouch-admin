"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  RiArrowDownSLine,
  RiArrowRightSLine,
  RiCheckLine,
  RiCodeSSlashLine,
  RiErrorWarningLine,
  RiFileCopyLine,
  RiGlobalLine,
  RiInformationLine,
  RiRefreshLine,
  RiShieldCheckLine,
  RiUser3Line,
} from "@remixicon/react";
import type {
  AuditActorType,
  AuditLogEntity,
  AuditOutcome,
} from "@/modules/audit/audit.types";
import { formatAuditActionLabel } from "@/modules/audit/audit.labels";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Divider } from "@/components/base/divider/divider";
import { DetailSheet } from "@/components/base/sheet/detail-sheet";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { toast } from "@/components/base/toast/toast";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";

const OUTCOME_COLORS: Record<AuditOutcome, "lime" | "orange" | "rose"> = {
  success: "lime",
  denied: "orange",
  error: "rose",
};

const OUTCOME_LABELS: Record<AuditOutcome, string> = {
  success: "Success",
  denied: "Denied",
  error: "Failed",
};

const ACTOR_TYPE_LABELS: Record<AuditActorType, string> = {
  authenticated: "Authenticated",
  anonymous: "Anonymous",
  system: "System",
};

function CopyButton({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`${label} copied`);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}`);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy ${label}`}
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-text-tertiary hover:bg-background-secondary-hover hover:text-text-primary transition-colors cursor-pointer"
    >
      {copied ? (
        <RiCheckLine className="size-3.5 text-status-lime-text" />
      ) : (
        <RiFileCopyLine className="size-3.5" />
      )}
    </button>
  );
}

function InfoTooltip({ text }: { text: string }) {
  return (
    <TooltipTrigger delay={0}>
      <button
        type="button"
        aria-label="More information"
        className="inline-flex size-4 items-center justify-center rounded-full text-text-tertiary hover:text-text-primary focus-visible:outline-none cursor-help"
      >
        <RiInformationLine className="size-3.5" />
      </button>
      <Tooltip size="sm">{text}</Tooltip>
    </TooltipTrigger>
  );
}

function FieldCell({
  label,
  value,
  mono = false,
  copyValue,
  tooltip,
  colSpan2 = false,
}: {
  label: string;
  value?: ReactNode;
  mono?: boolean;
  copyValue?: string;
  tooltip?: string;
  colSpan2?: boolean;
}) {
  return (
    <div className={colSpan2 ? "col-span-2 min-w-0" : "min-w-0"}>
      <div className="flex items-center gap-1 text-caption-1-regular text-text-tertiary">
        <span>{label}</span>
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-1.5">
        <div
          className={
            mono
              ? "truncate font-mono text-caption-1-medium text-text-primary"
              : "truncate text-body-medium text-text-primary"
          }
        >
          {value ?? (
            <span className="font-sans font-normal text-text-tertiary">
              Unavailable
            </span>
          )}
        </div>
        {copyValue && <CopyButton value={copyValue} label={label} />}
      </div>
    </div>
  );
}

function JsonTokenLine({ line }: { line: string }) {
  // Lightweight, dependency-free JSON line colorizer
  const keyValMatch = line.match(/^(\s*)("([^"]+)"):\s*(.*)$/);
  if (keyValMatch) {
    const [, indent, quotedKey, , rest] = keyValMatch;
    let valColor = "text-text-primary";
    if (rest.startsWith('"')) valColor = "text-status-lime-text";
    else if (/^(true|false|null)/.test(rest)) valColor = "text-accent-500";
    else if (/^-?\d/.test(rest)) valColor = "text-status-orange-text";

    return (
      <div>
        <span>{indent}</span>
        <span className="text-status-blue-text">{quotedKey}</span>
        <span className="text-text-tertiary">: </span>
        <span className={valColor}>{rest}</span>
      </div>
    );
  }
  return <div className="text-text-secondary">{line}</div>;
}

function JsonViewer({ data, label }: { data: unknown; label: string }) {
  const formatted = JSON.stringify(data, null, 2);
  const lines = formatted.split("\n");

  return (
    <div className="rounded-xl border border-separator-border bg-background-primary-default overflow-hidden">
      <div className="flex items-center justify-between border-b border-separator-border px-3 py-1.5 bg-background-tertiary-default/60">
        <span className="font-mono text-caption-2-medium text-text-tertiary">
          JSON ({lines.length} lines)
        </span>
        <CopyButton value={formatted} label={label} />
      </div>
      <pre className="slim-scrollbar max-h-56 overflow-auto p-3 font-mono text-caption-1-regular leading-relaxed">
        {lines.map((line, i) => (
          <JsonTokenLine key={i} line={line} />
        ))}
      </pre>
    </div>
  );
}

function CollapsibleSection({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-separator-border bg-background-tertiary-default overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-background-secondary-hover transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <RiArrowDownSLine className="size-4 shrink-0 text-text-tertiary" />
          ) : (
            <RiArrowRightSLine className="size-4 shrink-0 text-text-tertiary" />
          )}
          <span className="text-body-medium font-medium text-text-primary truncate">
            {title}
          </span>
        </div>
        {badge && (
          <Chip color="neutral" variant="caption">
            {badge}
          </Chip>
        )}
      </button>
      {open && <div className="border-t border-separator-border p-3">{children}</div>}
    </div>
  );
}

export interface AuditLogDetailsDrawerProps {
  log: AuditLogEntity | null;
  onClose: () => void;
}

export function AuditLogDetailsDrawer({
  log,
  onClose,
}: AuditLogDetailsDrawerProps) {
  const [detail, setDetail] = useState<AuditLogEntity | null>(log);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/admin/audit/${id}`);
      const json = (await res.json()) as {
        success: boolean;
        data?: AuditLogEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to load audit details");
      }
      setDetail(json.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load audit details"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!log) {
      setDetail(null);
      setError(null);
      return;
    }
    setDetail(log);
    void loadDetail(log.id);
  }, [log, loadDetail]);

  const activeLog = detail ?? log;
  const actorType: AuditActorType =
    activeLog?.actor.type ??
    (activeLog?.actor.userId ? "authenticated" : "anonymous");

  const actorDisplayName =
    activeLog?.actor.name ||
    (actorType === "system"
      ? "System"
      : actorType === "anonymous"
        ? "Anonymous"
        : "Authenticated User");

  const hasTechnicalDetails = Boolean(
    activeLog &&
      (activeLog.requestMeta ||
        activeLog.responseMeta ||
        activeLog.metadata ||
        activeLog.userAgent)
  );

  return (
    <DetailSheet
      isOpen={log !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={
        activeLog ? formatAuditActionLabel(activeLog.action) : "Audit Event"
      }
      subtitle={
        activeLog
          ? `${activeLog.action} • ${activeLog.method} ${activeLog.path}`
          : undefined
      }
      headerExtra={
        activeLog ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <Chip color={OUTCOME_COLORS[activeLog.outcome]} variant="bold">
              {OUTCOME_LABELS[activeLog.outcome]} ({activeLog.statusCode})
            </Chip>
            <Chip color="purple" variant="subtle">
              {activeLog.category}
            </Chip>
            <Chip color="neutral" variant="caption">
              {activeLog.durationMs}ms
            </Chip>
          </div>
        ) : undefined
      }
    >
      {loading && !activeLog ? (
        <div className="space-y-4">
          <Skeleton shape="rect" className="h-28 w-full rounded-2xl" />
          <Skeleton shape="rect" className="h-28 w-full rounded-2xl" />
          <Skeleton shape="rect" className="h-28 w-full rounded-2xl" />
        </div>
      ) : error && !activeLog ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border-error bg-background-tertiary-error p-6 text-center">
          <RiErrorWarningLine className="size-6 text-text-error-primary" />
          <p className="text-body-regular text-text-error-primary">{error}</p>
          {log && (
            <Button
              type="button"
              variant="secondary"
              size="small"
              leadingIcon={RiRefreshLine}
              onClick={() => void loadDetail(log.id)}
              className="rounded-full px-4"
            >
              Retry
            </Button>
          )}
        </div>
      ) : activeLog ? (
        <div className="space-y-5">
          {error && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border-error bg-background-tertiary-error px-3 py-2 text-caption-1-regular text-text-error-primary">
              <span>Showing cached summary ({error})</span>
              <button
                type="button"
                onClick={() => void loadDetail(activeLog.id)}
                className="font-medium underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* 1. Event Summary */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
                Event Summary
              </h3>
              {loading && (
                <span className="text-caption-2-regular text-text-tertiary">
                  Refreshing...
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-4">
              <FieldCell
                label="Action"
                value={activeLog.action}
                mono
                copyValue={activeLog.action}
              />
              <FieldCell
                label="HTTP Status"
                value={`${activeLog.method} • ${activeLog.statusCode}`}
                mono
              />
              <FieldCell
                label="Timestamp"
                value={new Date(activeLog.timestamp).toLocaleString()}
                tooltip={activeLog.timestamp}
              />
              <FieldCell
                label="Duration"
                value={`${activeLog.durationMs} ms`}
                mono
              />
              <FieldCell
                label="Event ID"
                value={activeLog.id}
                mono
                copyValue={activeLog.id}
                colSpan2
              />
              {activeLog.target?.resourceType && (
                <FieldCell
                  label="Target Resource"
                  value={`${activeLog.target.resourceType}${
                    activeLog.target.resourceId
                      ? `:${activeLog.target.resourceId}`
                      : ""
                  }`}
                  mono
                  copyValue={activeLog.target.resourceId}
                  colSpan2
                />
              )}
            </div>
          </section>

          <Divider />

          {/* 2. Actor Information */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
                <RiUser3Line className="size-3.5" />
                <span>Actor Information</span>
              </h3>
              <Chip
                color={actorType === "authenticated" ? "blue" : "neutral"}
                variant="caption"
              >
                {ACTOR_TYPE_LABELS[actorType]}
              </Chip>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-4">
              <FieldCell label="Actor" value={actorDisplayName} />
              <FieldCell
                label="Masked Email"
                value={
                  actorType === "anonymous" && !activeLog.actor.emailMasked
                    ? "Not applicable"
                    : activeLog.actor.emailMasked
                }
              />
              {activeLog.actor.role && (
                <FieldCell
                  label="Assigned Role"
                  value={activeLog.actor.adminRole || activeLog.actor.role}
                />
              )}
              {activeLog.actor.sessionIdMasked && (
                <FieldCell
                  label="Session ID"
                  value={activeLog.actor.sessionIdMasked}
                  mono
                  tooltip="Abbreviated Better Auth session identifier"
                />
              )}
              {activeLog.actor.userId && (
                <FieldCell
                  label="User ID"
                  value={activeLog.actor.userId}
                  mono
                  copyValue={activeLog.actor.userId}
                  colSpan2
                />
              )}
            </div>
          </section>

          <Divider />

          {/* 3. Request Information */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
              <RiGlobalLine className="size-3.5" />
              <span>Request Information</span>
            </h3>
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-4">
              <FieldCell
                label="Endpoint"
                value={`${activeLog.method} ${activeLog.path}`}
                mono
                copyValue={activeLog.path}
                colSpan2
              />
              <FieldCell
                label="Masked IP"
                value={activeLog.ipMasked}
                mono
                tooltip="Last IPv4 octet zeroed or IPv6 hashed for privacy"
              />
              <FieldCell
                label="Device Type"
                value={activeLog.clientInfo?.deviceType}
              />
              <FieldCell
                label="Browser"
                value={activeLog.clientInfo?.browser}
              />
              <FieldCell
                label="Operating System"
                value={activeLog.clientInfo?.os}
              />
              {activeLog.requestId && (
                <FieldCell
                  label="Request / Correlation ID"
                  value={activeLog.requestId}
                  mono
                  copyValue={activeLog.requestId}
                  tooltip="Unique request correlation identifier"
                  colSpan2
                />
              )}
            </div>
          </section>

          {/* 4. Security Context (only when backend collected relevant fields) */}
          {(activeLog.securityContext || activeLog.errorCode) && (
            <>
              <Divider />
              <section className="space-y-2.5">
                <h3 className="flex items-center gap-1.5 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
                  <RiShieldCheckLine className="size-3.5" />
                  <span>Security Context</span>
                </h3>
                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-4">
                  {activeLog.securityContext?.authOutcome && (
                    <FieldCell
                      label="Auth Outcome"
                      value={activeLog.securityContext.authOutcome}
                    />
                  )}
                  {activeLog.securityContext?.sessionCreated !== undefined && (
                    <FieldCell
                      label="Session Created"
                      value={
                        activeLog.securityContext.sessionCreated ? "Yes" : "No"
                      }
                    />
                  )}
                  {(activeLog.securityContext?.failureReason ||
                    activeLog.errorCode) && (
                    <FieldCell
                      label="Failure / Error Code"
                      value={
                        activeLog.securityContext?.failureReason ||
                        activeLog.errorCode
                      }
                      mono
                      colSpan2
                    />
                  )}
                </div>
              </section>
            </>
          )}

          {/* 5. Technical Details (collapsed by default) */}
          <Divider />
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
              <RiCodeSSlashLine className="size-3.5" />
              <span>Technical Details</span>
            </h3>

            {!hasTechnicalDetails ? (
              <div className="rounded-2xl border border-dashed border-separator-border p-4 text-center text-caption-1-regular text-text-tertiary">
                No technical metadata recorded for this event.
              </div>
            ) : (
              <div className="space-y-2">
                {activeLog.requestMeta && (
                  <CollapsibleSection
                    title="Sanitized Request Metadata"
                    badge="Redacted"
                  >
                    <JsonViewer
                      data={activeLog.requestMeta}
                      label="Request Metadata"
                    />
                  </CollapsibleSection>
                )}

                {activeLog.responseMeta && (
                  <CollapsibleSection
                    title="Sanitized Response Metadata"
                    badge="Redacted"
                  >
                    <JsonViewer
                      data={activeLog.responseMeta}
                      label="Response Metadata"
                    />
                  </CollapsibleSection>
                )}

                {activeLog.metadata && (
                  <CollapsibleSection
                    title="Additional Event Metadata"
                    badge="Redacted"
                  >
                    <JsonViewer
                      data={activeLog.metadata}
                      label="Event Metadata"
                    />
                  </CollapsibleSection>
                )}

                {activeLog.userAgent && (
                  <CollapsibleSection title="Raw User Agent" badge="Sanitized">
                    <div className="flex items-start justify-between gap-2 rounded-xl border border-separator-border bg-background-primary-default p-3">
                      <p className="font-mono text-caption-1-regular text-text-secondary break-all">
                        {activeLog.userAgent}
                      </p>
                      <CopyButton
                        value={activeLog.userAgent}
                        label="User Agent"
                      />
                    </div>
                  </CollapsibleSection>
                )}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </DetailSheet>
  );
}
