import { getAdminServerSession } from "@/core/rbac/guard";
import { ADMIN_ROLE_LABELS } from "@/core/rbac/permissions";
import { Chip } from "@/components/base/badges/chip";
import { Divider } from "@/components/base/divider/divider";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const admin = await getAdminServerSession();

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Administrator session & platform configuration overview."
      />

      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Settings" }]} />

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-6 space-y-4">
        <div>
          <h2 className="text-title-2-semibold text-text-primary">
            Active Admin Account
          </h2>
          <p className="text-body-regular text-text-secondary">
            Authenticated via Better Auth with strict web_admin RBAC.
          </p>
        </div>
        <Divider />
        <div className="space-y-3 text-body-regular">
          <div className="flex justify-between">
            <span className="text-text-secondary">Name</span>
            <span className="text-body-medium text-text-primary">
              {admin?.name}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-secondary">Email</span>
            <span className="text-body-medium text-text-primary">
              {admin?.email}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-text-secondary">Admin RBAC Role</span>
            <Chip color="purple" variant="subtle">
              {admin?.adminRole
                ? ADMIN_ROLE_LABELS[admin.adminRole]
                : admin?.role}
            </Chip>
          </div>
          <div className="space-y-2 pt-1">
            <span className="text-text-secondary text-caption-1-semibold uppercase tracking-wider">
              Granted Permissions ({admin?.permissions.length ?? 0})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {admin?.permissions.map((p) => (
                <Chip key={p} color="neutral" variant="caption">
                  {p}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-6 space-y-4">
        <div>
          <h2 className="text-title-2-semibold text-text-primary">
            Infrastructure Stack
          </h2>
          <p className="text-body-regular text-text-secondary">
            Configured via server-side environment variables (.env).
          </p>
        </div>
        <Divider />
        <div className="space-y-3 text-body-regular">
          <div className="flex justify-between items-center">
            <span className="text-text-secondary">Database</span>
            <Chip color="lime" variant="subtle">
              MongoDB
            </Chip>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-text-secondary">Authentication</span>
            <Chip color="blue" variant="subtle">
              Better Auth (Cookie + Bearer)
            </Chip>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-text-secondary">CDN &amp; Media Storage</span>
            <Chip color="orange" variant="subtle">
              Cloudflare R2
            </Chip>
          </div>
        </div>
      </div>
    </div>
  );
}
