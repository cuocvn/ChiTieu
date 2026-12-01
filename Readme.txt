1. Đặc tả phần mềm (Software Requirements Specification)
1.1. Tổng quan
Tên tạm: FoodSpend / ĂnGìChiTiêu
Mục tiêu: Ghi chi tiêu đồ ăn bằng một dòng nhập tự nhiên, tự lấy thời gian hiện tại nếu không nhập, hỗ trợ món đã ăn và món sắp ăn, tổng hợp theo 7 ngày và tháng hiện tại. Đa nền tảng qua web/PWA, đăng nhập bằng email/SĐT/Google/Facebook, dữ liệu lưu Firestore, code trên GitHub.

1.2. Yêu cầu chức năng (Functional)
Mã	Chức năng	Mô tả
F1	Đăng nhập	Email/password, số điện thoại (OTP), Google, Facebook
F2	Nhập nhanh	Một ô nhập: tên món + số tiền + thời gian tuỳ chọn
F3	Parser	Tách tiền (30k, 1tr5, 45.000), thời gian (12h30, 25/12, mai, tối qua), phần còn lại là tên món
F4	Phân loại	Nếu thời gian ≤ hiện tại → eaten; nếu > hiện tại → planned
F5	Danh sách	Xem theo ngày, sửa/xoá entry, badge “sắp ăn”
F6	Tổng hợp	Tổng 7 ngày gần nhất, tổng tháng hiện tại (chỉ tính eaten; planned hiển thị riêng “dự kiến”)
F7	Đồng bộ	Firestore realtime, hoạt động offline (cache)
F8	PWA	Cài trên điện thoại/desktop, responsive
1.3. Yêu cầu phi chức năng
Bảo mật: Firestore Security Rules chỉ cho user đọc/ghi dữ liệu của chính họ (request.auth.uid == userId).

Hiệu năng: List 500 entry tải < 1s; tổng hợp dùng query có index.

Đa nền tảng: Web mobile-first; PWA installable; có thể wrap React Native sau.

Ngôn ngữ: UI tiếng Việt; parser hiểu viết tắt tiếng Việt (k, tr, nghìn, hôm qua).

1.4. Mô hình dữ liệu Firestore
text
users/{uid}                         // profile (optional)
  displayName, email, createdAt

users/{uid}/entries/{entryId}
  name: string
  amount: number                  // VND, integer
  eatenAt: Timestamp              // thời điểm ăn / dự kiến ăn
  status: 'eaten' | 'planned'
  note?: string
  createdAt: Timestamp
  monthKey: string                // 'YYYY-MM' để query tháng nhanh
Truy vấn:

7 ngày: where('status','==','eaten').where('eatenAt','>=', sevenDaysAgo)

Tháng: where('status','==','eaten').where('monthKey','==', currentMonthKey)
Cách đặt monthKey và aggregate theo tháng tham khảo mô hình lưu monthKey/monthlyExpenseByMonth để tránh đọc toàn bộ collection.

1.5. Auth
Firebase Auth hỗ trợ sẵn email/password, phone, Google, Facebook; có thể dùng FirebaseUI để giảm code UI đăng nhập.
Lưu ý phone auth: phải bật Phone provider, thêm domain vào Authorized domains, và dùng RecaptchaVerifier (invisible) trước khi gửi OTP. localhost không dùng được cho phone auth trên web production — cần domain thật (có thể dùng Firebase Hosting domain tạm).

1.6. Deploy
Có thể deploy bằng Firebase Hosting (khuyến nghị vì cùng hệ sinh thái) hoặc GitHub Pages. GitHub Actions có thể build và deploy tự động lên Firebase Hosting bằng FirebaseExtended/action-hosting-deploy với secret FIREBASE_SERVICE_ACCOUNT.

2. Chia module
Module	Tên	Trách nhiệm
M1	Auth & User	Đăng nhập/đăng xuất, quản lý session, UI login
M2	Quick Input & Parser	Ô nhập, parser tiền/thời gian/tên món, preview trước khi lưu
M3	Data Layer (Firestore)	CRUD entries, query 7 ngày/tháng, realtime sync, security rules
M4	Dashboard & List	Hiển thị list theo ngày, badge planned, tổng 7 ngày/tháng, sửa/xoá
M5	PWA & Deploy	Manifest, service worker, GitHub Actions, Firebase Hosting
3. Năm prompt thực hiện + prompt 6 hoàn thành
Cách dùng: mỗi prompt đưa cho AI code (Cursor/Claude/Copilot…) kèm context repo hiện tại. Prompt nên yêu cầu AI viết code + test + giải thích ngắn.

Prompt 1 — Module 1: Auth
text
Bối cảnh: Ứng dụng web/PWA quản lý chi tiêu đồ ăn, dùng Firebase Auth + Firestore, React + TypeScript + Vite.

Nhiệm vụ: Xây module Auth hoàn chỉnh.
Yêu cầu:
1. Tạo Firebase project config (đọc từ env: VITE_FIREBASE_API_KEY, ...).
2. UI đăng nhập với 4 tab/phương thức: Email/Password, Số điện thoại (OTP), Google, Facebook. Dùng FirebaseUI nếu giảm code, hoặc SDK thuần.
3. Phone auth: dùng RecaptchaVerifier invisible, xử lý lỗi domain chưa authorized, OTP sai/hết hạn.
4. Sau login: lưu user vào collection users/{uid} nếu chưa có (displayName, email, createdAt).
5. Protected route: nếu chưa login → redirect /login.
6. Viết hướng dẫn cấu hình Firebase Console (bật provider, thêm authorized domain).
Xuất code cho các file: firebase.ts, AuthContext.tsx, LoginPage.tsx, ProtectedRoute.tsx, .env.example.
Prompt 2 — Module 2: Quick Input & Parser
text
Bối cảnh: Module 2 của app chi tiêu đồ ăn. Đã có auth.

Nhiệm vụ: Xây ô nhập nhanh + parser tiếng Việt.
Input ví dụ:
- "cơm gà 30k" → name="cơm gà", amount=30000, eatenAt=now, status=eaten
- "phở 45k 12h30 25/12" → eatenAt=25/12 12:30 (năm hiện tại), status theo so sánh now
- "trà sữa 35k mai 15h" → planned
- "xăng 100k hôm qua" → eaten, eatenAt=hôm qua

Yêu cầu:
1. Hàm parseInput(raw: string): { name, amount, eatenAt, status }.
2. Parser tiền: hỗ trợ k/K/nghìn/ngàn, tr/trăm, "1tr5", "1.5tr", "30.000", "45 000".
3. Parser thời gian: giờ (12h30, 12:30, 15h), ngày (25/12, 25-12), tương đối (hôm qua, mai, tối nay, sáng nay). Nếu thiếu → now.
4. UI: 1 input lớn + preview card "Tên — Số tiền — Thời gian — Trạng thái" + nút "Lưu" và "Sửa".
5. Viết unit test cho ít nhất 15 case (dùng Vitest).
Xuất: parser.ts, parser.test.ts, QuickInput.tsx.
Prompt 3 — Module 3: Data Layer (Firestore)
text
Bối cảnh: Module 3. Đã có auth + parser. Cần lưu/đọc Firestore.

Nhiệm vụ: Xây data layer + security rules.
1. Hàm addEntry(uid, entry), updateEntry, deleteEntry, subscribeEntries(uid, {from,to,status}).
2. Query:
   - 7 ngày: status=eaten, eatenAt >= now-7d, orderBy eatenAt desc.
   - Tháng: status=eaten, monthKey == 'YYYY-MM'.
   - Planned: status=planned, orderBy eatenAt asc.
3. Khi add: tự tính monthKey từ eatenAt. Status do parser/UI quyết định.
4. Firestore Security Rules: chỉ user sở hữu mới đọc/ghi users/{uid}/entries.
5. Bật offline persistence (enableIndexedDbPersistence) và xử lý cache.
6. Viết test rules bằng Firebase Emulator nếu có thể.
Xuất: entries.ts (service), firestore.rules, firebase.json.
Prompt 4 — Module 4: Dashboard & List
text
Bối cảnh: Module 4. Đã có auth, parser, data layer.

Nhiệm vụ: Xây UI dashboard + list.
1. Trang chính:
   - Ô QuickInput (từ M2).
   - Card tổng: "7 ngày: X đ" và "Tháng này: Y đ" (chỉ eaten). Nếu có planned → hiện thêm "Dự kiến: Z đ".
   - List entry nhóm theo ngày, hiển thị giờ, tên, số tiền, badge "Sắp ăn" nếu planned.
2. Cho phép sửa/xoá entry (modal hoặc inline).
3. Empty state + loading skeleton.
4. Responsive mobile-first, dark mode nhẹ.
5. Dùng realtime subscription để list tự cập nhật.
Xuất: DashboardPage.tsx, EntryList.tsx, SummaryCards.tsx, EntryModal.tsx.
Prompt 5 — Module 5: PWA & Deploy
text
Bối cảnh: Module 5. App đã chạy local.

Nhiệm vụ: Biến thành PWA + deploy.
1. Thêm manifest.json (name, icons, theme_color, display: standalone).
2. Service worker (vite-plugin-pwa) cache app shell; không cache Firestore request.
3. Cấu hình GitHub Actions: build React app, deploy lên Firebase Hosting khi push main. Dùng secret FIREBASE_SERVICE_ACCOUNT.
4. Hướng dẫn tạo service account trên Firebase Console → GitHub Secrets.
5. Kiểm tra Lighthouse PWA pass cơ bản.
Xuất: vite.config.ts (PWA plugin), manifest.json, .github/workflows/deploy.yml, hướng dẫn README.
Prompt 6 — Hoàn thành (Integration & Polish)
text
Bối cảnh: Đã có 5 module. Cần tích hợp, test end-to-end, polish và release.

Nhiệm vụ:
1. Rà soát luồng: login → nhập "cơm gà 30k" → thấy trong list + tổng 7 ngày tăng; nhập "phở 45k mai 12h" → planned + không vào tổng eaten.
2. Kiểm tra Firestore rules bằng Emulator: user A không đọc được entries user B.
3. Xử lý edge case: mất mạng (offline cache), token hết hạn, phone auth domain.
4. Thêm error boundary + toast thông báo.
5. Viết README: setup Firebase, env, chạy local, deploy.
6. Tạo tag v1.0.0 và checklist release.
Xuất: báo cáo test + danh sách fix + README hoàn chỉnh.
4. Cần chuẩn bị những gì
4.1. Firebase
□ Tạo Firebase project tại console.firebase.google.com (cần tài khoản Google).
□ Authentication → Sign-in method: bật Email/Password, Phone, Google, Facebook.
□ Phone auth: thêm domain vào Authorized domains (localhost không được cho phone auth production; dùng Firebase Hosting domain tạm).
□ Google login: Firebase tự cấu hình OAuth consent; cần điền support email.
□ Facebook login: tạo Facebook App tại developers.facebook.com, lấy App ID + App Secret, dán vào Firebase Console; thêm OAuth redirect URI của Firebase vào Facebook App.
□ Firestore Database: tạo database (production mode), chọn region gần (asia-southeast1).
□ Firebase config: lấy firebaseConfig (apiKey, authDomain, projectId…) từ Project Settings → General → Your apps (Web).
□ Service Account (để GitHub Actions deploy): Project Settings → Service accounts → Generate new private key → lưu JSON.
4.2. GitHub
□ Tạo repository (private hoặc public).
□ Thêm secret FIREBASE_SERVICE_ACCOUNT = nội dung JSON service account (trong Settings → Secrets → Actions).
□ (Nếu dùng GitHub Pages thay Firebase Hosting) bật Pages trong Settings → Pages.
□ Workflow file .github/workflows/deploy.yml.
4.3. Môi trường local
□ Node.js 20+, npm.
□ Cài Firebase CLI: npm i -g firebase-tools, sau đó firebase login.
□ Tạo file .env.local với các biến VITE_FIREBASE_*.
□ Cài dependencies: firebase, react-router-dom, vite-plugin-pwa (nếu dùng PWA).
4.4. Tài khoản/域
□ Domain (nếu muốn phone auth trên production): mua domain hoặc dùng subdomain Firebase Hosting (your-project.web.app).
□ Facebook Developer account (nếu dùng Facebook login).
□ (Tuỳ chọn) Google Cloud project đi kèm Firebase để quản lý OAuth consent.
4.5. Lưu ý quan trọng
Không commit file serviceAccountKey.json hay .env lên GitHub.

Firestore rules phải deploy cùng app: firebase deploy --only firestore:rules.

Phone auth trên web bắt buộc reCAPTCHA; nếu test local, dùng domain đã authorize hoặc Firebase Emulator.

5. Tóm tắt thứ tự thực hiện
Chuẩn bị Firebase + GitHub + CLI (mục 4).

Chạy Prompt 1 → 5 theo thứ tự module.

Chạy Prompt 6 để tích hợp, test, deploy.

Kiểm tra lại checklist bảo mật (rules, env, secret) trước khi public.

Nếu bạn muốn, mình có thể viết luôn cấu trúc thư mục dự án và file firebase.json + firestore.rules mẫu để bạn có điểm bắt đầu ngay.

This response is AI-generated, for reference only.