"use client";

import { addMemberAction, deleteMemberAction, resetPasswordAction, updateMemberAction, payBulkAction } from "@/lib/actions";
import { ActionForm, ConfirmButton, Submit } from "@/components/ui/ActionForm";
import { Sheet } from "@/components/ui/Sheet";
import { Banknote, KeyRound, Pencil, Trash2 } from "lucide-react";

export function AddMemberForm() {
  return (
    <ActionForm action={addMemberAction}>
      <div>
        <label className="label">Full name</label>
        <input name="name" required className="input" placeholder="Bilal Ahmed" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Role</label>
          <select name="role" className="input" defaultValue="member">
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div>
          <label className="label">Phone</label>
          <input name="phone" type="tel" className="input" placeholder="03xx xxxxxxx" />
        </div>
      </div>
      <div className="rounded-2xl bg-fill/8 p-4">
        <p className="mb-3 text-[13px] leading-snug text-sub">
          Optional: give them a login. Leave blank for people who only need to be tracked (they can still be added to events).
        </p>
        <div className="space-y-3">
          <input name="email" type="email" className="input" placeholder="Email" autoComplete="off" />
          <input name="password" type="password" className="input" placeholder="Temporary password (8+ chars)" autoComplete="new-password" />
        </div>
      </div>
      <Submit>Add person</Submit>
    </ActionForm>
  );
}

export function EditMember({
  m,
  isSelf,
}: {
  m: { id: string; name: string; email: string | null; phone: string | null; role: string; active: number; has_login: number };
  isSelf: boolean;
}) {
  return (
    <>
      <Sheet trigger={<><Pencil className="h-4 w-4" /> Edit</>} triggerClass="btn btn-gray" title="Edit person">
        <div className="space-y-6">
          <ActionForm action={(fd) => updateMemberAction(m.id, fd)}>
            <div>
              <label className="label">Full name</label>
              <input name="name" required defaultValue={m.name} className="input" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Role</label>
                <select name="role" defaultValue={m.role} className="input">
                  <option value="member">Member</option>
                  {m.role === "staff" && <option value="staff">Office Boy</option>}
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="label">Phone</label>
                <input name="phone" defaultValue={m.phone ?? ""} className="input" />
              </div>
            </div>
            <div>
              <label className="label">Email (login)</label>
              <input name="email" type="email" defaultValue={m.email ?? ""} className="input" />
            </div>
            <label className="flex items-center justify-between rounded-2xl bg-fill/8 px-4 py-3.5">
              <span>
                <span className="block text-[15px] font-medium">Active</span>
                <span className="text-[12.5px] text-sub">Inactive people can&apos;t sign in or be added to events.</span>
              </span>
              <input name="active" type="checkbox" defaultChecked={!!m.active} disabled={isSelf} className="h-6 w-6 accent-[rgb(var(--accent))]" />
            </label>
            <Submit>Save</Submit>
          </ActionForm>

          {m.role !== "staff" && <ActionForm action={(fd) => resetPasswordAction(m.id, fd)} className="space-y-3 border-t border-line/10 pt-5">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold"><KeyRound className="h-4 w-4" /> {m.has_login ? "Reset password" : "Give login access"}</h3>
            <input name="password" type="password" className="input" placeholder="New password (8+ chars)" autoComplete="new-password" />
            <Submit className="btn btn-gray w-full">{m.has_login ? "Set new password" : "Enable login"}</Submit>
          </ActionForm>}

          {!isSelf && (
            <div className="border-t border-line/10 pt-5">
              <ConfirmButton
                action={() => deleteMemberAction(m.id)}
                className="btn btn-danger w-full"
                title={`Delete ${m.name}?`}
                message="Only possible if they have no history. Otherwise deactivate them instead."
                confirmLabel="Delete"
              >
                <Trash2 className="h-4 w-4" /> Delete person
              </ConfirmButton>
            </div>
          )}
        </div>
      </Sheet>
    </>
  );
}

export function CollectPayment({ userId, due }: { userId: string; due: number }) {
  return (
    <Sheet trigger={<><Banknote className="h-4 w-4" /> Collect payment</>} triggerClass="btn btn-primary" title="Collect payment" subtitle="Applied to the oldest unpaid events you created first.">
      <ActionForm action={(fd) => payBulkAction(userId, fd)}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Amount</label>
            <input name="amount" inputMode="numeric" required defaultValue={due} className="input" />
          </div>
          <div>
            <label className="label">Method</label>
            <select name="method" className="input" defaultValue="cash">
              <option value="cash">Cash</option>
              <option value="bank">Bank transfer</option>
              <option value="mobile">Mobile wallet</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
        <input name="note" className="input" placeholder="Note (optional)" />
        <Submit>Record payment</Submit>
      </ActionForm>
    </Sheet>
  );
}
