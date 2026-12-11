# Vishwakarma Plast — Multi-Company Sales CRM

Cloud-based, multi-company CRM system supporting three strictly isolated company environments with role-based and action-level access control.

## Stack
- **Backend:** Node.js, Express, MongoDB (Master + Per-Company Isolated Databases)
- **Frontend:** React (JSX + dedicated CSS files)

## Server Setup
1. `cd server`
2. `npm install`
3. Configure `.env` (see `.env.example`)
4. Seed initial Super Admin and 3 companies:
   - `npm run seed:superadmin`
   - `npm run seed:companies`
5. Start server: `npm run dev`
6. Run tests: `npm test`

