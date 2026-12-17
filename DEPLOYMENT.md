# Deployment

Follow [CLOUDFLARE_FINAL_DEPLOY.md](CLOUDFLARE_FINAL_DEPLOY.md) for the current S6 V5.0 deployment. The development and deployment branch is `s6-v5-upgrade`.

Required gate: `pnpm verify:deploy`. Apply migrations 0003 and 0004 without deleting historical data. Deploy the API before the web Worker. Preserve existing database accounts, password hashes and JWT_SECRET. Never run fresh-demo seeding against existing production data.
