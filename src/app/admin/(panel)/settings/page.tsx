import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/site";
import { getLegal, LEGAL_TITLES, type LegalKey } from "@/lib/legal";
import { saveLegal, saveSettings } from "../../actions";
import { ActionForm, Check, Input, TextArea } from "@/components/admin/ui";
import { MailPasswordForm } from "@/components/admin/MailPasswordForm";
import { smtpAccount, smtpConfig } from "@/lib/mail";

export const metadata = { title: "Settings and policies" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ policy?: string }> }) {
  await requireAdmin();
  const s = await getSettings();
  const { policy } = await searchParams;
  const key = policy && policy in LEGAL_TITLES ? (policy as LegalKey) : null;
  const legal = key ? await getLegal(key) : null;
  const f = s.founder;
  const mailAccount = smtpAccount();
  const mail = await smtpConfig();

  return (
    <div className="max-w-3xl">
      <h1 className="text-4xl">Settings and policies</h1>
      <nav aria-label="Policies" className="mt-6">
        <h2 className="font-sans text-lg font-semibold">Edit a page or policy</h2>
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          {Object.entries(LEGAL_TITLES).map(([k, t]) => <li key={k}><Link href={`/admin/settings?policy=${k}`} className="underline" aria-current={k === key ? "page" : undefined}>{t}</Link></li>)}
        </ul>
      </nav>

      <section aria-labelledby="mail" className="mt-10 border border-line p-6">
        <h2 id="mail" className="text-2xl">Email sending</h2>
        {mailAccount ? (
          <>
            <p className="mt-2">Sign-in codes, enquiry alerts and client notices are sent from <strong>{mailAccount}</strong>. {mail ? <>Status: <strong>set up</strong>{mail.source === "server" ? " (password held in the hosting settings, which take priority)" : ""}.</> : <>Status: <strong>needs the app password</strong>.</>}</p>
            <div className="mt-4"><MailPasswordForm account={mailAccount} submit={mail ? "Replace and send a test email" : "Save and send a test email"} /></div>
          </>
        ) : <p className="mt-2">No sending account is set in the hosting settings (SMTP_HOST and SMTP_USER).</p>}
      </section>

      {key && legal && (
        <section aria-labelledby="policy" className="mt-10 border-2 border-ink p-6">
          <h2 id="policy" className="text-2xl">{LEGAL_TITLES[key]}</h2>
          <div className="mt-4">
            <ActionForm action={saveLegal.bind(null, key)} submit="Save policy">
              <TextArea f={{ name: "body", label: "Policy text (Markdown)", defaultValue: legal.body, hint: "Have a qualified adviser review legal policies." }} rows={22} />
            </ActionForm>
          </div>
        </section>
      )}

      <div className="mt-12">
        <ActionForm action={saveSettings} submit="Save settings" labels={{ "founder.portraitAlt": "Portrait text alternative" }}>
          <fieldset className="grid gap-5 border-t border-line pt-6">
            <legend className="pr-3 font-display text-2xl">Home page</legend>
            <Input f={{ name: "hero.headline", label: "Headline", defaultValue: s.hero.headline }} />
            <TextArea f={{ name: "hero.copy", label: "Supporting text", defaultValue: s.hero.copy }} rows={3} />
          </fieldset>
          <fieldset className="mt-8 grid gap-5 border-t border-line pt-6">
            <legend className="pr-3 font-display text-2xl">Contact and branding</legend>
            <Input f={{ name: "contact.email", label: "Public email address", type: "email", defaultValue: s.contact.email }} />
            <Input f={{ name: "contact.phone", label: "Phone", defaultValue: s.contact.phone }} />
            <Input f={{ name: "contact.whatsapp", label: "WhatsApp number with country code, digits only", defaultValue: s.contact.whatsapp }} />
            <Input f={{ name: "contact.address", label: "Address", defaultValue: s.contact.address }} />
            <Input f={{ name: "contact.registration", label: "Business registration number", defaultValue: s.contact.registration }} />
            <TextArea f={{ name: "social", label: "Social links", hint: "One per line: label | https://address", defaultValue: s.social.map((x) => `${x.label} | ${x.url}`).join("\n") }} rows={4} />
            <Input f={{ name: "currencies", label: "Currencies for quotations", hint: "Three-letter codes separated by commas. GHS is always included.", defaultValue: s.currencies.join(", ") }} />
            <Check name="newsletterEnabled" label="Show the newsletter sign-up in the footer" defaultChecked={s.newsletterEnabled} />
          </fieldset>
          <fieldset className="mt-8 grid gap-5 border-t border-line pt-6">
            <legend className="pr-3 font-display text-2xl">Founder profile</legend>
            <Input f={{ name: "founder.name", label: "Name", defaultValue: f.name }} />
            <Input f={{ name: "founder.knownAs", label: "Commonly known as", defaultValue: f.knownAs }} />
            <Input f={{ name: "founder.alias", label: "Pen name", defaultValue: f.alias }} />
            <Input f={{ name: "founder.portraitUrl", label: "Portrait image address", defaultValue: f.portraitUrl }} />
            <Input f={{ name: "founder.portraitAlt", label: "Portrait text alternative", defaultValue: f.portraitAlt, hint: "Describe the photo, for example: Benjamin Ofori at a keyboard, smiling." }} />
            <TextArea f={{ name: "founder.shortBio", label: "Short biography (home page)", defaultValue: f.shortBio }} rows={3} />
            <TextArea f={{ name: "founder.bio", label: "Full biography (Markdown)", defaultValue: f.bio, hint: "Leave empty to use the standard text. Do not list qualifications that cannot be verified." }} rows={10} />
            <TextArea f={{ name: "founder.milestones", label: "Professional milestones", hint: "One per line, with year.", defaultValue: f.milestones.join("\n") }} rows={5} />
            <TextArea f={{ name: "founder.education", label: "Education (Markdown)", defaultValue: f.education }} rows={4} />
            <TextArea f={{ name: "founder.music", label: "Music and keyboard (Markdown)", defaultValue: f.music }} rows={4} />
            <TextArea f={{ name: "founder.publications", label: "Dr. Ancient: inspirational publications and personal development (Markdown)", defaultValue: f.publications, hint: "Shown in a separate section, distinct from company services." }} rows={6} />
            <TextArea f={{ name: "founder.cv", label: "CV (Markdown)", defaultValue: f.cv, hint: "Shown at /about/founder/cv. Leave out phone numbers, referees and anything you would not publish." }} rows={14} />
            <Input f={{ name: "founder.cvUrl", label: "CV as a PDF (optional address)", defaultValue: f.cvUrl }} />
            <fieldset className="grid gap-3">
              <legend className="font-semibold">Show publicly</legend>
              <Check name="show.education" label="Education" defaultChecked={f.show.education} />
              <Check name="show.music" label="Music" defaultChecked={f.show.music} />
              <Check name="show.spirituality" label="Dr. Ancient publications section" defaultChecked={f.show.spirituality} />
              <Check name="show.cv" label="CV page" defaultChecked={f.show.cv} />
            </fieldset>
          </fieldset>
        </ActionForm>
      </div>
    </div>
  );
}
