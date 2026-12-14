# Voyage server admin page (React + shadcn/ui on Base UI)

The source of the admin page that `net.server.admin.AdminServer` serves. `npm run build` writes it into
`../src/main/resources/admin/` (fixed file names, because the server only serves `[a-z]+.(html|js|css)`), and Maven packs
that folder into the jar. The build output is committed, so building the server needs no Node.

```
npm install
npm run dev      # http://localhost:5173, /api proxied to the running server on :8585 (sign in as usual)
npm run build    # into src/main/resources/admin; restart the server (or rebuild the jar) to serve it
```

Components are shadcn/ui's `base-nova` style on Base UI (`npx shadcn add <name>` adds more).
