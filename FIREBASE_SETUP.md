# Hướng dẫn cấu hình Firebase Console cho ĂnGìChiTiêu

Hướng dẫn này dùng cho project Firebase (ví dụ `chitieu-51f27`) để chạy Module 1 (Auth) và lưu hồ sơ `users/{uid}` trên Firestore.

## 1. Lấy cấu hình Web App cho `.env.local`

1. Mở [Firebase Console](https://console.firebase.google.com/) và chọn project của bạn.
2. Vào **Project Settings** (biểu tượng bánh răng) → tab **General**.
3. Cuộn xuống mục **Your apps** → bấm **Add app** → chọn **Web (`</>`)** nếu chưa có Web app.
4. Sao chép các giá trị trong `firebaseConfig`, tạo file `.env.local` từ `.env.example` và điền vào:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_MEASUREMENT_ID` (tuỳ chọn)

> Không commit `.env.local` hay file `*-firebase-adminsdk-*.json` lên Git (đã được chặn trong `.gitignore`).

## 2. Bật 4 phương thức đăng nhập (Sign-in providers)

Vào **Build → Authentication → Sign-in method** → **Add new provider** và bật lần lượt:

### A. Email/Password
1. Chọn **Email/Password**.
2. Bật **Email/Password** → **Save**.

### B. Phone (Số điện thoại + OTP)
1. Chọn **Phone** → bật **Enable** → **Save**.
2. *(Khuyến nghị khi test)* Mở mục **Phone numbers for testing** ở ngay bên dưới, thêm cặp số test (ví dụ `+84912345678` → mã OTP `123456`) để test không tốn quota SMS thật và không bị chặn reCAPTCHA trên local.
3. Lưu ý: Firebase Phone Auth dùng `RecaptchaVerifier` ẩn (`invisible`). Khi chạy thực tế, domain hiện tại bắt buộc phải có trong **Authorized domains**.

### C. Google
1. Chọn **Google** → bật **Enable**.
2. Điền **Project support email** → **Save**.

### D. Facebook
1. Mở [Meta for Developers](https://developers.facebook.com/), tạo App mới (loại *Consumer* hoặc *Authenticate and request data from users*).
2. Thêm sản phẩm **Facebook Login** → chọn nền tảng **Web**.
3. Quay lại Firebase Console → **Authentication → Sign-in method → Facebook** → bật **Enable**, copy dòng **OAuth redirect URI** (`https://<project-id>.firebaseapp.com/__/auth/handler`).
4. Dán OAuth redirect URI này vào **Facebook Login → Settings → Valid OAuth Redirect URIs** trên Meta for Developers và lưu lại.
5. Copy **App ID** và **App Secret** từ Meta App (**App settings → Basic**) dán ngược vào Firebase Console → **Save**.

## 3. Thêm Authorized domains (bắt buộc cho Google, Facebook & Phone Auth)

1. Vào **Authentication → Settings → Authorized domains**.
2. Kiểm tra đã có:
   - `localhost` (để chạy dev local bằng `npm run dev`)
   - `<project-id>.firebaseapp.com`
   - `<project-id>.web.app`
3. Nếu deploy lên custom domain hoặc GitHub Pages (`<user>.github.io`), bấm **Add domain** và thêm domain đó vào.
4. Lưu ý: Trên web production, Phone Auth không hoạt động nếu chạy ở domain chưa authorize hoặc không qua HTTPS. Khi test trước lúc có domain riêng, bạn có thể dùng domain tạm `<project-id>.web.app` của Firebase Hosting.

## 4. Tạo Firestore Database (để lưu `users/{uid}`)

1. Vào **Build → Firestore Database → Create database**.
2. Chọn **Production mode** và region gần Việt Nam (khuyến nghị `asia-southeast1` - Singapore).
3. Tạm thời trong lúc chưa triển khai Module 3 (`firestore.rules`), để test ghi `users/{uid}`, đảm bảo Rules cho phép user tự đọc/ghi document của chính họ:

```txt
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```
