import { saveMailPasswordAction } from "@/app/admin/actions";
import { ActionForm, Input } from "@/components/admin/ui";

/** Paste the Gmail app password. The value is stored encrypted and never shown again. */
export function MailPasswordForm({ account, submit = "Save app password" }: { account: string; submit?: string }) {
  return (
    <>
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>Signed in to Google as <strong>{account}</strong>, open <a href="https://myaccount.google.com/apppasswords" className="underline" rel="noopener noreferrer" target="_blank">Google app passwords (opens in a new tab)</a>. If Google says it is not available, turn on 2-Step Verification in your Google account first.</li>
        <li>Name it <strong>Tech Vision GH website</strong> and choose Create.</li>
        <li>Copy the 16-letter password Google shows and paste it below. Spaces are removed for you.</li>
      </ol>
      <div className="mt-4">
        <ActionForm action={saveMailPasswordAction} submit={submit} idPrefix="m-">
          <Input f={{ name: "smtpPass", label: "Gmail app password", type: "password", autoComplete: "off", required: true, hint: "Stored encrypted. It is never shown again; paste a new one to replace it." }} />
        </ActionForm>
      </div>
    </>
  );
}
