# AL WASEEM Business Assistant (private web app)

React + TypeScript (Vite) front end for the private business assistant.
Data, login and the AI function live in Supabase (see `../supabase`).

Full setup, deployment and maintenance guide:
**[`project-docs/04-business-assistant-guide.md`](../project-docs/04-business-assistant-guide.md)**

```bash
cp .env.example .env.local   # add your Supabase URL and anon/publishable key
npm install
npm run dev                  # http://127.0.0.1:5173
npm run build                # production build in dist/
```
