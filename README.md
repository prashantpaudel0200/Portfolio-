# Prashant Paudel Portfolio

Personal portfolio website served by Express, with a projects API and a contact form endpoint.

## Run locally

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). `npm start` runs the server without watch mode. Set `PORT` to use a different port.

## Routes

- `GET /` — portfolio homepage
- `GET /projects` — project listing page, loaded from the projects API
- `GET /api/projects` — project collection as JSON
- `GET /api/projects/:slug` — one project as JSON
- `POST /api/contact` — validates and stores a contact form submission

Project content lives in `data/projects.json`. Contact submissions are appended to `data/contact-submissions.jsonl` on the server and excluded from Git. The contact endpoint stores messages locally; it does not send email.
