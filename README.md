# ĂnGìChiTiêu (FoodSpend) — `v1.0.0`

Ứng dụng web/PWA ghi nhanh chi tiêu đồ ăn bằng ngôn ngữ tự nhiên tiếng Việt, tự phân loại **Đã ăn** / **Sắp ăn**, tổng hợp theo 7 ngày & tháng hiện tại, đồng bộ realtime và hỗ trợ offline cache với React + TypeScript + Vite + Firebase Auth + Firestore.

---

## 1. Kiến trúc & tính năng

- **Auth đa phương thức**: Email/Password (đăng nhập, đăng ký, quên mật khẩu), Số điện thoại (OTP qua invisible `RecaptchaVerifier`), Google, Facebook; tự lưu hồ sơ `users/{uid}` sau lần đăng nhập đầu tiên và xử lý phiên hết hạn (`onIdTokenChanged` + kiểm tra `unauthenticated`).
- **Quick Input & Parser tiếng Việt**:
  - `"cơm gà 30k"` → `name="cơm gà"`, `amount=30000`, `eatenAt=now`, `status="eaten"`
  - `"phở 45k 12h30 25/12"` → `25/12 12:30` (năm hiện tại), `status` theo so sánh `now`
  - `"trà sữa 35k mai 15h"` → `planned` (`Sắp ăn`)
  - `"xăng 100k hôm qua"` → `eaten`, ngày hôm qua
  - Hỗ trợ `k/K/nghìn/ngàn`, `tr/triệu/trăm`, `1tr5`, `1.5tr`, `30.000`, `45 000`.
- **Dashboard & Realtime Sync**:
  - Card tổng **7 ngày** và **Tháng này** (chỉ tính `eaten`), tự hiện card **Dự kiến** khi có `planned`.
  - List entry nhóm theo ngày, sửa/xoá qua modal hoặc inline, empty state, skeleton loading, dark mode tự động.
  - Xử lý offline cache (`persistentLocalCache` + `persistentMultipleTabManager`), Error Boundary và Toast thông báo.
- **PWA & CI/CD**:
  - `manifest.json` standalone + icon PNG `192×192`, `512×512`, `maskable`.
  - Service Worker (`vite-plugin-pwa`) cache app shell, đặt `NetworkOnly` cho `firestore.googleapis.com` và Firebase Auth.
  - GitHub Actions tự động test, build và deploy lên Firebase Hosting khi push `main`.

---

## 2. Cấu hình Firebase Console

Xem chi tiết tại [FIREBASE_SETUP.md](FIREBASE_SETUP.md). Tóm tắt nhanh:

1. Mở https://console.firebase.google.com/ → chọn project (ví dụ `chitieu-51f27`).
2. **Project Settings → General → Your apps → Web (`</>`)**: tạo Web App để lấy `firebaseConfig`.
3. **Authentication → Sign-in method**:
   - Bật **Email/Password**, **Phone** (khuyến nghị thêm số test khi dev local), **Google** (điền support email), **Facebook** (dán App ID/Secret từ https://developers.facebook.com/ và thêm OAuth Redirect URI của Firebase vào Meta App).
4. **Authentication → Settings → Authorized domains**:
   - Đảm bảo có `localhost` (dev), `<project-id>.firebaseapp.com`, `<project-id>.web.app`, và domain production (Phone Auth không chạy ở domain chưa được authorize).
5. **Firestore Database**: tạo database ở Production mode (gợi ý region `asia-southeast1`).

---

## 3. Biến môi trường & chạy local

### Yêu cầu
- Node.js 20+ (khuyến nghị 24+) và `npm`
- Java JDK 17+ (chỉ cần khi chạy Firestore Emulator test rules)

### Cài đặt & chạy
```bash
npm install
cp .env.example .env.local
```

Điền đầy đủ giá trị vào `.env.local` (từ `firebaseConfig`):
```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MEASUREMENT_ID=
```

Lệnh phát triển & kiểm tra:
```bash
npm run dev          # Chạy local dev server (http://localhost:5173)
npm run typecheck    # Kiểm tra TypeScript (tsc -b)
npm test             # Chạy unit, component và E2E flow tests (Vitest)
npm run test:rules   # Chạy test Security Rules trên Firebase Firestore Emulator
npm run build        # Build production + sinh Service Worker PWA trong dist/
npm run preview      # Xem trước bản production (http://localhost:4173)
```

---

## 4. Deploy lên Firebase Hosting (Thủ công & GitHub Actions)

### Deploy rules, indexes & hosting thủ công
```bash
npm i -g firebase-tools
firebase login
firebase deploy --only firestore:rules,firestore:indexes
npm run build && firebase deploy --only hosting
```

### Deploy tự động qua GitHub Actions
Workflow [.github/workflows/deploy.yml](.github/workflows/deploy.yml) chạy khi push vào `main`:
1. Tạo Service Account Key trong Firebase Console (**Project Settings → Service accounts → Generate new private key**).
2. Vào GitHub Repository → **Settings → Secrets and variables → Actions**, thêm:
   - `FIREBASE_SERVICE_ACCOUNT`: toàn bộ nội dung JSON của Service Account Key.
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`.
3. *(Tuỳ chọn)* Cập nhật [.firebaserc](.firebaserc) hoặc thêm Variable `FIREBASE_PROJECT_ID` nếu đổi project Firebase khác `chitieu-51f27`.

> **Bảo mật:** Không bao giờ commit `.env.local` hay file `*-firebase-adminsdk-*.json` lên Git (đã được chặn trong [.gitignore](.gitignore)).

---

## 5. Checklist trước khi release (`v1.0.0`)

Xem chi tiết tại [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).
- [x] `npm run typecheck`, `npm test`, `npm run build` đều pass.
- [x] `npm run test:rules` pass trên Firestore Emulator (chặn unauthenticated, chặn cross-user đọc/ghi/list, validate schema).
- [x] File `.env.local` và `*-firebase-adminsdk-*.json` không bị track bởi Git.
- [ ] Đã thêm GitHub Secrets (`FIREBASE_SERVICE_ACCOUNT`, `VITE_FIREBASE_*`) và bật 4 Auth providers + Authorized domains trên Firebase Console.
- [ ] Đã deploy `firestore.rules` và `firestore.indexes.json` lên Firebase project thật trước khi sử dụng production.
