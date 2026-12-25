"use client";

export default function GlobalError() {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "3rem 1.5rem", maxWidth: "40rem", margin: "0 auto", lineHeight: 1.5 }}>
        <main>
          <h1>This page needs to be reloaded</h1>
          <p>The website was probably updated while this page was open, so the last action did not go through and nothing from it was saved. Reload the page and try again.</p>
          <p><button type="button" onClick={() => window.location.reload()} style={{ fontSize: "1.1rem", padding: "0.6rem 1.2rem" }}>Reload the page</button> <a href="/">Home page</a></p>
        </main>
      </body>
    </html>
  );
}
