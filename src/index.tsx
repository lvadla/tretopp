import { Hono } from 'hono'
import { html } from 'hono/html'

const app = new Hono()
const stylesheet = Bun.file(new URL('../public/style.css', import.meta.url))

app.get('/style.css', () => new Response(stylesheet))

app.get('/', (c) => c.html(html`<!doctype html>${
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>Tretopp</title>
      <link rel="stylesheet" href="/style.css" />
    </head>
    <body>
      <main>
        <h1>Tretopp</h1>
        <section aria-labelledby="capacity-fee">
          <h2 id="capacity-fee">Elvia capacity fee</h2>
          <p>No meter readings loaded yet.</p>
        </section>
      </main>
    </body>
  </html>
}`))

export default {
  hostname: '127.0.0.1',
  fetch: app.fetch,
}
