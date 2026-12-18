import { db } from "@/lib/db";
import { formatBytes, formatDate } from "@/lib/content";
import { getSession } from "@/lib/auth";
import { deleteMedia, uploadMedia } from "../../actions";
import { ActionForm, Check, ConfirmButton, TextArea } from "@/components/admin/ui";

export const metadata = { title: "Media library" };

export default async function MediaPage() {
  const [items, s] = await Promise.all([db.media.findMany({ orderBy: { createdAt: "desc" }, take: 200 }), getSession()]);
  return (
    <div className="max-w-5xl">
      <h1 className="text-4xl">Media library</h1>
      <p className="mt-2 text-muted">Screenshots, logos and photographs for the website. Copy an image's address into a Screenshots, Logo or Cover image field. Never upload screenshots that show customer names, phone numbers, balances or private dashboards.</p>
      <section aria-labelledby="up" className="mt-8 max-w-xl">
        <h2 id="up" className="text-2xl">Upload an image</h2>
        <div className="mt-4">
          <ActionForm action={uploadMedia} submit="Upload" labels={{ file: "Image", alt: "Description" }}>
            <div className="field"><label htmlFor="f-file">Image</label>
              <span id="f-file-h" className="hint">PNG, JPEG or WebP, up to 4 MB.</span>
              <input id="f-file" name="file" type="file" accept=".png,.jpg,.jpeg,.webp" className="input py-3" aria-describedby="f-file-h" /></div>
            <TextArea f={{ name: "alt", label: "Text description", hint: "What the image shows, for someone who cannot see it. For a screenshot, name the screen and its main content." }} rows={3} />
            <Check name="decorative" label="This image is purely decorative (no description needed)" />
          </ActionForm>
        </div>
      </section>
      <section aria-labelledby="all" className="mt-12">
        <h2 id="all" className="text-2xl">Images ({items.length})</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((m) => (
            <li key={m.id} className="card overflow-hidden">
              <img src={`/media/${m.stored}`} alt={m.alt} width={m.width ?? 400} height={m.height ?? 250} loading="lazy" className="aspect-[16/10] w-full object-cover object-top" />
              <div className="p-4 text-sm">
                <p className="break-all font-mono">/media/{m.stored}</p>
                <p className="mt-1 text-muted">{m.original} · {formatBytes(m.size)}{m.width ? ` · ${m.width}×${m.height}` : ""} · {formatDate(m.createdAt)}</p>
                <p className="mt-1">{m.alt || <em>Decorative</em>}</p>
                {s?.user.role === "ADMIN" && (
                  <form action={deleteMedia.bind(null, m.id)} className="mt-2">
                    <ConfirmButton label="Delete" className="text-danger underline" confirmText="Delete this image? Pages that use it will show a broken image." />
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
