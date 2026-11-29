# TechCare Portal — Hệ thống Quản lý Bảo hành, Kho Linh kiện & Kiểm tra Cấu hình PC

TechCare Portal là ứng dụng web mô phỏng quy trình vận hành thực tế tại cửa hàng máy tính và trung tâm bảo hành phần cứng, được tổ chức theo cấu trúc **Monorepo Frontend / Backend tách biệt**:

- **Frontend (`frontend/`):** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4 + `lucide-react` (deploy miễn phí trên **Vercel**).
- **Backend (`backend/`):** Node.js + Express + TypeScript + `pg`, đóng gói bằng **Docker** (`backend/Dockerfile`) và cấu hình `render.yaml` (deploy miễn phí trên **Render**).
- **Database:** PostgreSQL 16 (chạy trên **Neon Cloud miễn phí** khi deploy, hoặc chạy bằng container Docker ở local).

---

## 1. Các phân hệ nghiệp vụ

1. **Tổng quan (Dashboard):** Thống kê số lượng phiếu bảo hành theo trạng thái, số mã linh kiện, số Serial kích hoạt, tổng chi phí dịch vụ dự kiến và trạng thái kết nối Backend/PostgreSQL (`/api/health`).
2. **Kiểm tra cấu hình & Báo giá PC:** Nạp danh mục và tồn kho từ PostgreSQL; đối chiếu Socket, chuẩn RAM (`DDR4`/`DDR5`), số khe cắm, cảnh báo cập nhật BIOS (Intel Gen 14 + H610, Ryzen 5000 + B450), mạch VRM, kiểm tra iGPU/VGA, kích thước Form Factor/VGA vs vỏ Case, tính công suất PSU (`x 1.25`), ước tính FPS 1080p tham khảo và in bảng báo giá PDF khổ A4.
3. **Bảo hành & Tiếp nhận IT Helpdesk:** Tra cứu bảo hành theo mã Serial, tạo phiếu sửa chữa kèm Checklist SOP tự động theo 6 nhóm triệu chứng lỗi (kèm lệnh Windows `sfc /scannow`, `DISM`, `chkdsk`, `ipconfig /all`, `netsh winsock reset`), nhập nhanh thông số từ script `techcare-diag.ps1`, lưu nhật ký thao tác (Audit Log) vào bảng `ticket_logs` và in phiếu biên nhận PDF A4.
4. **Quản trị Kho linh kiện & Kích hoạt Bảo hành:** Cập nhật giá bán, số lượng tồn kho linh kiện và kích hoạt bảo hành cho sản phẩm mới bán ra.

---

## 2. Cấu trúc thư mục

```text
techcare-portal/
├── frontend/                    # Frontend độc lập (Next.js — deploy Vercel)
│   ├── public/scripts/
│   │   └── techcare-diag.ps1    # Script PowerShell thu thập cấu hình máy khách
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── data/
│   │   ├── lib/api.ts           # Gọi API Backend qua NEXT_PUBLIC_API_URL
│   │   └── types/
│   ├── Dockerfile               # Dockerfile cho Frontend khi chạy Docker Compose local
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── backend/                     # Backend độc lập (Express API — deploy Render Docker)
│   ├── src/
│   │   ├── server.ts            # REST API Server & cấu hình CORS
│   │   ├── db.ts                # Kết nối PostgreSQL, tự tạo bảng & seed dữ liệu
│   │   ├── compatibility.ts     # Thuật toán kiểm tra tương thích PC
│   │   ├── seed-data.ts         # Dữ liệu khởi tạo ban đầu
│   │   └── types.ts
│   ├── Dockerfile               # Multi-stage Docker image để deploy Render
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── db/
│   └── schema.sql               # Lược đồ 4 bảng PostgreSQL
├── docker-compose.yml           # Chạy trọn bộ 3 container: postgres + backend + frontend
├── render.yaml                  # Cấu hình Render Docker Web Service
├── .gitignore
└── README.md
```

---

## 3. Hướng dẫn chạy Local

### Cách 1: Chạy trực tiếp không cần Docker (Dùng Neon PostgreSQL Cloud miễn phí)
1. Tạo 1 database miễn phí trên [neon.tech](https://neon.tech) và lấy chuỗi `DATABASE_URL`.
2. **Chạy Backend** (cửa sổ terminal 1):
   ```bash
   cd backend
   cp .env.example .env
   # Dán DATABASE_URL của Neon vào backend/.env
   npm install
   npm run dev
   ```
   Backend chạy tại `http://localhost:4000`.
3. **Chạy Frontend** (cửa sổ terminal 2):
   ```bash
   cd frontend
   cp .env.example .env.local
   # Đảm bảo NEXT_PUBLIC_API_URL="http://localhost:4000"
   npm install
   npm run dev
   ```
   Frontend chạy tại `http://localhost:3000`.

### Cách 2: Chạy trọn bộ bằng Docker Compose (1 lệnh)
Phù hợp khi máy đã bật Docker Desktop và muốn chạy toàn bộ hệ thống (gồm cả PostgreSQL offline) trong container:

```bash
docker compose up -d --build
```

Docker Compose sẽ khởi động 3 container:
- `techcare-postgres` (PostgreSQL 16 tại cổng `5433`)
- `techcare-backend` (Node.js/Express API tại cổng `4000`)
- `techcare-frontend` (Next.js tại cổng `3000`)

Truy cập ứng dụng tại `http://localhost:3000` và kiểm tra API tại `http://localhost:4000/api/health`.

---

## 4. Hướng dẫn Deploy miễn phí (Neon + Render Docker + Vercel)

### Bước 1: Tạo Database PostgreSQL miễn phí trên Neon
1. Đăng nhập [neon.tech](https://neon.tech), tạo Project mới (chọn region Singapore).
2. Sao chép chuỗi kết nối **Connection string** (dạng `postgresql://...?sslmode=require`).

### Bước 2: Deploy Backend bằng Docker lên Render (Free)
1. Đẩy toàn bộ thư mục `techcare-portal` lên GitHub.
2. Đăng nhập [render.com](https://render.com) -> **New +** -> **Web Service** -> chọn repository GitHub.
3. Cấu hình các thông số sau:
   - **Name:** `techcare-backend`
   - **Language / Runtime:** `Docker`
   - **Root Directory:** `backend`
   - **Dockerfile Path:** `./Dockerfile`
   - **Instance Type:** `Free`
   - **Health Check Path:** `/api/health`
4. Thêm các **Environment Variables**:
   - `PORT` = `4000`
   - `DATABASE_URL` = *(chuỗi kết nối PostgreSQL từ Neon ở Bước 1)*
   - `CORS_ORIGIN` = `*` *(sau khi deploy xong Vercel ở Bước 3, có thể đổi thành domain chính xác của Vercel, ví dụ `https://techcare-portal.vercel.app`)*
5. Bấm **Deploy Web Service**. Sau khi xong, mở thử `https://<ten-service-render>.onrender.com/api/health` để xác nhận `"status": "ok"`.

### Bước 3: Deploy Frontend lên Vercel (Free)
1. Đăng nhập [vercel.com](https://vercel.com) -> **Add New** -> **Project** -> chọn cùng repository GitHub.
2. Đặt **Root Directory** là `frontend` (Framework Preset: `Next.js`).
3. Trong mục **Environment Variables**, thêm biến:
   - `NEXT_PUBLIC_API_URL` = `https://<ten-service-render>.onrender.com` *(không có dấu `/` ở cuối)*
4. Bấm **Deploy**.

---

## 5. Danh sách API Backend

| Phương thức | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` | `/api/health` | Kiểm tra kết nối PostgreSQL và số lượng bản ghi |
| `GET` | `/api/components` | Lấy danh mục linh kiện, tồn kho và cấu hình mẫu |
| `POST` | `/api/components` | Thêm linh kiện mới |
| `PATCH` | `/api/components/:id` | Cập nhật giá bán và tồn kho linh kiện |
| `DELETE` | `/api/components/:id` | Xóa linh kiện |
| `POST` | `/api/compatibility` | Kiểm tra tương thích cấu hình PC và công suất PSU |
| `GET` | `/api/warranty?serial=<S/N>` | Tra cứu bảo hành theo mã Serial |
| `POST` | `/api/warranty` | Kích hoạt hồ sơ bảo hành mới |
| `GET` | `/api/tickets` | Lấy danh sách phiếu bảo hành và Audit Log |
| `POST` | `/api/tickets` | Tạo phiếu bảo hành mới kèm Checklist SOP |
| `PATCH` | `/api/tickets/:id` | Cập nhật trạng thái, ghi chú, chi phí, tiến độ SOP |
| `DELETE` | `/api/tickets/:id` | Xóa phiếu bảo hành |
