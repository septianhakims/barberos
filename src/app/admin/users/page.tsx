import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState, FilterBar, FilterInput, NativeSelect, Pagination, Panel, pageParam, param, withParams } from "@/components/dashboard/ui";
import { ActiveSwitch, CreateStaffForm, RoleSelect } from "@/components/dashboard/user-controls";
import { requireRole } from "@/server/auth/guards";
import { listUsers } from "@/server/queries/admin";
import { formatInShopTz } from "@/lib/format";

export const metadata: Metadata = { title: "Users & roles" };

const ROLES = ["SUPER_ADMIN", "ADMIN", "BARBER", "CUSTOMER"] as const;
const ROLE_LABEL = { SUPER_ADMIN: "Super admin", ADMIN: "Admin", BARBER: "Barber", CUSTOMER: "Customer" } as const;

/** PRD §4.12 / §6: super admin manages roles and account access. */
export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const me = await requireRole(["SUPER_ADMIN"]);
  const sp = await searchParams;
  const role = z.enum(ROLES).safeParse(param(sp, "role")).data ?? null;
  const q = param(sp, "q")?.slice(0, 100) ?? "";
  const page = pageParam(sp);
  const { rows, total, pages } = await listUsers({ q, role, page });

  return (
    <>
      <PageTitle title="Users & roles" description="Role changes and deactivation sign the user out of every device." />
      <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[3fr_1fr]">
        <div>
          <FilterBar resetHref="/admin/users">
            <NativeSelect label="Role" name="role" defaultValue={role ?? ""}>
              <option value="">All roles</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </NativeSelect>
            <FilterInput label="Search" name="q" defaultValue={q} placeholder="Name or email" className="w-56" />
          </FilterBar>

          {rows.length === 0 ? (
            <EmptyState>No users match.</EmptyState>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-4 py-3 font-normal">User</th>
                    <th className="px-4 py-3 font-normal">Role</th>
                    <th className="px-4 py-3 font-normal">Last sign-in</th>
                    <th className="px-4 py-3 font-normal">Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((u) => {
                    const self = u.id === me.id;
                    return (
                      <tr key={u.id} className={u.isActive ? undefined : "text-muted-foreground"}>
                        <td className="px-4 py-3">
                          {u.role === "CUSTOMER" ? (
                            <Link href={`/admin/customers/${u.id}`} className="hover:text-primary">
                              {u.name}
                            </Link>
                          ) : (
                            u.name
                          )}
                          {self && <span className="ml-2 text-xs text-primary">you</span>}
                          <span className="block text-xs text-muted-foreground">{u.email}</span>
                        </td>
                        <td className="px-4 py-3">
                          {self || u.role === "BARBER" ? (
                            <span title={u.role === "BARBER" ? "Manage barbers from the Barbers page" : "You can't change your own role"}>
                              {ROLE_LABEL[u.role]}
                            </span>
                          ) : (
                            <RoleSelect userId={u.id} role={u.role} name={u.name} />
                          )}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {u.lastLoginAt ? formatInShopTz(u.lastLoginAt, "d MMM yyyy HH:mm") : "Never"}
                        </td>
                        <td className="px-4 py-3">
                          {self ? <span className="text-xs">—</span> : <ActiveSwitch userId={u.id} isActive={u.isActive} name={u.name} />}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={page} pages={pages} total={total} hrefFor={(p) => withParams("/admin/users", { role, q, page: p })} />
        </div>

        <Panel title="New staff account" description="Admins run the counter; super admins also manage users.">
          <CreateStaffForm />
        </Panel>
      </div>
    </>
  );
}
