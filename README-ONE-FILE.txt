Digital Inventory and Sales Management System
=============================================
ONE FILE version: frontend + backend together in app.js
No npm install needed. Only Node.js is required.

HOW TO RUN IN VS CODE
---------------------
1. Unzip this folder anywhere on your computer.
2. Open VS Code > File > Open Folder > select this folder.
3. In VS Code: Terminal > New Terminal.
4. Check Node is installed (optional):   node --version
   If it shows an error, install Node.js LTS from https://nodejs.org
   then restart VS Code.
5. Run the project:
       node app.js
6. Open in your browser:
       http://localhost:3000
7. To stop the server: press Ctrl + C in the terminal.

DEMO LOGIN
----------
Owner : owner / shop123
Staff : staff / staff123
Or use the one-tap Owner Demo / Staff Demo buttons on the login page.
Use "Switch User" inside the app to come back and check as the other role.
(This is a demo login for project presentation, not real security.)

WHAT IS INSIDE app.js
---------------------
- Frontend: complete animated UI (dashboard, floating product tiles,
  products, stock-in, billing, sales history, low-stock alerts)
- Backend APIs:
    GET    /api/health
    POST   /api/auth/login
    GET    /api/products?search=rice     POST /api/products
    PUT    /api/products/:id             DELETE /api/products/:id
    GET    /api/stock-ins                POST /api/stock-ins
    GET    /api/sales                    POST /api/sales
    GET    /api/dashboard                GET /api/low-stock
- Billing deducts stock automatically; selling more than available
  stock is blocked.
- Data is saved in data.json beside app.js (created automatically on
  first run with sample shop data). Delete data.json to reset to
  sample data.

TROUBLESHOOTING
---------------
- "node is not recognized": install Node.js LTS, restart VS Code.
- Port 3000 busy: run  set PORT=3001 && node app.js   (Windows)
  or                  PORT=3001 node app.js          (Mac/Linux)
  then open http://localhost:3001
- Make sure the terminal is inside the folder that contains app.js
  (you should see app.js in the VS Code file explorer).
