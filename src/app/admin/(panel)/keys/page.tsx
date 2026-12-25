import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { SITE_URL } from "@/lib/site";
import { KEY_GROUPS, keyStatus } from "@/lib/stored-keys";
import { ActionForm, Check } from "@/components/admin/ui";
import { saveKeysAction, testGeminiAction } from "../../academy-actions";

export const metadata = { title: "Keys and connections" };
export const dynamic = "force-dynamic";

const HELP: Record<string, { where: string; copy: { label: string; value: string }[]; after: string }> = {
  bridge: {
    where: "From your TheBridge merchant dashboard, in its API or developer settings.",
    copy: [{ label: "Callback (webhook) address to enter in TheBridge", value: `${SITE_URL}/api/academy/payment/bridge` }],
    after: "Students can then pay for courses by mobile money and card. PayLock uses the same TheBridge keys.",
  },
  google: {
    where: "From Google Cloud Console (console.cloud.google.com): APIs and Services, Credentials, Create credentials, OAuth client ID, type Web application.",
    copy: [
      { label: "Authorised JavaScript origin to enter in Google", value: SITE_URL },
      { label: "Authorised redirect URI to enter in Google", value: `${SITE_URL}/api/academy/google/callback` },
    ],
    after: "\"Sign in with Google\" then appears on the Academy sign-in and join pages.",
  },
  gemini: {
    where: "From Google AI Studio (aistudio.google.com): Get API key, Create API key.",
    copy: [],
    after: "The Tech Vision Assistant then appears at the end of every lesson for enrolled students.",
  },
};

export default async function KeysPage() {
  await requireAdmin();
  return (
    <div className="max-w-4xl">
      <h1 className="text-4xl">Keys and connections</h1>
      <p className="mt-3 max-w-3xl text-muted">Paste each key from TheBridge or Google and press Save. Keys are stored encrypted on the server, are never shown again, and work straight away with no rebuild. To replace a key, paste the new one. A key set in the Hostinger environment always takes priority over one saved here.</p>
      {KEY_GROUPS.map((g) => {
        const h = HELP[g.id];
        const allSet = g.keys.every((k) => keyStatus(k.name).where !== "missing");
        return (
          <section key={g.id} aria-labelledby={`k-${g.id}`} className="card mt-10 p-6">
            <h2 id={`k-${g.id}`} className="text-2xl">{g.title}: {allSet ? "connected" : "not connected yet"}</h2>
            <p className="mt-2 text-muted">{h.where}</p>
            {h.copy.length > 0 && (
              <dl className="mt-4 grid gap-3">
                {h.copy.map((c) => (
                  <div key={c.label}>
                    <dt className="font-semibold">{c.label}</dt>
                    <dd><input readOnly value={c.value} aria-label={c.label} className="input mt-1 w-full font-mono" /></dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="mt-6">
              <ActionForm action={saveKeysAction} submit={`Save ${g.title} keys`} idPrefix={`${g.id}-`} labels={Object.fromEntries(g.keys.map((k) => [k.name, k.label]))}>
                <input type="hidden" name="group" value={g.id} />
                {g.keys.map((k) => {
                  const st = keyStatus(k.name);
                  const id = `${g.id}-f-${k.name}`;
                  return (
                    <div key={k.name} className="field">
                      <label htmlFor={id}>{k.label}</label>
                      <span id={`${id}-s`} className="hint">
                        {st.where === "hosting" ? "Set in the Hostinger environment." : st.where === "dashboard" ? `Saved${st.ending ? `, ending in ${st.ending}` : ""}. Paste a new value only to replace it.` : "Not set yet."}
                      </span>
                      <input id={id} name={k.name} type={k.secret ? "password" : "text"} autoComplete="off" spellCheck={false} className="input font-mono" aria-describedby={`${id}-s`} />
                      {st.where === "dashboard" && <Check name={`remove_${k.name}`} label={`Remove the saved ${k.label}`} />}
                    </div>
                  );
                })}
              </ActionForm>
            </div>
            <p className="mt-4 text-muted">{h.after}</p>
            {g.id === "gemini" && keyStatus("GEMINI_API_KEY").where !== "missing" && (
              <div className="mt-4"><ActionForm action={testGeminiAction} submit="Test the Gemini key" idPrefix="gt-"><span className="sr-only">Sends one short test question to Gemini.</span></ActionForm></div>
            )}
            {g.id === "google" && allSet && <p className="mt-2"><Link href="/academy/sign-in" className="underline">Open the Academy sign-in page to try Google sign-in</Link></p>}
          </section>
        );
      })}
    </div>
  );
}
