# Release Checklist — v1.0.0 (ĂnGìChiTiêu)

## 1. Kiểm tra mã nguồn & kiểm thử tự động
- [x] `npm run typecheck` (`tsc -b`) pass không lỗi.
- [x] `npm test` (unit + component + luồng tích hợp end-to-end) pass toàn bộ.
- [x] `npm run test:rules` pass trên Firebase Firestore Emulator (user A không đọc/list/ghi/xoá được `users/{uid}/entries` của user B; chặn request chưa đăng nhập và payload sai schema).
- [x] `npm run build` sinh đầy đủ `dist/index.html`, `dist/manifest.json`, `dist/sw.js` (`NetworkOnly` cho Firestore & Auth).

## 2. Kiểm tra bảo mật & cấu hình
- [x] `.gitignore` chặn `.env`, `.env.local`, `*firebase-adminsdk*.json`, `serviceAccountKey.json`, `node_modules/`, `dist/`.
- [x] Kiểm tra `git status` không lộ file private key hoặc `.env*`.
- [ ] Trên Firebase Console: bật đủ 4 Auth providers (**Email/Password**, **Phone**, **Google**, **Facebook**).
- [ ] Trên Firebase Console → **Authorized domains**: thêm domain Firebase Hosting (`<project-id>.web.app`, `<project-id>.firebaseapp.com`) và custom domain (nếu có) để Google/Facebook/Phone Auth hoạt động trên production.
- [ ] Trên GitHub Repository → **Settings → Secrets and variables → Actions**: khai báo `FIREBASE_SERVICE_ACCOUNT` và các biến `VITE_FIREBASE_*`.

## 3. Deploy & nghiệm thu thực tế
- [ ] Deploy rules và composite indexes: `firebase deploy --only firestore:rules,firestore:indexes`.
- [ ] Push nhánh `main` và tag `v1.0.0` (`git push origin main --tags`) để GitHub Actions build & deploy Hosting.
- [ ] Test trực tiếp trên URL production HTTPS:
  - Đăng nhập → nhập `"cơm gà 30k"` → hiện trong list + tổng 7 ngày tăng `30.000 đ`.
  - Nhập `"phở 45k mai 12h"` → badge `Sắp ăn` + vào card `Dự kiến`, không cộng vào tổng `eaten`.
  - Bật chế độ Offline trong DevTools → thêm/sửa món → xác nhận offline cache hoạt động và đồng bộ lại khi online.
  - Chạy Lighthouse trên URL HTTPS để kiểm tra cài đặt PWA (`standalone`, icon `192×192` & `512×512`, Service Worker).
