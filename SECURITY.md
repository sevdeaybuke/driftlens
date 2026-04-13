# Security Policy

## Reporting Vulnerabilities

If you discover a security vulnerability, please report it responsibly:

1. **Do NOT** open a public GitHub issue
2. Email: [your-email@example.com] with details
3. Allow 48 hours for initial response

## Security Design

- GitHub OAuth tokens are stored server-side in SQLite (never exposed to frontend)
- JWT tokens are signed with a configurable secret
- All API routes require authentication (except `/api/health` and `/api/auth/*`)
- CORS is restricted to the configured frontend URL
- No credentials are hardcoded in the codebase

## Self-Hosting Checklist

- [ ] Generate a strong JWT secret: `openssl rand -hex 32`
- [ ] Use HTTPS in production (reverse proxy with Nginx/Caddy)
- [ ] Set `NODE_ENV=production`
- [ ] Restrict `FRONTEND_URL` to your actual domain
- [ ] Keep `backend/.env` out of version control (it's in `.gitignore`)
- [ ] Regularly rotate GitHub OAuth client secret
