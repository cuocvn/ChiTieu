export type AppInfoSectionTab = 'about' | 'guide' | 'terms';

export interface GuideItem {
  title: string;
  description: string;
  examples?: readonly string[];
}

export const APP_INFO = {
  name: 'ĂnGìChiTiêu',
  version: '1.2.0',
  tagline: 'Quản lý chi tiêu ăn uống & theo dõi sức khoẻ bằng tiếng Việt tự nhiên',
  pricingNote: 'Miễn phí 100% — Không quảng cáo làm phiền — Không thu phí ẩn',
  description:
    'ĂnGìChiTiêu giúp bạn ghi lại bữa ăn và khoản chi chỉ trong 3 giây bằng câu tiếng Việt thông thường, tự động phân loại, ước tính Calo, đồng bộ realtime giữa điện thoại và máy tính, kèm theo bảng điểm danh chi tiêu 6 tháng và Trợ lý AI thông minh.',
  highlights: [
    'Nhập nhanh kiểu tự nhiên (ví dụ: "cơm gà 30k", "bún bò 40k mai 12h").',
    'Đồng bộ realtime trên Cloud Firestore và hoạt động được cả khi mất mạng (PWA Offline).',
    'Điểm danh chi tiêu 6 tháng kiểu GitHub với 5 cấp màu đỏ đậm dần từ 0k đến 300k+.',
    'Lịch sử đầy đủ: tìm kiếm, lọc 7 ngày gần nhất, chọn từng ngày và sắp xếp Tên / Giá / Thời gian.',
    'Theo dõi BMI, BMR, TDEE, lượng Calo nạp trong ngày và hạn mức chi tiêu hàng tháng.',
    'Trợ lý AI miễn phí gợi ý hôm nay ăn gì hợp túi tiền & mục tiêu sức khoẻ.',
  ] as readonly string[],
} as const;

export const APP_GUIDE_ITEMS: readonly GuideItem[] = [
  {
    title: '1. Nhập nhanh chi tiêu trong 3 giây (Tab Nhật ký)',
    description:
      'Gõ tự nhiên tên món kèm giá tiền (hỗ trợ viết tắt k, nghìn, tr, củ) và thời gian nếu là lịch dự kiến. Nhấn dấu phẩy hoặc xuống dòng để ghi nhiều món cùng lúc.',
    examples: [
      'cơm gà 30k → tự tính ~600 kcal, mục Đã ăn',
      'phở 45k mai 12h → tự xếp vào mục Sắp ăn ngày mai',
      'bún chả 45k, trà đá 5k → tách ngay thành 2 món riêng',
    ],
  },
  {
    title: '2. Điểm danh 6 tháng & Tra cứu chi tiết (Tab Lịch sử & Thống kê)',
    description:
      'Bảng ô vuông 6 tháng sắp theo thứ hàng dọc (T2 ở hàng 1 → CN ở hàng 7). Màu ô chuyển từ trắng (0đ) sang đỏ đậm dần theo các mốc 50k, 100k, 150k, 200k, 300k+.',
    examples: [
      'Ấn 1 lần vào 1 ô: hiển thị ngày bao nhiêu và tổng đã chi ngày đó',
      'Ấn thêm 1 lần vào chính ô đó: mở chi tiết ngày đó đã ăn/mua những gì',
      'Bấm Tên / Giá / Thời gian để xoay vòng sắp xếp: Tăng dần → Giảm dần → Mặc định',
    ],
  },
  {
    title: '3. Quản lý sức khoẻ BMI / Calo (Tab Sức khoẻ)',
    description:
      'Nhập chiều cao, cân nặng, giới tính, năm sinh và mức vận động để tính tự động BMI, BMR và lượng Calo khuyến nghị mỗi ngày (TDEE). App sẽ cộng tổng kcal các món bạn ăn trong ngày.',
  },
  {
    title: '4. Hỏi Trợ lý AI miễn phí (Nút Trợ lý AI góc dưới)',
    description:
      'Bấm nút "Hỏi AI" ở bất kỳ màn hình nào để nhờ AI phân tích chi tiêu tháng, dự báo vượt hạn mức, đánh giá Calo hoặc gợi ý "Hôm nay còn 45k ăn gì?". Bạn có thể bấm "+ Ghi món" ngay từ gợi ý của AI.',
  },
  {
    title: '5. Cài lên điện thoại dùng như App (PWA)',
    description:
      'Trên Chrome (Android) chọn menu ⋮ → "Cài đặt ứng dụng" hoặc "Thêm vào màn hình chính". Trên Safari (iPhone) chọn Chia sẻ → "Thêm vào MH chính".',
  },
];

export const APP_TERMS_SECTIONS = [
  {
    title: 'Điều khoản sử dụng (Miễn phí cộng đồng)',
    items: [
      'ĂnGìChiTiêu được cung cấp hoàn toàn miễn phí nhằm hỗ trợ ghi chép chi tiêu cá nhân và theo dõi dinh dưỡng hàng ngày.',
      'Bạn cam kết sử dụng tài khoản hợp pháp và tự bảo mật thông tin đăng nhập (Email, Số điện thoại hoặc Google) của mình.',
      'Các chỉ số BMI, BMR, TDEE, lượng Calo món ăn và nội dung tư vấn từ Trợ lý AI chỉ mang tính chất tham khảo phổ thông, không thay thế chẩn đoán hoặc phác đồ của bác sĩ / chuyên gia dinh dưỡng.',
    ],
  },
  {
    title: 'Chính sách quyền riêng tư & Bảo mật dữ liệu',
    items: [
      'Dữ liệu bạn nhập (các khoản chi tiêu, ghi chú, hồ sơ sức khoẻ, ngày sinh, cài đặt giao diện) được lưu riêng tư dưới mã định danh tài khoản của chính bạn trên Google Firebase Cloud Firestore.',
      'Chúng tôi không bán, không chia sẻ hay cung cấp dữ liệu cá nhân và lịch sử ăn uống của bạn cho bên thứ ba phục vụ mục đích quảng cáo.',
      'Thông tin xác nhận đồng ý điều khoản và tuỳ chọn giao diện sáng/tối được lưu cục bộ trên trình duyệt thiết bị để giữ trải nghiệm mượt mà kể cả khi offline.',
      'Bạn toàn quyền chỉnh sửa hoặc xoá từng khoản chi tiêu, hoặc đăng xuất trên mọi thiết bị bất cứ lúc nào.',
    ],
  },
] as const;
